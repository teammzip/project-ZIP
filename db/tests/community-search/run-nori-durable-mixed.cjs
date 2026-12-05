const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { run: runMixed, stats } = require('./run-nori-mixed.cjs');
const { index } = require('./nori-index-worker.cjs');

const baseline = 'like';
const nori = 'nori-refined';
const rounded = ms => Number(ms.toFixed(2));
const here = query => ({ query, scope: 'here' });
const contains = (result, post) => result.data.items.some(item => Number(item.id) === post.id);

async function waitFor(description, timeoutMs, pollMs, check) {
    const deadline = performance.now() + timeoutMs;
    do {
        const result = await check();
        if (result) return result;
        await delay(pollMs);
    } while (performance.now() < deadline);
    throw new Error(`Timed out: ${description}`);
}

async function run(context) {
    const { plan, report, save, proxy, elastic, mysql, mysqlClient, dbPort, workerEnv, outboxSql, posts, regions } = context;
    const triggerSql = outboxSql.replaceAll('\r\n', '\n').match(/^DELIMITER \/\/\n[\s\S]*?^DELIMITER ;$/m)?.[0];
    assert(triggerSql, 'Missing outbox trigger declarations');
    const triggerNames = [...triggerSql.matchAll(/^CREATE TRIGGER (search_index_\w+)/gm)].map(([, name]) => name);
    assert.equal(triggerNames.length, 4);
    let triggersInstalled = true;
    let worker;
    let acknowledged = 0;
    let retries = 0;
    let failedItems = 0;
    const pending = () => Number(mysql('SELECT COUNT(*) FROM zip.search_index_outbox WHERE pending = TRUE;'));
    const refresh = () => elastic(`${index}/_refresh`, { method: 'POST' });

    function start() {
        assert(!worker);
        worker = fork(path.join(__dirname, 'nori-index-worker.cjs'), [mysqlClient, String(dbPort), proxy.url],
            { env: workerEnv, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
        worker.on('message', message => {
            if (message.stage === 'ack') {
                acknowledged += message.acknowledged;
                failedItems += message.failed;
            }
            if (message.stage === 'retry') retries++;
        });
    }

    async function stop() {
        if (!worker) return;
        const child = worker;
        worker = undefined;
        if (child.exitCode !== null || child.signalCode !== null) return;
        const exit = once(child, 'exit');
        assert(child.kill(), 'Could not stop the isolated worker');
        await exit;
    }

    async function waitUntilDrained() {
        if (!worker) return;
        await waitFor('outbox to drain', 120000, 250, () => {
            assert.equal(worker.exitCode ?? worker.signalCode, null, 'Index worker exited');
            return pending() === 0;
        });
        assert.equal(failedItems, 0, 'Elasticsearch rejected index items');
    }

    async function prepare(mode) {
        if (mode === baseline) {
            await stop();
            if (triggersInstalled) {
                mysql(`USE zip; ${triggerNames.map(name => `DROP TRIGGER ${name};`).join('\n')}`);
                triggersInstalled = false;
            }
            return;
        }
        if (!triggersInstalled) {
            mysql(`USE zip;\n${triggerSql}\n`);
            triggersInstalled = true;
        }
        if (!worker) start();
    }

    async function refreshReady() {
        if (!worker) return;
        await waitUntilDrained();
        await refresh();
    }

    async function clean(ids) {
        if (!worker) return;
        await waitUntilDrained();
        // Experimental IDs are never reused. Remove their tombstones outside measurement so each period starts with the same corpus.
        const body = ids.map(id => JSON.stringify({ delete: { _id: String(id) } })).join('\n') + '\n';
        const response = await elastic(`${index}/_bulk`, { method: 'POST', body, ndjson: true });
        assert.equal(response.items.length, ids.length);
        assert(response.items.every(item => item.delete.status === 200));
        await refresh();
        mysql(`DELETE FROM zip.search_index_outbox WHERE post_id IN (${ids.join(',')});`);
    }

    async function checkAdditionalPhases({ mixedRound, summarize, probe, create, edit, deactivate, assertNoLeaks }) {
        report.indexLag = { method: 'First API observation after a successful write, 50ms polling, no forced refresh', trials: [] };
        const read = async (mode, test, phase) => {
            const row = await probe(mode, test, phase);
            assert.equal(row.fallback, null, `Unexpected fallback in ${phase}`);
            return row;
        };
        const { beforeTitle, beforeBody, afterTitle, afterBody } = plan.freshnessQueries;
        async function visible(mode, post, title, body) {
            const seen = {};
            await waitFor('title and body to become searchable', plan.freshnessTimeoutMs, plan.freshnessPollMs, async () => {
                await Promise.all(Object.entries({ title, body }).filter(([field]) => seen[field] === undefined).map(async ([field, query]) => {
                    const row = await read(mode, here(query), 'freshness');
                    if (contains(row, post)) seen[field] = rounded(row.ended - post.acknowledged);
                    else assert.equal(mode, nori, 'Committed MySQL write was missing');
                }));
                return Object.keys(seen).length === 2;
            });
            return seen;
        }
        for (const mode of [baseline, nori]) {
            await prepare(mode);
            const ids = [];
            try {
                for (let trial = 1; trial <= plan.freshnessTrialsPerEngine; trial++) {
                    const post = await create(beforeTitle, beforeBody);
                    ids.push(post.id);
                    const created = await visible(mode, post, beforeTitle, beforeBody);
                    await edit(post, afterTitle, afterBody);
                    const oldChecks = await Promise.all([beforeTitle, beforeBody].map(query => read(mode, here(query), 'freshness')));
                    assert(oldChecks.every(row => !contains(row, post)), 'Edited post still matches an old title or body');
                    const edited = await visible(mode, post, afterTitle, afterBody);
                    await deactivate(post, 'deleted');
                    report.indexLag.trials.push({ mode, trial, created, edited });
                }
            } finally {
                if (ids.length) {
                    mysql(`DELETE FROM zip.posts WHERE id IN (${ids.join(',')});`);
                    await clean(ids);
                    for (const id of ids) posts.delete(id);
                }
            }
        }
        report.indexLag.byEngine = Object.fromEntries([baseline, nori].map(mode => [mode,
            Object.fromEntries(['created', 'edited'].map(operation => [operation,
                Object.fromEntries(['title', 'body'].map(field => [field,
                    stats(report.indexLag.trials.filter(row => row.mode === mode).map(row => row[operation][field]))]))]))]));
        save();
        console.log('Natural index visibility and old term checks complete.');

        report.failure = { injection: 'Search timeout before headers and bulk HTTP 503', rounds: [] };
        const outageRows = Object.fromEntries([baseline, nori].map(mode => [mode, { rows: [], writes: [] }]));
        const q = plan.outageQueries;
        for (const [round, order] of plan.outageOrders.entries()) {
            for (const mode of order) {
                const withOutage = mode === nori;
                let checks;
                let recovery;
                let started;
                let retryStart;
                const hooks = {
                    reset: () => proxy.setFault(null),
                    async beforeWaves(track) {
                        const edited = track(await create(q.beforeTitle, q.beforeBody));
                        const hidden = track(await create(q.hidden));
                        const deleted = track(await create(q.deleted));
                        const moved = track(await create(q.moved));
                        await refreshReady();
                        for (const [query, post] of [[q.beforeTitle, edited], [q.beforeBody, edited], [q.hidden, hidden], [q.deleted, deleted], [q.moved, moved]]) {
                            assert(contains(await read(mode, here(query), 'outageControls'), post), `Missing public control ${query}`);
                        }
                        if (withOutage) {
                            started = performance.now();
                            retryStart = retries;
                            proxy.setFault('outage');
                        }
                        await edit(edited, q.afterTitle, q.afterBody);
                        await deactivate(hidden, 'hidden');
                        await deactivate(deleted, 'deleted');
                        mysql(`UPDATE zip.posts SET region_id = ${regions.neighbor} WHERE id = ${moved.id};`);
                        moved.region = 'neighbor';
                        const created = track(await create(q.created));
                        checks = [[here(q.beforeTitle), edited, false], [here(q.beforeBody), edited, false],
                            [here(q.hidden), hidden, false], [here(q.deleted), deleted, false], [here(q.moved), moved, false],
                            [here(q.afterTitle), edited, true], [here(q.afterBody), edited, true], [here(q.created), created, true],
                            [{ ...here(q.moved), regionId: regions.neighbor }, moved, true]];
                    },
                    async afterWaves() {
                        for (const [test, post, expected] of checks) {
                            const mysqlResult = await read(baseline, test, 'outageControls');
                            assert.equal(contains(mysqlResult, post), expected);
                            if (withOutage) {
                                const fallback = await probe(nori, test, 'outageControls');
                                assert.equal(fallback.fallback, 'timeout');
                                assert.deepEqual(fallback.data, mysqlResult.data);
                            }
                        }
                        if (!withOutage) return;
                        const events = proxy.events();
                        recovery = { outageMs: rounded(performance.now() - started),
                            timedOutMatches: events.filter(event => event.affected && event.route.endsWith('/_search')).length,
                            rejectedBulkRequests: events.filter(event => event.affected && event.route.endsWith('/_bulk')).length,
                            workerRetries: retries - retryStart, mysqlPageParityChecks: checks.length, staleChecks: 0 };
                        assert(recovery.workerRetries > 0);
                        proxy.setFault('index-503');
                        for (const [test, post] of checks) {
                            const row = await read(nori, test, 'staleIndex');
                            assert(!contains(row, post), `Stale index returned ${test.query}`);
                            recovery.staleChecks++;
                        }
                        recovery.pendingBeforeRestart = pending();
                        assert(recovery.pendingBeforeRestart >= plan.outageWavesPerRound);
                        await stop();
                        recovery.pendingAfterStop = pending();
                        assert.equal(recovery.pendingAfterStop, recovery.pendingBeforeRestart);
                        proxy.setFault(null);
                        const restoring = performance.now();
                        start();
                        await waitUntilDrained();
                        recovery.drainObservedMs = rounded(performance.now() - restoring);
                        recovery.pendingAfterRestart = pending();
                        recovery.recoveredChecks = 0;
                        for (const [test, post, expected] of checks) {
                            await waitFor(`search restoration: ${test.query}`, plan.freshnessTimeoutMs, plan.freshnessPollMs, async () => {
                                const found = contains(await read(nori, test, 'restored'), post);
                                if (!expected) assert(!found, 'A forbidden match returned after restart');
                                return found === expected;
                            });
                            recovery.recoveredChecks++;
                        }
                        recovery.searchRecoveryObservedMs = rounded(performance.now() - restoring);
                    },
                };
                const { rows, writes, elapsedMs } = await mixedRound(mode, round, plan.outageWavesPerRound, 'outageMeasured', hooks);
                const summary = summarize(rows, writes);
                if (withOutage) {
                    assert.equal(summary.fallbackCount, rows.length, 'Some outage reads did not fall back to MySQL');
                    assert.equal(recovery.timedOutMatches, rows.length + checks.length);
                }
                report.failure.rounds.push({ round: round + 1, mode, elapsedMs, ...summary, ...(recovery ? { recovery } : {}) });
                outageRows[mode].rows.push(...rows);
                outageRows[mode].writes.push(...writes);
                assertNoLeaks();
                save();
            }
            console.log(`Matched outage workload ${round + 1}/${plan.outageOrders.length} complete.`);
        }
        report.failure.byEngine = Object.fromEntries(Object.entries(outageRows).map(([mode, { rows, writes }]) => [mode, summarize(rows, writes)]));
        report.finalState = { posts: Number(mysql('SELECT COUNT(*) FROM zip.posts;')),
            outboxRows: Number(mysql('SELECT COUNT(*) FROM zip.search_index_outbox;')), pending: pending(),
            indexDocuments: (await elastic(`${index}/_count`)).count };
        assert.deepEqual(report.finalState, { posts: report.posts, outboxRows: report.posts, pending: 0, indexDocuments: report.posts });
        report.completed = true;
    }

    try {
        assert.equal(pending(), report.posts);
        const started = performance.now();
        start();
        await refreshReady();
        assert.equal((await elastic(`${index}/_count`)).count, report.posts);
        assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.search_index_outbox WHERE applied_revision = 1;')), report.posts);
        report.backfill = { indexed: report.posts, elapsedMs: rounded(performance.now() - started) };
        save();
        console.log(`Loaded ${report.posts} posts through the durable outbox.`);
        await runMixed({ ...context, durableIndex: { prepare, refreshReady, waitUntilDrained, clean,
            acknowledged: () => acknowledged, checkAdditionalPhases } });
    } finally {
        proxy.setFault(null);
        await stop();
        save();
    }
}

module.exports = { run };
