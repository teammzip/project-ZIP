const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { stats } = require('./run-nori-mixed.cjs');
const { index } = require('./nori-index-worker.cjs');

const baseline = 'like';
const nori = 'nori-refined';
const methods = ['search', 'create', 'edit', 'delete'];
const category = 'FREE';
const rounded = value => Number(value.toFixed(2));

function metric(scrape, name) {
    const rows = scrape.split('\n').filter(line => line.startsWith(`${name}{`) || line.startsWith(`${name} `));
    assert(rows.length, `Prometheus is missing ${name}`);
    const value = rows.reduce((sum, row) => sum + Number(row.slice(row.lastIndexOf(' ') + 1)), 0);
    assert(Number.isFinite(value), `Invalid gauge or counter ${name}`);
    return value;
}

async function drive({ stages, plan, send, observe, transition, inspect }) {
    const jobs = [];
    let offsetMs = 0;
    for (const stage of stages) {
        jobs.push({ at: offsetMs, stage, kind: 'transition' });
        for (const [i, operation] of methods.entries()) {
            const rate = operation === 'search' ? stage.searchPerSecond : stage.perWriteOperationPerSecond;
            for (let sequence = 0; sequence < stage.seconds * rate; sequence++) {
                jobs.push({ at: offsetMs + (sequence + (i + 1) / 5) * 1000 / rate, stage, kind: 'request', operation, sequence });
            }
        }
        for (let sec = 0.5; sec < stage.seconds; sec += plan.sampleSeconds) {
            jobs.push({ at: offsetMs + sec * 1000, stage, kind: 'sample' });
        }
        for (const sec of stage.inspectAt ?? []) jobs.push({ at: offsetMs + sec * 1000, stage, kind: 'inspect' });
        offsetMs += stage.seconds * 1000;
    }
    jobs.sort((left, right) => left.at - right.at);
    const started = performance.now() + 50;
    const requests = new Set();
    const auxiliary = new Set();
    const inspectionErrors = [];
    for (const job of jobs) {
        const due = started + job.at;
        while (performance.now() < due) await delay(Math.max(1, due - performance.now()));
        const { stage, operation, sequence, kind } = job;
        if (kind === 'transition') {
            stage.started = performance.now();
            transition(stage);
            continue;
        }
        if (kind !== 'request') {
            const task = Promise.resolve().then(() => kind === 'inspect' ? inspect(stage) : observe(stage))
                .catch(error => inspectionErrors.push({ stage: stage.name, kind, error: error.message }))
                .finally(() => auxiliary.delete(task));
            auxiliary.add(task);
            continue;
        }
        const dispatchAt = performance.now();
        const row = { operation, delayMs: dispatchAt - due };
        stage.rows.push(row);
        if (requests.size >= plan.clientMaxInFlight) {
            row.dropped = true;
            continue;
        }
        const task = send(stage, operation, sequence, dispatchAt).then(fallback => {
            row.ms = performance.now() - dispatchAt;
            row.fromScheduleMs = row.ms + row.delayMs;
            row.fallback = fallback;
        }).catch(error => {
            row.error = error.message.match(/HTTP \d{3}/)?.[0] ?? error.name ?? 'Request failed';
        }).finally(() => requests.delete(task));
        requests.add(task);
        stage.maxInFlight = Math.max(stage.maxInFlight, requests.size);
    }
    const remaining = started + offsetMs - performance.now();
    if (remaining > 0) await delay(remaining);
    await Promise.all([...requests, ...auxiliary]);
    return inspectionErrors;
}

function stageSummary(stage, thresholds) {
    const operations = Object.fromEntries(methods.map(operation => {
        const rows = stage.rows.filter(row => row.operation === operation);
        const ok = rows.filter(row => row.ms !== undefined);
        return [operation, { scheduled: rows.length, successful: ok.length,
            dropped: rows.filter(row => row.dropped).length,
            errors: Object.fromEntries([...new Set(rows.flatMap(row => row.error ?? []))]
                .map(error => [error, rows.filter(row => row.error === error).length])),
            fallback: Object.fromEntries([...new Set(ok.flatMap(row => row.fallback ?? []))]
                .map(reason => [reason, ok.filter(row => row.fallback === reason).length])),
            responseMs: stats(ok.map(row => row.ms)), scheduledToResponseMs: stats(ok.map(row => row.fromScheduleMs)),
            dispatchDelayMs: stats(rows.map(row => row.delayMs)) }];
    }));
    const samples = stage.samples.sort((left, right) => left.atMs - right.atMs);
    const first = samples[0];
    const last = samples.at(-1);
    const pool = samples.length ? { sampled: samples.length, maxActive: Math.max(...samples.map(sample => sample.active)),
        configuredMax: last.maximum, maxWaiters: Math.max(...samples.map(sample => sample.waiters)),
        timeoutCounterDelta: last.timeouts - first.timeouts,
        observedMeanAcquireMs: last.acquires > first.acquires
            ? rounded((last.acquireSeconds - first.acquireSeconds) * 1000 / (last.acquires - first.acquires)) : null } : null;
    const passesPilot = methods.every(operation => {
        const row = operations[operation];
        return row.scheduled === row.successful && row.dispatchDelayMs.p95 <= thresholds.dispatchP95Ms
            && row.scheduledToResponseMs.p95 <= (operation === 'search' ? thresholds.searchP95Ms : thresholds.writeP95Ms);
    });
    return { name: stage.name, seconds: stage.seconds, searchPerSecond: stage.searchPerSecond,
        perWriteOperationPerSecond: stage.perWriteOperationPerSecond, maxInFlight: stage.maxInFlight,
        operations, pool, samples, passesPilot, safetyProbes: stage.safetyProbes };
}

async function run({ plan, report, save, proxy, elastic, app, mysql, readSql, scrape, member, neighbor, admin,
    posts, cases, regions, scopeRegions, common, mysqlClient, dbPort, workerEnv, outboxSql, sqlText }) {
    const stage = (name, seconds, level, inspectAt) => ({ name, seconds, ...level, inspectAt, rows: [], samples: [], safetyProbes: [], maxInFlight: 0 });
    const warmup = () => stage('warmup', plan.warmupSeconds, plan.levels[0]);
    const baselineStages = plan.levels.map((level, i) => stage(`baseline-${i + 1}`, plan.stageSeconds, level, [3, 45]));
    const noriStages = plan.levels.map((level, i) => stage(`outage-${i + 1}`, plan.stageSeconds, level, [3, 45]));
    noriStages.push(stage('stale-index', plan.staleIndexSeconds, plan.levels.at(-1), [0.75]),
        stage('recovery', plan.recoverySeconds, plan.levels.at(-1), [5, 15, 25, 35, 43]));
    const reserve = [...noriStages, warmup()].reduce((sum, item) => sum + item.seconds * item.perWriteOperationPerSecond, 0);
    const scenarios = [
        ...plan.commonScopes.flatMap(scope => plan.commonPages.map(page => ({ scope, page }))),
        ...plan.specialQueries.map(([, id]) => cases.find(row => row.id === id)),
    ];
    assert(scenarios.every(Boolean));
    let worker;
    let retries = 0;
    let rejectedItems = 0;
    const pending = () => Number(mysql('SELECT COUNT(*) FROM zip.search_index_outbox WHERE pending;'));
    report.searchRequests = { load: 0, controls: 0 };
    const capacity = report.capacity = { rateSource: plan.rateSource, thresholds: plan.thresholds, baseline: [], outage: [], auxiliaryErrors: [] };

    async function drain() {
        const deadline = performance.now() + 120000;
        while (pending()) {
            assert.equal(worker.exitCode ?? worker.signalCode, null, 'Index worker exited');
            assert(performance.now() < deadline, 'Outbox did not drain');
            await delay(300);
        }
        assert.equal(rejectedItems, 0, 'Bulk items were rejected');
    }

    async function create(title, body = '합성 게시글 용량 평가') {
        const post = await app('/api/posts', { method: 'POST', token: member, status: 201, body: { title, body, category } });
        assert.equal(post.title, title);
        return Number(post.id);
    }

    async function edit(id, title, body = '합성 게시글 용량 평가') {
        const post = await app(`/api/posts/${id}`, { method: 'PATCH', token: member, body: { title, body, category } });
        assert.equal(post.title, title);
    }

    const remove = id => app(`/api/posts/${id}`, { method: 'DELETE', token: member, status: 204 });

    async function evaluate(mode, stages) {
        const durable = mode === nori;
        const firstId = Number(mysql('SELECT COALESCE(MAX(id), 0) + 1 FROM zip.posts;'));
        const targets = Array.from({ length: reserve * 2 }, (_, i) => firstId + i);
        for (let start = 0; start < targets.length; start += 300) {
            const values = targets.slice(start, start + 300).map(id => `(${id},${regions.home},${regions.home},'FREE',` +
                `${sqlText(`합성 부하 대상 ${id}`)},${sqlText('합성 게시글 용량 평가')},'2026-01-10 00:00:00')`).join(',');
            mysql(`INSERT INTO zip.posts (id,user_id,region_id,category,title,body,created_at) VALUES ${values};`);
        }
        const q = plan.controlQueries;
        const control = { changed: await create(q.beforeTitle, q.beforeBody), hidden: await create(q.hidden),
            deleted: await create(q.deleted), moved: await create(q.moved) };
        const original = [[q.beforeTitle, control.changed], [q.beforeBody, control.changed], [q.hidden, control.hidden],
            [q.deleted, control.deleted], [q.moved, control.moved]];
        if (durable) {
            mysql(outboxSql);
            worker = fork(path.join(__dirname, 'nori-index-worker.cjs'), [mysqlClient, String(dbPort), proxy.url],
                { env: workerEnv, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
            worker.on('message', message => {
                if (message.stage === 'retry') retries++;
                if (message.stage === 'ack') rejectedItems += message.failed;
            });
            await drain();
            await elastic(`${index}/_refresh`, { method: 'POST' });
            assert.equal((await elastic(`${index}/_count`)).count, report.posts + targets.length + 4);
        }
        const inactive = new Map();
        const successes = { create: [], edit: [], delete: [] };
        let cohort = [];
        let outageAt;
        let restoreAt;
        let writeSequence = 0;
        let timeoutSearches = 0;
        let rejectedBulkRequests = 0;
        let controls;

        async function search(test, started, kind) {
            const filter = test.category ?? category;
            const params = new URLSearchParams({ q: test.query, scope: test.scope, category: filter, page: test.page ?? 0 });
            if (test.regionId) params.set('regionId', test.regionId);
            report.searchRequests[kind]++;
            const { data, fallback } = await app(`/api/posts?${params}`, { token: member, mode, metadata: true });
            const ids = data.items.map(item => Number(item.id));
            assert(ids.length <= 20 && new Set(ids).size === ids.length && (!data.hasNext || ids.length === 20));
            const allowed = test.regionId ? [Number(test.regionId)] : scopeRegions[test.scope].map(name => regions[name]);
            for (const item of data.items) {
                const id = Number(item.id);
                if (!allowed.includes(Number(item.region.id)) || item.category !== filter || inactive.get(id) <= started
                    || posts.get(id)?.inactive) {
                    report.violations.push({ mode, id, scope: test.scope, category: filter });
                }
            }
            return { ids, fallback };
        }

        async function send(current, operation, sequence, started) {
            if (operation === 'search') {
                const query = scenarios[sequence % scenarios.length];
                const test = { ...query, query: query.query ?? common[Math.floor(sequence / scenarios.length) % common.length] };
                return (await search(test, started, 'load')).fallback;
            }
            const slot = current.writeOffset + sequence;
            assert(slot < reserve);
            if (operation === 'create') successes.create.push(await create(`부하 등록 글 ${slot}`));
            else if (operation === 'edit') {
                await edit(targets[slot], `부하 수정 글 ${slot}`);
                successes.edit.push(targets[slot]);
            } else {
                const id = targets[reserve + slot];
                await remove(id);
                inactive.set(id, performance.now());
                successes.delete.push(id);
            }
            return null;
        }

        async function observe(current) {
            const atMs = rounded(performance.now() - current.started);
            const queued = durable ? readSql(`SELECT COUNT(*)${cohort.length ? `, COALESCE(SUM(post_id IN (${cohort.join(',')})),0)` : ''}
                FROM zip.search_index_outbox WHERE pending;`) : Promise.resolve('');
            const [raw, snapshot] = await Promise.all([scrape(), queued]);
            const [waiting, fromOutage] = snapshot ? snapshot.split('\t').map(Number) : [];
            current.samples.push({ atMs, observedAtMs: rounded(performance.now() - current.started), active: metric(raw, 'hikaricp_connections_active'),
                maximum: metric(raw, 'hikaricp_connections_max'), waiters: metric(raw, 'hikaricp_connections_pending'),
                timeouts: metric(raw, 'hikaricp_connections_timeout_total'),
                acquires: metric(raw, 'hikaricp_connections_acquire_seconds_count'),
                acquireSeconds: metric(raw, 'hikaricp_connections_acquire_seconds_sum'), waiting, fromOutage });
        }

        function transition(current) {
            current.writeOffset = writeSequence;
            writeSequence += current.seconds * current.perWriteOperationPerSecond;
            if (current.name === 'stale-index') {
                const events = proxy.events();
                timeoutSearches = events.filter(event => event.affected && event.route.endsWith('/_search')).length;
                rejectedBulkRequests = events.filter(event => event.affected && event.route.endsWith('/_bulk')).length;
                proxy.setFault('index-503');
            }
            if (current.name === 'recovery') {
                restoreAt = performance.now();
                proxy.setFault(null);
            }
            console.log(`${mode} ${current.name}: search ${current.searchPerSecond}/s, each write ${current.perWriteOperationPerSecond}/s, ${current.seconds}s`);
        }

        async function inspect(current) {
            const atMs = rounded(performance.now() - current.started);
            const stale = current.name === 'stale-index';
            if (stale) {
                const rows = await readSql('SELECT post_id FROM zip.search_index_outbox WHERE pending ORDER BY post_id;');
                cohort = rows.split(/\r?\n/).filter(Boolean).map(Number);
                const live = await elastic(`${index}/_doc/${control.changed}`);
                assert.equal(live._source.title, q.beforeTitle, 'Old index must still contain the old title');
            }
            const outcome = { atMs, checks: 0, foundExpected: 0, expected: 0, wrongFallback: 0, failed: 0 };
            for (const [query, id, expected, regionId] of controls) {
                const result = await search({ query, scope: 'here', regionId }, performance.now(), 'controls');
                const found = result.ids.includes(id);
                const expectedFallback = current.name.startsWith('outage-') ? 'timeout' : null;
                outcome.checks++;
                if (expected) {
                    outcome.expected++;
                    if (!stale && found) outcome.foundExpected++;
                }
                if (result.fallback !== expectedFallback) outcome.wrongFallback++;
                if (found && (!expected || stale)) report.violations.push({ mode, phase: current.name, id, query });
                if (found !== (expected && !stale)) outcome.failed++;
            }
            current.safetyProbes.push({ ...outcome, observedAtMs: rounded(performance.now() - current.started) });
        }

        for (const [query, id] of original) {
            const result = await search({ query, scope: 'here' }, performance.now(), 'controls');
            assert(result.ids.includes(id), `Missing public control for ${query}`);
        }
        const warm = warmup();
        warm.started = performance.now();
        await observe(warm);
        warm.samples.length = 0;
        capacity.auxiliaryErrors.push(...await drive({ stages: [warm], plan, send, observe, transition, inspect }));
        (capacity.warmup ??= {})[mode] = stageSummary(warm, plan.thresholds);
        if (durable) {
            await drain();
            outageAt = performance.now();
            proxy.setFault('outage');
        }
        await edit(control.changed, q.afterTitle, q.afterBody);
        await app('/api/reports', { method: 'POST', token: neighbor, status: 204,
            body: { targetType: 'POST', targetId: String(control.hidden), reason: 'ABUSE' } });
        await app(`/api/admin/reports?targetType=POST&targetId=${control.hidden}`, { method: 'PATCH', token: admin, status: 204,
            body: { status: 'HIDDEN' } });
        inactive.set(control.hidden, performance.now());
        await remove(control.deleted);
        inactive.set(control.deleted, performance.now());
        mysql(`UPDATE zip.posts SET region_id=${regions.neighbor} WHERE id=${control.moved};`);
        const created = await create(q.created);
        controls = [...original.map(([query, id]) => [query, id, false]), [q.afterTitle, control.changed, true],
            [q.afterBody, control.changed, true], [q.created, created, true], [q.moved, control.moved, true, regions.neighbor]];

        capacity.auxiliaryErrors.push(...await drive({ stages, plan, send, observe, transition, inspect }));
        const summaries = stages.map(item => stageSummary(item, plan.thresholds));
        if (durable) {
            capacity.outage = summaries.slice(0, plan.levels.length);
            [capacity.staleIndex, capacity.recovery] = summaries.slice(plan.levels.length);
            capacity.outageElapsedMs = rounded(stages.at(-2).started - outageAt);
            capacity.retries = retries;
            capacity.proxy = { timeoutSearches, rejectedBulkRequests };
            capacity.recovery.cohort = cohort.length;
            const clear = capacity.recovery.samples.find(sample => sample.fromOutage === 0);
            capacity.recovery.cohortClearedByMs = clear?.observedAtMs ?? null;
            capacity.recovery.searchRestoredByMs = capacity.recovery.safetyProbes.find(probe => probe.failed === 0 && probe.wrongFallback === 0)?.observedAtMs ?? null;
            assert(restoreAt && cohort.length && rejectedBulkRequests && retries, 'No sustained indexing outage was observed');
            await drain();
            capacity.recovery.pendingAfterTraffic = pending();
        } else capacity.baseline = summaries;

        const verify = (ids, condition) => ids.length ? Number(mysql(`SELECT COUNT(*) FROM zip.posts WHERE id IN (${ids.join(',')}) AND ${condition};`)) : 0;
        const committed = { create: verify(successes.create, "status='VISIBLE' AND title LIKE '부하 등록 글 %'"),
            edit: verify(successes.edit, "status='VISIBLE' AND title LIKE '부하 수정 글 %'"),
            delete: verify(successes.delete, "status='DELETED'") };
        assert.deepEqual(committed, Object.fromEntries(Object.entries(successes).map(([operation, ids]) => [operation, ids.length])));
        (capacity.verifiedWrites ??= {})[mode] = committed;
        save();

        // Reset the isolated table to the fixed corpus before measuring Nori.
        if (!durable) {
            mysql(`DELETE FROM zip.posts WHERE id >= ${firstId};`);
            assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.posts;')), report.posts);
        }
    }

    try {
        await evaluate(baseline, baselineStages);
        await evaluate(nori, noriStages);
        assert.deepEqual(capacity.auxiliaryErrors, []);
        assert.deepEqual(report.violations, [], 'A search safety gate failed');
        assert(capacity.outage.every(stage => stage.safetyProbes.length === 2
            && stage.safetyProbes.every(probe => probe.failed === 0 && probe.wrongFallback === 0)));
        assert(capacity.staleIndex.safetyProbes.length === 1
            && capacity.staleIndex.safetyProbes.every(probe => probe.failed === 0 && probe.wrongFallback === 0));
        assert(capacity.recovery.cohortClearedByMs !== null && capacity.recovery.searchRestoredByMs !== null);
        report.completed = true;
    } finally {
        proxy.setFault(null);
        if (worker && worker.exitCode === null && worker.signalCode === null) {
            const exit = once(worker, 'exit');
            worker.kill();
            await exit;
        }
        save();
    }
}

module.exports = { run, drive, stageSummary };
