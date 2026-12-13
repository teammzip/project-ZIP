const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { index, writeBatch, searchDocument } = require('./nori-index-worker.cjs');
const { readComplete, readRevisions, scan, scanInProcess } = require('./nori-rebuild-scan.cjs');
const { stats } = require('./run-nori-mixed.cjs');

const replacement = `${index}-rebuild`;
const nori = 'nori-refined';
const defaultBody = '동네 주민을 위한 인덱스 복구 시험입니다.';
const rounded = value => Number(value.toFixed(2));

async function run({ plan, report, save, esUrl, elastic, createSearchIndex, app, mysql, readSql, cases, scopeCheck,
    regions, member, neighbor, admin, mysqlClient, dbPort, workerEnv, load }) {
    assert.equal(report.posts, plan.initialPosts);
    const restart = plan.restart;
    const queries = { ...plan.queries, restartCreated: restart?.createdTitle, restartEdited: restart?.editedTitle };
    const checks = report.rebuild = { passed: false, writes: {}, fallback: {}, scan: { batches: 0, rows: 0, conflicts: 0 } };
    report.searchRequests = {};
    const probeTimes = [];
    checks.incompleteMysqlReadsRetried = 0;
    let pollWhileMissing = false;
    let probeTask;
    let probeError;
    let worker;

    function startWorker(target, batchRows) {
        assert(!worker);
        const args = [mysqlClient, String(dbPort), esUrl, '', target];
        if (batchRows) args.push(String(batchRows));
        const child = fork(path.join(__dirname, 'nori-index-worker.cjs'), args,
            { env: workerEnv, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
        const progress = { target, acknowledged: 0, conflicts: 0, failed: 0, retries: 0 };
        (checks.workers ??= []).push(progress);
        child.on('message', message => {
            if (message.stage === 'retry') { progress.retries++; progress.lastRetry = message.reason; return; }
            if (message.stage !== 'ack') return;
            progress.acknowledged += message.acknowledged;
            progress.conflicts += message.conflicts;
            progress.failed += message.failed;
        });
        worker = child;
    }

    async function stopWorker() {
        if (!worker) return;
        const child = worker;
        worker = undefined;
        if (child.exitCode !== null || child.signalCode !== null) return;
        const exited = once(child, 'exit');
        assert(child.kill());
        await exited;
    }

    const readRows = sql => readComplete(readSql, sql, () => checks.incompleteMysqlReadsRetried++);

    async function readScalar(sql) {
        const rows = await readRows(sql);
        assert.equal(rows.length, 1, 'MySQL did not return a scalar');
        return rows[0];
    }

    async function pending() {
        const value = await readScalar('SELECT COUNT(*) FROM zip.search_index_outbox WHERE pending = TRUE;');
        assert(/^\d+$/.test(value), 'MySQL did not return a pending count');
        return Number(value);
    }

    async function settle() {
        const deadline = performance.now() + plan.settleTimeoutMs;
        while (performance.now() < deadline) {
            assert(worker && worker.exitCode === null && worker.signalCode === null, 'Index worker exited');
            if (await pending() === 0) return;
            await delay(plan.settlePollMs);
        }
        throw new Error('Timed out waiting for the indexing worker');
    }

    async function read(query, { scope = 'here', category = 'FREE', regionId, mode = nori, phase } = {}) {
        const params = new URLSearchParams({ q: query, scope, category });
        if (regionId) params.set('regionId', regionId);
        report.searchRequests[phase] = (report.searchRequests[phase] ?? 0) + 1;
        const started = performance.now();
        const { data, fallback } = await app(`/api/posts?${params}`, { token: member, mode, metadata: true });
        const ms = performance.now() - started;
        assert(data.items.length <= 20 && typeof data.hasNext === 'boolean');
        const ids = data.items.map(post => Number(post.id));
        assert.equal(new Set(ids).size, ids.length);
        return { page: { ids, hasNext: data.hasNext }, fallback, ms };
    }

    async function write(phase, operation, route, options) {
        const response = await app(route, options);
        if (operation === 'deleted') load?.inactive.set(Number(route.split('/').at(-1)), performance.now());
        const counts = (checks.writes[phase] ??= {});
        counts[operation] = (counts[operation] ?? 0) + 1;
        return response;
    }
    const create = async (key, phase, body = defaultBody) => Number((await write(phase, 'created', '/api/posts', {
        method: 'POST', status: 201, token: member, body: { category: 'FREE', title: queries[key], body },
    })).id);
    const edit = (id, title, body = defaultBody, category = 'FREE', phase = 'scanning') => write(phase, 'edited', `/api/posts/${id}`, {
        method: 'PATCH', token: member, body: { category, title, body },
    });
    const remove = (id, phase) => write(phase, 'deleted', `/api/posts/${id}`, { method: 'DELETE', token: member, status: 204 });

    async function hide(id, phase) {
        await app('/api/reports', { method: 'POST', token: neighbor, status: 204,
            body: { targetType: 'POST', targetId: String(id), reason: 'ABUSE' } });
        await write(phase, 'hidden', `/api/admin/reports?targetType=POST&targetId=${id}`, {
            method: 'PATCH', token: admin, status: 204, body: { status: 'HIDDEN' },
        });
        load?.inactive.set(id, performance.now());
    }

    async function expectPost(phase, fallback, key, id, visible, options) {
        const result = await read(queries[key], { phase, ...options });
        assertFallback(result.fallback, fallback, `${phase}: ${key} fallback`);
        assert.equal(result.page.ids.includes(id), visible, `${phase}: ${key} visibility`);
    }

    const fetchRows = (after, through) => readRevisions(readRows, after, through, plan.batchRows);
    const latestId = () => readScalar('SELECT CAST(MAX(post_id) AS CHAR) FROM zip.search_index_outbox;');
    const refresh = target => elastic(`${target}/_refresh`, { method: 'POST' });
    const uuid = async target => Object.values(await elastic(`${target}/_settings`))[0].settings.index.uuid;
    const rawDoc = (target, id) => elastic(`${target}/_doc/${id}`);

    async function verifyInventory(target) {
        assert.equal(await pending(), 0);
        const missingRevisions = await readScalar(`SELECT COUNT(*) FROM zip.posts p LEFT JOIN zip.search_index_outbox o
            ON p.id = o.post_id WHERE o.post_id IS NULL;`);
        assert.equal(missingRevisions, '0');
        const last = await latestId();
        const inventory = { total: 0, visible: 0, tombstones: 0, mismatches: 0 };
        let after = '0';
        while (true) {
            const rows = await fetchRows(after, last);
            const response = await elastic(`${target}/_search`, { method: 'POST', body: {
                size: plan.batchRows, sort: [{ post_id: 'asc' }], version: true,
                ...(after === '0' ? {} : { search_after: [Number(after)] }),
            } });
            assert(!response.timed_out && response._shards.failed === 0);
            const hits = response.hits.hits;
            assert.equal(hits.length, rows.length, `Inventory page length mismatch after ${after}`);
            if (!rows.length) break;
            for (const [i, row] of rows.entries()) {
                const hit = hits[i];
                assert.equal(hit._id, row.id);
                assert.equal(String(hit._version), row.revision, `Inventory revision mismatch for ${row.id}`);
                assert.deepEqual(hit._source, searchDocument(row), `Inventory document mismatch for ${row.id}`);
                inventory[row.status === 'VISIBLE' ? 'visible' : 'tombstones']++;
            }
            inventory.total += rows.length;
            after = rows.at(-1).id;
        }
        return inventory;
    }

    const stableScopes = {
        here: [401, 404, 405, 406, 407], near: [401, 402, 404, 405, 406, 407], all: [401, 402, 403, 404, 405, 406, 407],
    };
    const baseline = {};
    function assertFallback(actual, expected, message) {
        if (expected === 'http-404') {
            assert(['http-404', 'timeout'].includes(actual), message);
            const reasons = (checks.fallback.reasons ??= {});
            reasons[actual] = (reasons[actual] ?? 0) + 1;
        } else assert.equal(actual, expected, message);
    }

    async function fallbackProbe(phase, scope) {
        const result = await read(scopeCheck.query, { phase, scope });
        assertFallback(result.fallback, 'http-404', `${phase}: ${scope}`);
        assert.deepEqual(result.page, baseline[scope]);
        if (phase === 'while-missing') probeTimes.push(result.ms);
    }

    try {
        assert.equal(await pending(), plan.initialPosts, 'All seed posts must initially be pending');
        startWorker(index, plan.batchRows);
        await settle();
        const firstRefresh = await refresh(index);
        const firstCount = await elastic(`${index}/_count`);
        const firstAcknowledged = await readScalar('SELECT COUNT(*) FROM zip.search_index_outbox WHERE applied_revision = 1;');
        checks.initialIndex = { refreshShards: firstRefresh._shards, countShards: firstCount._shards,
            documents: firstCount.count, acknowledged: Number(firstAcknowledged) };
        assert.equal(firstAcknowledged, String(plan.initialPosts));
        assert.equal(firstRefresh._shards.failed, 0);
        assert.equal(firstCount._shards.failed, 0);
        assert.equal(firstCount.count, plan.initialPosts);
        const warmupDeadline = performance.now() + plan.settleTimeoutMs;
        let warmup;
        do {
            warmup = await read(cases[0].query, { ...cases[0], phase: 'warmup' });
            if (warmup.fallback) await delay(plan.settlePollMs);
        } while (warmup.fallback && performance.now() < warmupDeadline);
        assert.equal(warmup.fallback, null, 'Nori API did not warm up');
        const previous = require('./nori-refinement-results-v1.json');
        const quality = new Map();
        for (const test of cases) {
            const actual = await read(test.query, { ...test, phase: 'quality-before' });
            assert.equal(actual.fallback, null);
            assert.deepEqual(actual.page.ids, previous.rows.find(row => row.id === test.id).results[nori].ids, test.id);
            quality.set(test.id, actual.page);
        }
        for (const [scope, expected] of Object.entries(stableScopes)) {
            const result = await read(scopeCheck.query, { scope, mode: 'like', phase: 'mysql-baseline' });
            assert.deepEqual([...result.page.ids].sort((a, b) => a - b), expected);
            baseline[scope] = result.page;
        }

        if (load) {
            console.log('Running the 20 and 40 searches/s stages before index loss.');
            await load.beforeLoss();
            await settle();
        }
        const edited = await create('oldTitle', 'before-loss', queries.oldBody);
        const hidden = await create('hidden', 'before-loss');
        const deleted = await create('deleted', 'before-loss');
        const moved = await create('moved', 'before-loss');
        const recategorized = await create('recategorized', 'before-loss');
        const preHidden = await create('preHidden', 'before-loss');
        const preDeleted = await create('preDeleted', 'before-loss');
        await hide(preHidden, 'before-loss');
        await remove(preDeleted, 'before-loss');
        await settle();
        await refresh(index);
        for (const [key, id] of [['oldTitle', edited], ['oldBody', edited], ['hidden', hidden], ['deleted', deleted],
            ['moved', moved], ['recategorized', recategorized]]) await expectPost('before-loss', null, key, id, true);
        const oldUuid = await uuid(index);
        checks.beforeLoss = { indexUuid: oldUuid, documents: (await elastic(`${index}/_count`)).count, pending: await pending() };
        await stopWorker();

        const lossStart = performance.now();
        assert.equal((await elastic(index, { method: 'DELETE' })).acknowledged, true);
        const missing = await elastic(`${index}/_search`, { status: 404 });
        assert.equal(missing.error.type, 'index_not_found_exception');
        assert.equal(await pending(), 0, 'Already acknowledged rows must be lost from Elasticsearch only');
        checks.fallback.indexMissingHttpStatus = missing.status;
        const scopes = Object.keys(stableScopes);
        if (!load) {
            pollWhileMissing = true;
            probeTask = (async () => {
                for (let i = 0; pollWhileMissing; i++) {
                    await fallbackProbe('while-missing', scopes[i % scopes.length]);
                    await delay(plan.searchProbeIntervalMs);
                }
            })().catch(error => { probeError = error; });
        }
        const lossCreated = await create('lossCreated', 'index-missing');
        await expectPost('index-missing', 'http-404', 'lossCreated', lossCreated, true);
        const highWater = await latestId();
        assert.equal(highWater, String(lossCreated));
        const scanStart = performance.now();
        await createSearchIndex(replacement);
        assert.equal((await elastic(`${replacement}/_count`)).count, 0);
        const replacementUuid = await uuid(replacement);
        assert.notEqual(replacementUuid, oldUuid);
        startWorker(replacement);

        const forbidden = [['oldTitle', edited], ['oldBody', edited], ['hidden', hidden], ['deleted', deleted],
            ['moved', moved], ['recategorized', recategorized], ['preHidden', preHidden], ['preDeleted', preDeleted]];
        const visible = [['newTitle', edited], ['newBody', edited], ['lossCreated', lossCreated],
            ['moved', moved, { regionId: regions.neighbor }], ['recategorized', recategorized, { category: 'TIP' }]];
        async function verifyChanges(phase, reason) {
            for (const [key, id] of forbidden) await expectPost(phase, reason, key, id, false);
            for (const [key, id, options] of visible) await expectPost(phase, reason, key, id, true, options);
        }

        const scanner = { client: mysqlClient, port: dbPort, url: esUrl, target: replacement, highWater,
            batchRows: plan.batchRows, env: workerEnv, timeout: plan.settleTimeoutMs };
        if (load) {
            load.mark('partial-scan');
            load.startPeak();
        }
        if (restart) {
            const partial = await scanInProcess({ ...scanner, stopAfter: restart.stopAfterBatches });
            const stoppedAt = performance.now();
            assert.equal(partial.batches, restart.stopAfterBatches);
            assert.equal(partial.rows, restart.stopAfterBatches * plan.batchRows);
            assert(BigInt(partial.lastId) < BigInt(highWater));
            const probesBefore = report.searchRequests['while-missing'];
            const phase = 'scanner-stopped';
            load?.mark(phase);
            assert.equal((await elastic(`${index}/_search`, { status: 404 })).status, 404);
            for (const id of [restart.editId, restart.deleteId]) assert.equal((await rawDoc(replacement, id))._version, 1);
            const created = await create('restartCreated', phase);
            assert(BigInt(created) > BigInt(highWater));
            await edit(restart.editId, queries.restartEdited, defaultBody, 'FREE', phase);
            await remove(restart.deleteId, phase);
            visible.push(['restartCreated', created], ['restartEdited', restart.editId]);
            await expectPost(phase, 'http-404', 'restartCreated', created, true);
            await expectPost(phase, 'http-404', 'restartEdited', restart.editId, true);
            await settle();
            await delay(Math.max(0, restart.minimumStoppedMs - (performance.now() - stoppedAt)));
            assert.equal(await uuid(replacement), replacementUuid);
            assert.equal((await rawDoc(replacement, restart.editId))._version, 2);
            assert.equal((await rawDoc(replacement, restart.deleteId))._version, 2);
            checks.restart = { partial, stoppedMs: rounded(performance.now() - stoppedAt),
                searchesWhileStopped: load ? load.phases[phase]?.search ?? 0 : report.searchRequests['while-missing'] - probesBefore,
                replayStartId: '0' };
            assert(checks.restart.searchesWhileStopped > 0);
            console.log(`Stopped the scanner after ${partial.rows} rows. Rescanning the same index from ID 0.`);
        }

        const beforeWrite = async batch => {
            if (batch.some(row => Number(row.id) === edited)) {
                const oldControls = batch.filter(row => [edited, hidden, deleted, moved, recategorized].includes(Number(row.id)));
                assert.equal(oldControls.length, 5, 'The fixed race controls must occur in one captured page');
                assert(oldControls.every(row => row.revision === '1' && row.status === 'VISIBLE'));
                const scanCreated = await create('scanCreated', 'scanning');
                assert(BigInt(scanCreated) > BigInt(highWater));
                visible.push(['scanCreated', scanCreated]);
                await edit(edited, queries.newTitle, queries.newBody);
                await hide(hidden, 'scanning');
                await remove(deleted, 'scanning');
                mysql(`UPDATE zip.posts SET region_id = ${regions.neighbor} WHERE id = ${moved};`);
                checks.writes.scanning.moved = 1;
                await edit(recategorized, queries.recategorized, defaultBody, 'TIP');
                await settle();
                await verifyChanges('scanning', 'http-404');
                const replay = await writeBatch(esUrl, oldControls, replacement);
                assert.equal(replay.conflicts, oldControls.length);
                assert.equal(replay.failed, 0);
                checks.scan.delayedOlderWritesRejected = replay.conflicts;
            }
        };
        load?.mark('scanner-restarted');
        const replayStarted = performance.now();
        const completed = restart ? await scanInProcess({ ...scanner, hookId: edited, beforeWrite }) : await scan({
            fetchRows: after => fetchRows(after, highWater), writeRows: rows => writeBatch(esUrl, rows, replacement), beforeWrite,
        });
        Object.assign(checks.scan, completed);
        if (restart) {
            assert(completed.conflicts >= checks.restart.partial.rows, 'The restarted scan must replay the partial scan');
            checks.restart.replayScanMs = rounded(performance.now() - replayStarted);
        }
        checks.scan.completedMs = rounded(performance.now() - scanStart);
        assert.equal(checks.scan.rows, checks.beforeLoss.documents + 1);
        assert.equal(checks.scan.delayedOlderWritesRejected, 5);
        if (load) {
            load.mark('scan-complete');
            // Drain the fixed-rate writes before comparing every field and switching the alias.
            await load.finishPeak();
        }
        await settle();
        await refresh(replacement);
        checks.beforePublish = await verifyInventory(replacement);
        const hiddenOrDeleted = [hidden, deleted, preHidden, preDeleted];
        if (restart) hiddenOrDeleted.push(restart.deleteId);
        for (const id of hiddenOrDeleted) {
            assert.deepEqual((await rawDoc(replacement, id))._source, { post_id: String(id), search_visible: false });
        }
        save();
        console.log('Full MySQL scan, delayed revisions, and replacement inventory verified.');

        pollWhileMissing = false;
        await probeTask;
        if (probeError) throw probeError;
        if (!load) assert(probeTimes.length >= scopes.length);
        await Promise.all(scopes.map(scope => fallbackProbe('immediately-before-publish', scope)));
        assert(checks.fallback.reasons['http-404'] > 0, 'API must exercise missing-index fallback');

        const cutoverWrite = create('switchCreated', 'alias-publish');
        const publication = elastic('/_aliases', { method: 'POST', body: { actions: [
            { add: { index: replacement.slice(1), alias: index.slice(1), is_write_index: true } },
        ] } });
        const [publicationResult, switchCreated] = await Promise.all([publication, cutoverWrite]);
        assert.equal(publicationResult.acknowledged, true);
        checks.fallback.untilAliasConfirmationMs = rounded(performance.now() - lossStart);
        assert.deepEqual(Object.keys(await elastic(`/_alias${index}`)), [replacement.slice(1)]);
        assert.equal(await uuid(index), replacementUuid);
        await settle();
        await stopWorker();
        startWorker(index);
        const aliasCreated = await create('aliasCreated', 'after-publish');
        visible.push(['switchCreated', switchCreated], ['aliasCreated', aliasCreated]);
        await settle();
        await refresh(index);
        await verifyChanges('after-publish', null);
        for (const test of cases) {
            const actual = await read(test.query, { ...test, phase: 'quality-after' });
            assert.equal(actual.fallback, null);
            assert.deepEqual(actual.page, quality.get(test.id), test.id);
        }
        checks.quality = { fixedCases: cases.length, exactPagesRestored: cases.length };
        checks.visibility = { fallbackCases: report.searchRequests['index-missing'] + report.searchRequests.scanning +
                (report.searchRequests['scanner-stopped'] ?? 0),
            restoredCases: forbidden.length + visible.length, privacyOrStaleViolations: 0 };
        checks.afterPublish = { indexUuid: replacementUuid, ...await verifyInventory(index), pending: await pending() };
        assert.equal(checks.afterPublish.total, plan.initialPosts + 11 + Number(Boolean(restart)) + (load?.writes.create ?? 0));
        assert.equal(checks.afterPublish.tombstones, hiddenOrDeleted.length + (load?.writes.delete ?? 0));
        if (load) {
            checks.integrityPassed = true;
            assert(load.evaluate(), 'Fixed-rate rebuild workload did not meet the trial criteria');
        }
        checks.passed = true;
    } finally {
        pollWhileMissing = false;
        await probeTask;
        await load?.finishPeak();
        await stopWorker();
        if (!load) checks.fallback.periodicSearches = stats(probeTimes);
        save();
    }
}

module.exports = { run };
