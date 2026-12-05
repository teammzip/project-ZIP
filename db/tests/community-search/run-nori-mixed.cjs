const assert = require('node:assert/strict');
const http = require('node:http');
const { setTimeout: delay } = require('node:timers/promises');

async function startProxy(upstream, holdMs) {
    let fault = null;
    let events = [];
    const agent = new http.Agent({ keepAlive: true });
    const server = http.createServer(async (incoming, outgoing) => {
        try {
            const active = fault;
            const chunks = [];
            for await (const chunk of incoming) chunks.push(chunk);
            const body = Buffer.concat(chunks);
            const search = incoming.url.endsWith('/_search');
            const laterBatch = search && active === 'timeout-on-later-batch' && Boolean(JSON.parse(body).search_after);
            const bulkUnavailable = ['index-503', 'outage'].includes(active) && incoming.url.endsWith('/_bulk');
            const affected = bulkUnavailable || (active === 'index-503' ? false
                : search && active && (active !== 'timeout-on-later-batch' || laterBatch));
            if (active) events.push({ route: incoming.url, affected: Boolean(affected), laterBatch });
            if (!affected) {
                const remote = http.request(new URL(incoming.url, upstream), { method: incoming.method, agent,
                    headers: { 'content-type': incoming.headers['content-type'], 'content-length': body.length } }, response => {
                    response.on('error', () => outgoing.destroy());
                    outgoing.writeHead(response.statusCode, { 'content-type': response.headers['content-type'] });
                    response.pipe(outgoing);
                });
                remote.on('error', () => outgoing.destroy());
                outgoing.once('close', () => { if (!outgoing.writableFinished) remote.destroy(); });
                remote.end(body);
                return;
            }
            if (active === 'connection-reset') {
                outgoing.socket.resetAndDestroy();
            } else if (active === 'http-503' || bulkUnavailable) {
                outgoing.writeHead(503, { 'content-type': 'application/json' }).end('{"error":"benchmark unavailable"}');
            } else if (active === 'partial-shards') {
                outgoing.writeHead(200, { 'content-type': 'application/json' })
                    .end('{"timed_out":false,"_shards":{"failed":1},"hits":{"hits":[]}}');
            } else {
                if (active === 'timeout-mid-body') outgoing.writeHead(200, { 'content-type': 'application/json' }).write('{');
                const timer = setTimeout(() => outgoing.destroy(), holdMs);
                timer.unref();
                outgoing.once('close', () => clearTimeout(timer));
            }
        } catch (error) {
            outgoing.destroy(error);
        }
    });
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    return {
        url: `http://127.0.0.1:${server.address().port}`,
        setFault(name) { fault = name; events = []; },
        events: () => events.slice(),
        close() { server.close(); server.closeAllConnections(); agent.destroy(); },
    };
}

const rounded = ms => Number(ms.toFixed(2));
const ids = page => page.items.map(item => Number(item.id));
const sorted = values => [...values].sort((a, b) => a - b);
function stats(values) {
    const ordered = values.slice().sort((a, b) => a - b);
    const percentile = p => ordered.length ? rounded(ordered[Math.ceil(p * ordered.length) - 1]) : null;
    return { count: ordered.length, p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) };
}

async function run({ plan, report, save, proxy, request, elastic, app, mysql, posts, cases, regions, common,
    scopeRegions, scopeCheck, indexDocument, member, neighbor, admin, durableIndex }) {
    const engines = ['like', 'nori-refined'];
    const [baseline, nori] = engines;
    const index = '/posts-comparison';
    const category = 'FREE';
    const cleanBody = '동네 주민에게 전달하는 운영 기록입니다.';
    const pending = new Map();
    const measurement = {};
    const searchCounts = {};
    report.searchRequests = searchCounts;
    report.mixed = { rounds: [], warmup: [] };
    report.indexLag = { trials: [] };
    report.failure = { cases: {} };

    const put = post => pending.set(post.id, indexDocument(post, post.createdAt));
    const remove = id => pending.set(id, null);
    const refresh = () => elastic(`${index}/_refresh`, { method: 'POST' });
    const proxied = (route, options) => request(proxy.url, route, options);
    async function sendIndex(entries, transport) {
        if (!entries.length) return;
        const body = entries.flatMap(([id, doc]) => doc
            ? [{ index: { _id: String(id) } }, doc] : [{ delete: { _id: String(id) } }]).map(row => JSON.stringify(row)).join('\n') + '\n';
        const response = await transport(`${index}/_bulk`, { method: 'POST', body, ndjson: true });
        assert.equal(response.items.length, entries.length);
        for (const item of response.items) {
            const ok = item.index ? [200, 201].includes(item.index.status) : [200, 404].includes(item.delete.status);
            assert(ok, JSON.stringify(item));
        }
    }

    async function drain(transport = elastic) {
        const snapshot = [...pending];
        await sendIndex(snapshot, transport);
        for (const [id, doc] of snapshot) if (pending.get(id) === doc) pending.delete(id);
        return snapshot.length;
    }

    async function create(title, body = cleanBody) {
        const response = await app('/api/posts', { method: 'POST', token: member, status: 201, body: { category, title, body } });
        const post = { id: Number(response.id), title, body, category, region: 'home', createdAt: response.createdAt,
            acknowledged: performance.now() };
        assert.equal(response.region.id, String(regions.home));
        assert(Number.isFinite(Date.parse(post.createdAt)));
        posts.set(post.id, post);
        return post;
    }

    async function edit(post, title, body = cleanBody) {
        const response = await app(`/api/posts/${post.id}`, { method: 'PATCH', token: member, body: { category, title, body } });
        assert.equal(response.title, title);
        Object.assign(post, { title, body, acknowledged: performance.now() });
        return post;
    }

    async function deactivate(post, action) {
        if (action === 'hidden') {
            await app('/api/reports', { method: 'POST', body: { targetType: 'POST', targetId: String(post.id), reason: 'ABUSE' },
                token: neighbor, status: 204 });
            await app(`/api/admin/reports?targetType=POST&targetId=${post.id}`, { method: 'PATCH', body: { status: 'HIDDEN' }, token: admin, status: 204 });
        } else {
            await app(`/api/posts/${post.id}`, { method: 'DELETE', token: member, status: 204 });
        }
        post.inactiveAt = performance.now();
        post.acknowledged = post.inactiveAt;
    }

    async function read(mode, test, phase) {
        const query = new URLSearchParams({ q: test.query, category: test.category ?? category, page: test.page ?? 0 });
        if (test.scope) query.set('scope', test.scope);
        if (test.regionId) query.set('regionId', test.regionId);
        const started = performance.now();
        searchCounts[phase] = (searchCounts[phase] ?? 0) + 1;
        const { data, fallback } = await app(`/api/posts?${query}`, { token: member, mode, metadata: true });
        const ended = performance.now();
        assert(Array.isArray(data.items) && data.items.length <= 20 && typeof data.hasNext === 'boolean');
        return { data, fallback, test, mode, phase, started, ended, ms: ended - started };
    }

    function check(row) {
        const { data, test, mode, phase, started } = row;
        const allowed = test.regionId ? (test.scope === 'near' ? ['home', 'neighbor'] : ['neighbor'])
            : scopeRegions[test.scope ?? 'all'];
        for (const item of data.items) {
            const id = Number(item.id);
            const post = posts.get(id);
            if (!post || post.inactiveAt <= started || !allowed.includes(post.region) || post.category !== (test.category ?? category)
                || item.region.id !== String(regions[post.region]) || item.category !== post.category) {
                report.violations.push({ id, mode, phase, test, region: item.region.id, category: item.category });
            }
        }
        const returned = ids(data);
        assert.equal(new Set(returned).size, returned.length, `${mode} duplicate IDs`);
        if (data.hasNext) assert.equal(returned.length, 20);
        return row;
    }

    const probe = async (mode, test, phase) => check(await read(mode, test, phase));
    const inHere = query => ({ query, scope: 'here' });
    const inNeighbor = query => ({ query, scope: 'here', regionId: regions.neighbor });
    const assertNoLeaks = () => assert.equal(report.violations.length, 0, JSON.stringify(report.violations.slice(0, 5)));

    const scenarios = [
        ...plan.commonScopes.flatMap(scope => plan.commonPages.map(page => ({ label: `common-${scope}-p${page}`, scope, page }))),
        ...plan.specialQueries.map(([label, id]) => {
            const test = cases.find(row => row.id === id);
            assert(test, `Unknown fixed search case ${id}`);
            return { label, scope: test.scope, category: test.category, query: test.query, page: 0 };
        }),
    ];

    async function mixedRound(mode, round, waves, phase, hooks = {}) {
        const rows = [];
        const writes = [];
        const rolling = [];
        const createdIds = [];
        const willIndex = mode === nori && !durableIndex;
        let stopSync = false;
        let indexError;
        let indexChanges = 0;
        const stagePost = post => { if (willIndex) put(post); return post; };
        const track = post => { createdIds.push(post.id); return post; };
        await durableIndex?.prepare(mode);
        try {
            for (let slot = 0; slot < 2; slot++) {
                rolling.push(track(stagePost(await create(`${common[slot]} 사전 기록 ${slot}`))));
            }
            if (willIndex) { await drain(); await refresh(); }
            await durableIndex?.refreshReady();
            await hooks.beforeWaves?.(track);
            const acknowledgedBefore = durableIndex?.acknowledged() ?? 0;
            const sync = !willIndex ? null : (async () => {
                while (!stopSync) {
                    await delay(plan.syncPollMs);
                    if (!stopSync) indexChanges += await drain();
                }
            })().catch(error => { indexError = error; });
            const startedAt = performance.now();
            try {
                for (let wave = 0; wave < waves; wave++) {
                    const offset = wave % scenarios.length;
                    const ordered = [...scenarios.slice(offset), ...scenarios.slice(0, offset)];
                    const tasks = Array.from({ length: plan.readsPerScenarioPerWave }, (_, repeat) => ordered.map(task => ({ ...task,
                        query: task.query ?? common[(wave + round + repeat) % common.length],
                    }))).flat();
                    async function write(operation, action) {
                        const started = performance.now();
                        try { await action(); } catch (error) {
                            writes.push({ operation, started, ended: performance.now(), error: error.message });
                            throw error;
                        }
                        writes.push({ operation, started, ended: performance.now() });
                    }
                    const writer = async () => {
                        await write('create', async () => {
                            rolling.push(track(stagePost(await create(`${common[wave % common.length]} 등록 기록 ${wave}`))));
                        });
                        await write('edit', async () => stagePost(await edit(rolling[1], `${common[wave % common.length]} 수정 기록 ${wave}`)));
                        await write('delete', async () => {
                            const post = rolling.shift();
                            await deactivate(post, 'deleted');
                            if (willIndex) remove(post.id);
                        });
                    };
                    const readers = Array.from({ length: plan.searchWorkers }, async (_, worker) => {
                        for (let i = worker; i < tasks.length; i += plan.searchWorkers) {
                            const test = tasks[i];
                            try { rows.push(await read(mode, test, phase)); } catch (error) { rows.push({ test, error: error.message }); }
                        }
                    });
                    const group = await Promise.allSettled([...readers, writer()]);
                    rows.slice(-tasks.length).filter(row => !row.error).forEach(check);
                    for (const result of group) if (result.status === 'rejected') throw result.reason;
                    if (indexError) throw indexError;
                }
            } finally {
                stopSync = true;
                await sync;
            }
            const elapsedMs = rounded(performance.now() - startedAt);
            if (indexError) throw indexError;
            await hooks.afterWaves?.();
            if (willIndex) { indexChanges += await drain(); await refresh(); }
            if (durableIndex) {
                await durableIndex.waitUntilDrained();
                indexChanges = durableIndex.acknowledged() - acknowledgedBefore;
            }
            return { rows, writes, indexChanges, elapsedMs };
        } finally {
            hooks.reset?.();
            if (createdIds.length) {
                mysql(`DELETE FROM zip.posts WHERE id IN (${createdIds.join(',')});`);
                await durableIndex?.clean(createdIds);
                if (willIndex) {
                    await sendIndex(createdIds.map(id => [id, null]), elastic);
                    await refresh();
                    pending.clear();
                }
                for (const id of createdIds) posts.delete(id);
            }
        }
    }

    function summarize(rows, writes) {
        const successful = rows.filter(row => !row.error);
        const overlap = successful.filter(row => writes.some(write => row.started < write.ended && write.started < row.ended));
        const writeOverlap = writes.filter(write => successful.some(row => row.started < write.ended && write.started < row.ended));
        const byWrite = Object.fromEntries(['create', 'edit', 'delete'].map(operation => [operation,
            stats(writes.filter(row => row.operation === operation && !row.error).map(row => row.ended - row.started))]));
        return { requested: rows.length, errors: rows.length - successful.length, firstError: rows.find(row => row.error)?.error,
            fallbackCount: successful.filter(row => row.fallback).length, readsOverlappingWrites: overlap.length,
            writesOverlappingReads: writeOverlap.length, reads: stats(successful.map(row => row.ms)),
            overlappingReads: stats(overlap.map(row => row.ms)), writes: byWrite };
    }

    for (const mode of engines) {
        const { rows, writes } = await mixedRound(mode, 0, plan.warmupWavesPerMode, 'mixedWarmup');
        const failed = rows.find(row => row.error);
        assert(!failed, `Warmup API error ${mode}: ${failed?.error}`);
        report.mixed.warmup.push({ mode, ...summarize(rows, writes) });
    }
    save();
    for (const mode of engines) measurement[mode] = { rows: [], writes: [] };
    for (const [round, order] of plan.roundOrders.entries()) {
        for (const mode of order) {
            const waves = durableIndex ? plan.healthyWavesPerRound : plan.wavesPerRound;
            const { rows, writes, indexChanges, elapsedMs } = await mixedRound(mode, round, waves, 'mixedMeasured');
            measurement[mode].rows.push(...rows);
            measurement[mode].writes.push(...writes);
            report.mixed.rounds.push({ round: round + 1, mode, indexChanges, ...(durableIndex ? { elapsedMs } : {}), ...summarize(rows, writes) });
        }
        save();
        console.log(`Mixed workload round ${round + 1}/${plan.roundOrders.length} complete.`);
        assertNoLeaks();
    }
    assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.posts;')), report.posts);
    assert.equal((await elastic(`${index}/_count`)).count, report.posts);
    report.mixed.byEngine = Object.fromEntries(engines.map(mode => {
        const { rows, writes } = measurement[mode];
        return [mode, { ...summarize(rows, writes), byScenario: Object.fromEntries(scenarios.map(({ label }) => [label,
            summarize(rows.filter(row => row.test.label === label), writes)])) }];
    }));
    save();

    if (durableIndex) {
        await durableIndex.checkAdditionalPhases({ mixedRound, summarize, probe, create, edit, deactivate, assertNoLeaks });
        assertNoLeaks();
        save();
        return;
    }

    function contains(result, post) { return ids(result.data).includes(post.id); }

    async function probeLag() {
        const queries = plan.delayedQueries;
        for (let trial = 1; trial <= plan.lagTrials; trial++) {
            const prepared = {};
            for (const key of ['editedOld', 'moved', 'hidden', 'deleted']) {
                prepared[key] = await create(queries[key]);
                put(prepared[key]);
            }
            await drain();
            await refresh();
            for (const [key, post] of Object.entries(prepared)) {
                assert(contains(await probe(nori, inHere(queries[key]), 'lag'), post), `Missing initial control ${key}`);
            }

            const created = await create(queries.created);
            put(created);
            const changed = await edit(prepared.editedOld, queries.editedNew);
            put(changed);
            const movedPost = prepared.moved;
            mysql(`UPDATE zip.posts SET region_id=${regions.neighbor} WHERE id=${movedPost.id};`);
            Object.assign(movedPost, { region: 'neighbor', acknowledged: performance.now() });
            put(movedPost);
            await deactivate(prepared.hidden, 'hidden');
            await deactivate(prepared.deleted, 'deleted');
            for (const key of ['hidden', 'deleted']) remove(prepared[key].id);

            const outcomes = { trial, indexHeldAfterLastWriteMs: plan.lagHoldMs, blockedAfterMySql: {},
                visible: {}, oldTermReturnedAfterEdit: {} };
            report.indexLag.trials.push(outcomes);
            for (const key of ['moved', 'hidden', 'deleted']) {
                const raw = await elastic(`${index}/_doc/${prepared[key].id}`);
                assert.equal(raw._source.region_id, regions.home, `${key} must still be in the old index`);
                outcomes.blockedAfterMySql[key] = {};
                for (const mode of engines) {
                    const value = contains(await probe(mode, inHere(queries[key]), 'lag'), prepared[key]);
                    outcomes.blockedAfterMySql[key][mode] = !value;
                }
            }
            const oldTerm = {};
            for (const mode of engines) {
                const row = await probe(mode, inHere(queries.editedOld), 'lag');
                const item = row.data.items.find(item => Number(item.id) === changed.id);
                oldTerm[mode] = item ? { title: item.title, afterEditMs: rounded(row.ended - changed.acknowledged) } : null;
            }
            outcomes.oldTermReturnedAfterEdit = oldTerm;
            assert.equal(oldTerm[baseline], null);

            const checks = [['created', created, inHere(queries.created)], ['edited', changed, inHere(queries.editedNew)],
                ['movedIn', movedPost, inNeighbor(queries.moved)]];
            for (const [label, post, test] of checks) {
                const base = await probe(baseline, test, 'lag');
                const stale = await probe(nori, test, 'lag');
                assert(contains(base, post), `MySQL did not find committed ${label}`);
                assert(!contains(stale, post) && !stale.fallback, `Delayed index already found ${label}`);
                outcomes.visible[label] = { id: post.id, mysqlFirstProbeMs: rounded(base.ended - post.acknowledged),
                    noriLastMissingMs: rounded(stale.ended - post.acknowledged), noriFirstVisibleMs: null };
            }
            const lastAck = prepared.deleted.acknowledged;
            await delay(Math.max(0, lastAck + plan.lagHoldMs - performance.now()));
            outcomes.actualHoldMs = rounded(performance.now() - lastAck);
            await drain();
            // Observe periodic refresh by polling the API after indexing, without forcing a refresh.
            const stopAt = performance.now() + 5000;
            while (checks.some(([label]) => outcomes.visible[label].noriFirstVisibleMs === null) && performance.now() < stopAt) {
                await Promise.all(checks.map(async ([label, post, test]) => {
                    const entry = outcomes.visible[label];
                    if (entry.noriFirstVisibleMs !== null) return;
                    const row = await probe(nori, test, 'lag');
                    assert.equal(row.fallback, null);
                    const elapsed = rounded(row.ended - post.acknowledged);
                    if (contains(row, post)) entry.noriFirstVisibleMs = elapsed;
                    else entry.noriLastMissingMs = elapsed;
                }));
                if (checks.some(([label]) => outcomes.visible[label].noriFirstVisibleMs === null)) await delay(plan.lagPollMs);
            }
            for (const entry of Object.values(outcomes.visible)) assert(entry.noriFirstVisibleMs !== null, JSON.stringify(entry));
            const after = await probe(nori, inHere(queries.editedOld), 'lag');
            outcomes.oldTermAfterRefresh = contains(after, changed);
            assert(!outcomes.oldTermAfterRefresh);
            assertNoLeaks();
            save();
        }
        report.indexLag.byChange = Object.fromEntries(['created', 'edited', 'movedIn'].map(label => {
            const rows = report.indexLag.trials.map(trial => trial.visible[label]);
            return [label, { mysqlFirstProbe: stats(rows.map(row => row.mysqlFirstProbeMs)),
                noriFirstVisible: stats(rows.map(row => row.noriFirstVisibleMs)),
                noriLastMissing: stats(rows.map(row => row.noriLastMissingMs)) }];
        }));
        save();
        console.log('Delayed index visibility checked.');
    }

    async function probeFaults() {
        const { paginationQuery, paginationCount, paginationStaleCount } = scopeCheck;
        const firstStale = 500 + paginationCount;
        mysql(`UPDATE zip.posts SET status='HIDDEN' WHERE id BETWEEN ${firstStale} AND ${firstStale + paginationStaleCount - 1};
            UPDATE zip.posts SET created_at='2026-01-15 00:00:00' WHERE id BETWEEN 500 AND 504;`);
        for (let id = firstStale; id < firstStale + paginationStaleCount; id++) posts.get(id).inactiveAt = performance.now();
        for (let id = 500; id <= 504; id++) {
            const post = posts.get(id);
            post.createdAt = '2026-01-15T00:00:00Z';
            put(post);
        }
        await drain();
        await refresh();
        const raw = await elastic(`${index}/_search`, { method: 'POST', body: { size: 64, query: { combined_fields: {
            query: paginationQuery, fields: ['title^3', 'body'], operator: 'and',
        } }, sort: ['_score', { created_at: 'desc' }, { post_id: 'desc' }] } });
        report.failure.firstBatch = { visible: raw.hits.hits.filter(hit => !posts.get(Number(hit._id)).inactiveAt).length,
            stale: raw.hits.hits.filter(hit => posts.get(Number(hit._id)).inactiveAt).length };
        assert.deepEqual(report.failure.firstBatch, { visible: 5, stale: 59 });

        const scopePages = [0, 1, 2].map(page => ({ ...inHere(paginationQuery), page }));
        const wording = cases.find(row => row.id === 'A04');
        const special = { query: wording.query, scope: wording.scope, category: wording.category, page: 0 };
        const normal = [];
        for (const test of [...scopePages, special]) {
            const likeResult = await probe(baseline, test, 'faultControls');
            const noriResult = await probe(nori, test, 'faultControls');
            assert.equal(noriResult.fallback, null);
            normal.push({ test, like: likeResult.data, nori: noriResult.data });
        }
        function pageSummary(data) { return { ids: ids(data), hasNext: data.hasNext, suggestedQuery: data.suggestedQuery ?? null }; }
        report.failure.controls = normal.map(({ test, like, nori: data }) => ({ test, mysql: pageSummary(like), nori: pageSummary(data) }));
        for (const mode of ['like', 'nori']) {
            assert.deepEqual(normal.slice(0, 3).map(row => [row[mode].items.length, row[mode].hasNext]), [[20, true], [1, false], [0, false]]);
            assert.deepEqual(sorted(normal.slice(0, 3).flatMap(row => ids(row[mode]))),
                Array.from({ length: paginationCount }, (_, index) => 500 + index));
        }
        assert(!ids(normal[3].like).includes(wording.relevant[0]) && ids(normal[3].nori).includes(wording.relevant[0]));

        for (const [fault, reason] of Object.entries(plan.faults)) {
            proxy.setFault(fault);
            const rows = [];
            const checks = fault === 'timeout-on-later-batch' ? [...normal.slice(0, 3), normal[0]] : normal;
            try {
                for (let i = 0; i < plan.faultProbesPerCase; i++) {
                    const { test, like } = checks[i % checks.length];
                    const result = await probe(nori, test, 'faultInjected');
                    rows.push({ test, fallback: result.fallback, responseMs: rounded(result.ms), ...pageSummary(result.data) });
                    assert.equal(result.fallback, reason, `Unexpected fallback for ${fault}`);
                    assert.deepEqual(result.data, like, `${fault}: fallback page differs from MySQL`);
                }
                const events = proxy.events();
                assert.equal(events.filter(event => event.affected).length, rows.length);
                if (fault === 'timeout-on-later-batch') {
                    assert.equal(events.filter(event => !event.affected && !event.laterBatch).length, rows.length);
                }
                report.failure.cases[fault] = { responses: rows, latency: stats(rows.map(row => row.responseMs)),
                    maximumMs: Math.max(...rows.map(row => row.responseMs)), events };
                assertNoLeaks();
                save();
            } finally {
                proxy.setFault(null);
            }
        }
        const recovered = await probe(nori, special, 'faultControls');
        assert.equal(recovered.fallback, null);
        assert.deepEqual(recovered.data, normal[3].nori);
        console.log('Fault injection and full MySQL fallback checked.');
    }

    async function probeRecovery() {
        const queries = plan.recoveryQueries;
        const edited = await create(plan.delayedQueries.editedOld);
        const deleted = await create(queries.deleted);
        put(edited);
        put(deleted);
        await drain();
        await refresh();
        assert(contains(await probe(nori, inHere(queries.deleted), 'recovery'), deleted));

        const created = await create(queries.new);
        put(created);
        put(await edit(edited, queries.firstEdit));
        proxy.setFault('index-503');
        try {
            await assert.rejects(drain(proxied), /HTTP 503/);
            assert.deepEqual([...pending.keys()], [created.id, edited.id]);
            put(await edit(edited, queries.latestEdit));
            await deactivate(deleted, 'deleted');
            remove(deleted.id);
            await assert.rejects(drain(proxied), /HTTP 503/);
            assert.deepEqual([...pending.keys()], [created.id, edited.id, deleted.id]);
            assert.equal(proxy.events().filter(event => event.affected).length, 2);
        } finally {
            proxy.setFault(null);
        }
        const checks = [[queries.new, created, true], [queries.firstEdit, edited, false],
            [queries.latestEdit, edited, true], [queries.deleted, deleted, false]];
        const before = [];
        for (const [query, post, expected] of checks) {
            const present = contains(await probe(nori, inHere(query), 'recovery'), post);
            before.push({ query, id: post.id, present });
            assert(!present, `Inconsistent result before retry: ${query}`);
            assert.equal(contains(await probe(baseline, inHere(query), 'recovery'), post), expected);
        }
        proxy.setFault('connection-reset');
        const fallbackDuringOutage = [];
        try {
            for (const [query, post, expected] of checks) {
                const row = await probe(nori, inHere(query), 'recovery');
                assert.equal(row.fallback, 'io');
                assert.equal(contains(row, post), expected);
                fallbackDuringOutage.push({ query, id: post.id, present: expected, responseMs: rounded(row.ms) });
            }
        } finally {
            proxy.setFault(null);
        }
        const started = performance.now();
        const drained = await drain(proxied);
        assert.equal(drained, 3);
        assert.equal(pending.size, 0);
        await refresh();
        const after = [];
        for (const [query, post, expected] of checks) {
            const row = await probe(nori, inHere(query), 'recovery');
            assert.equal(row.fallback, null);
            assert.equal(contains(row, post), expected);
            after.push({ query, id: post.id, present: expected, afterRetryMs: rounded(row.ended - started) });
        }
        const currentDoc = (await elastic(`${index}/_doc/${edited.id}`))._source;
        assert.equal(currentDoc.title, queries.latestEdit);
        await elastic(`${index}/_doc/${deleted.id}`, { status: 404 });
        report.failure.recovery = { rejectedBulkRequests: 2, queuedBeforeRetry: drained, pendingAfterRetry: pending.size,
            latestTitle: currentDoc.title, deletedRawIndexStatus: 404, before, fallbackDuringOutage, after };
    }

    // The remaining checks intentionally pause writes to the index and leave MySQL committed.
    await probeLag();
    await probeFaults();
    await probeRecovery();
    save();
    assertNoLeaks();
    console.log('Mixed load, delayed index visibility, fallback, and recovery checked.', searchCounts);
}

module.exports = { startProxy, run, stats };
