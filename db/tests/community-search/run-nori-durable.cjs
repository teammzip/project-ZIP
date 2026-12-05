const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { index, writeBatch } = require('./nori-index-worker.cjs');

async function until(description, condition) {
    const deadline = performance.now() + 15000;
    while (performance.now() < deadline) {
        const result = await condition();
        if (result) return result;
        await delay(50);
    }
    throw new Error(`Timed out: ${description}`);
}

async function run({ report, save, proxy, esUrl, elastic, app, mysql, mysqlClient, dbPort, workerEnv, cases, scopeCheck,
    regions, member, neighbor, admin, login }) {
    const nori = 'nori-refined';
    const category = 'FREE';
    const defaultBody = '동네 주민을 위한 운영 기록입니다.';
    const pending = () => Number(mysql('SELECT COUNT(*) FROM zip.search_index_outbox WHERE pending = TRUE;'));
    const settle = () => until('index outbox empty', () => pending() === 0);
    const refresh = () => elastic(`${index}/_refresh`, { method: 'POST' });
    const rawDoc = id => elastic(`${index}/_doc/${id}`);
    const outbox = id => mysql(`SELECT revision, applied_revision FROM zip.search_index_outbox WHERE post_id = ${id};`)
        .split('\t').map(Number);
    const counts = {};
    report.searchRequests = counts;
    const checks = report.durable = {};
    let worker;

    function start(hook = '') {
        assert(!worker);
        const child = fork(path.join(__dirname, 'nori-index-worker.cjs'), [mysqlClient, String(dbPort), proxy.url, hook],
            { env: workerEnv, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
        const messages = [];
        child.on('message', message => messages.push(message));
        worker = { child, messages };
        return (stage, accept = () => true) => until(`index worker ${stage}`, () => {
            assert.equal(child.exitCode, null, 'Index worker exited');
            return messages.find(message => message.stage === stage && accept(message));
        });
    }

    async function stop() {
        if (!worker) return;
        const { child } = worker;
        worker = undefined;
        if (child.exitCode !== null || child.signalCode !== null) return;
        const exit = once(child, 'exit');
        assert(child.kill(), 'Unable to stop the isolated index worker');
        await exit;
    }

    async function read(query, options = {}) {
        const { scope = 'here', filter = category, regionId, page = 0, mode = nori, phase, allowFallback = false } = options;
        const params = new URLSearchParams({ q: query, scope, category: filter, page });
        if (regionId) params.set('regionId', regionId);
        counts[phase] = (counts[phase] ?? 0) + 1;
        const { data, fallback } = await app(`/api/posts?${params}`, { token: member, mode, metadata: true });
        if (!allowFallback) assert.equal(fallback, null, `${phase}: unexpected fallback for ${query}`);
        assert(data.items.length <= 20 && typeof data.hasNext === 'boolean');
        const ids = data.items.map(post => Number(post.id));
        assert.equal(new Set(ids).size, ids.length);
        return { ids, hasNext: data.hasNext, fallback };
    }

    async function create(title, body = defaultBody, token = member) {
        const post = await app('/api/posts', { method: 'POST', token, status: 201, body: { category, title, body } });
        return Number(post.id);
    }

    const edit = (id, title, body = defaultBody, nextCategory = category) => app(`/api/posts/${id}`, {
        method: 'PATCH', token: member, body: { category: nextCategory, title, body },
    });

    async function searchContains(query, id, expected, phase, options = {}) {
        const result = await read(query, { ...options, phase });
        assert.equal(result.ids.includes(id), expected, `${phase}: ${query}: ${JSON.stringify(result)}`);
        return result.ids;
    }

    try {
        assert.equal(pending(), report.posts);
        start();
        await settle();
        await refresh();
        assert.equal((await elastic(`${index}/_count`)).count, report.posts);
        assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.search_index_outbox WHERE applied_revision = 1;')), report.posts);
        checks.backfill = { posts: report.posts, acknowledged: report.posts };
        await until('warm Nori API without a fallback', async () => !(await read(scopeCheck.paginationQuery,
            { phase: 'warmup', allowFallback: true })).fallback);

        const previous = require('./nori-refinement-results-v1.json');
        for (const test of cases) {
            const expected = previous.rows.find(row => row.id === test.id).results[nori].ids;
            const actual = await read(test.query, { scope: test.scope, filter: test.category, phase: 'quality' });
            assert.deepEqual(actual.ids, expected, `Quality regression: ${test.id}`);
        }
        checks.quality = { fixedCases: cases.length, unchangedIdOrder: cases.length };
        save();
        console.log('Backfill and all 31 fixed search results verified.');

        const oldTitle = '도토리 출입증';
        const oldBody = '은하수 통행증';
        const firstEdit = '단풍 출입증';
        const firstBody = '해바라기 통행증';
        const latestTitle = '조약돌 출입증';
        const latestBody = '바람개비 통행증';
        const titles = { created: '매듭 보관함', hidden: '나비 우편함', deleted: '참새 출입증', moved: '노을 보관함',
            recategorized: '고래 보관함', withdrawal: '종달새 우편함' };
        const edited = await create(oldTitle, oldBody);
        const hidden = await create(titles.hidden);
        const deleted = await create(titles.deleted);
        const moved = await create(titles.moved);
        const recategorized = await create(titles.recategorized);
        mysql(`INSERT INTO zip.users (id, login_id, password_hash, nickname, region_id, role, region_verified_at)
            SELECT 100010, 'zipeval10', password_hash, '탈퇴평가', region_id, 'USER', NOW() FROM zip.users WHERE id = ${regions.home};`);
        const withdrawing = await login('10');
        const withdrawal = await create(titles.withdrawal, defaultBody, withdrawing);
        await settle();
        await refresh();
        const visible = [[oldTitle, edited], [oldBody, edited], [titles.hidden, hidden], [titles.deleted, deleted],
            [titles.moved, moved], [titles.recategorized, recategorized], [titles.withdrawal, withdrawal]];
        for (const [query, id] of visible) await searchContains(query, id, true, 'before');
        const replay = await Promise.all([edited, hidden, deleted, withdrawal].map(async id => {
            const doc = await rawDoc(id);
            const source = doc._source;
            return { id, revision: doc._version, status: 'VISIBLE', regionId: source.region_id, category: source.category,
                title: source.title, body: source.body, createdAt: source.created_at };
        }));
        await stop();

        const untouched = outbox(edited);
        await app(`/api/posts/${edited}/views`, { method: 'POST', token: member, status: 204 });
        assert.deepEqual(outbox(edited), untouched);
        const transaction = mysql(`START TRANSACTION;
            UPDATE zip.posts SET title = 'rollback control' WHERE id = ${edited};
            SELECT revision, applied_revision FROM zip.search_index_outbox WHERE post_id = ${edited};
            ROLLBACK;
            SELECT revision, applied_revision FROM zip.search_index_outbox WHERE post_id = ${edited};
            SELECT title FROM zip.posts WHERE id = ${edited};`).split(/\r?\n/);
        assert.deepEqual(transaction, ['2\t1', '1\t1', oldTitle]);
        checks.transaction = { revisionBefore: 1, revisionInTransaction: 2, revisionAfterRollback: 1, titleAfterRollback: oldTitle,
            viewWriteLeftRevisionUnchanged: true };

        const created = await create(titles.created);
        await edit(edited, firstEdit, firstBody);
        assert.deepEqual(outbox(edited), [2, 1]);
        await app('/api/reports', { method: 'POST', body: { targetType: 'POST', targetId: String(hidden), reason: 'ABUSE' },
            token: neighbor, status: 204 });
        await app(`/api/admin/reports?targetType=POST&targetId=${hidden}`, { method: 'PATCH', body: { status: 'HIDDEN' },
            token: admin, status: 204 });
        await app(`/api/posts/${deleted}`, { method: 'DELETE', token: member, status: 204 });
        await app('/api/auth/me', { method: 'DELETE', token: withdrawing, status: 204 });
        assert.equal(mysql(`SELECT COUNT(*) FROM zip.posts WHERE id = ${withdrawal};`), '0');
        assert.deepEqual(outbox(withdrawal), [2, 1]);
        mysql(`UPDATE zip.posts SET region_id = ${regions.neighbor} WHERE id = ${moved};`);
        await edit(recategorized, titles.recategorized, defaultBody, 'TIP');

        const beforeSync = {};
        for (const [query, id] of visible) beforeSync[query] = await searchContains(query, id, false, 'stale');
        const currentQueries = [[firstEdit, edited, {}], [firstBody, edited, {}], [titles.created, created, {}],
            [titles.moved, moved, { regionId: regions.neighbor }], [titles.recategorized, recategorized, { filter: 'TIP' }]];
        for (const [query, id, options] of currentQueries) {
            await searchContains(query, id, false, 'stale', options);
            await searchContains(query, id, true, 'stale', { ...options, mode: 'like' });
        }
        const raw = await elastic(`${index}/_search`, { method: 'POST', body: { version: true, query: { match: { title: oldTitle } } } });
        assert(raw.hits.hits.some(hit => Number(hit._id) === edited && hit._version === 1));
        checks.stale = { oldIndexRevision: 1, mysqlRevision: 2, rawOldTitleMatched: true, noriAfterCommit: beforeSync,
            committedChangesMissingUntilIndexRefresh: currentQueries.length };
        assert.equal(pending(), 7);
        save();
        console.log('Old title and body matches, moved, hidden, deleted, and withdrawn controls blocked while the index is stale.');

        proxy.setFault('index-503');
        const failed = await start()('retry', event => event.reason === 'Elasticsearch bulk HTTP 503');
        assert.equal(pending(), 7);
        await stop();
        await edit(edited, latestTitle, latestBody);
        assert.deepEqual(outbox(edited), [3, 1]);
        proxy.setFault(null);

        const beforeAck = await start('pause-before-ack')('beforeAck');
        assert.equal(beforeAck.accepted, 7);
        assert.equal(beforeAck.conflicts, 0);
        assert.equal((await rawDoc(edited))._version, 3);
        assert.deepEqual(outbox(edited), [3, 1]);
        assert.equal(pending(), 7);
        await stop();
        assert.equal(pending(), 7);
        const afterCrash = await start()('ack');
        assert.equal(afterCrash.conflicts, 7);
        assert.equal(afterCrash.acknowledged, 7);
        await settle();
        await refresh();
        assert.deepEqual(outbox(edited), [3, 3]);

        const forbidden = [[oldTitle, edited], [oldBody, edited], [firstEdit, edited], [firstBody, edited],
            [titles.hidden, hidden], [titles.deleted, deleted], [titles.withdrawal, withdrawal], [titles.moved, moved],
            [titles.recategorized, recategorized]];
        const restored = [[latestTitle, edited, {}], [latestBody, edited, {}], [titles.created, created, {}],
            [titles.moved, moved, { regionId: regions.neighbor }], [titles.recategorized, recategorized, { filter: 'TIP' }]];
        for (const [query, id, options] of restored) await searchContains(query, id, true, 'recovered', options);
        for (const [query, id] of forbidden) await searchContains(query, id, false, 'recovered');

        const late = await writeBatch(esUrl, replay);
        assert.equal(late.conflicts, replay.length);
        assert.equal(late.failed, 0);
        await refresh();
        assert.equal((await rawDoc(edited))._source.title, latestTitle);
        const tombstones = {};
        for (const id of [hidden, deleted, withdrawal]) {
            const doc = await rawDoc(id);
            assert.equal(doc._version, 2);
            assert.deepEqual(doc._source, { post_id: String(id), search_visible: false });
            tombstones[id] = { revision: doc._version, ...doc._source };
        }
        for (const [query, id] of forbidden) await searchContains(query, id, false, 'replay');
        checks.restart = { failed, pendingAfterFailure: 7, beforeAck, pendingAfterTermination: 7, afterCrash, pendingAfterRestart: pending(),
            lateConflicts: late.conflicts, restoredQueries: restored.map(([query]) => query), hiddenQueries: forbidden.map(([query]) => query), tombstones };
        save();

        await stop();
        const raceFirst = '초승달 출입증';
        const raceLatest = '보름달 출입증';
        await edit(edited, raceFirst);
        const next = start('pause-before-ack');
        await next('beforeAck');
        await edit(edited, raceLatest);
        assert.deepEqual(outbox(edited), [5, 3]);
        worker.child.send('continue');
        const ignored = await next('ack');
        assert.equal(ignored.acknowledged, 0);
        const latest = await next('ack', row => row.acknowledged === 1);
        await settle();
        await refresh();
        assert.deepEqual(outbox(edited), [5, 5]);
        await searchContains(raceFirst, edited, false, 'ackRace');
        await searchContains(raceLatest, edited, true, 'ackRace');
        checks.ackRace = { olderBatchAccepted: ignored.accepted, olderBatchAcknowledged: ignored.acknowledged,
            newerBatchAcknowledged: latest.acknowledged, finalRevision: 5 };
        console.log('Worker stops, crash before acknowledgement, duplicate replay, and guarded acknowledgement verified.');

        await stop();
        const { paginationQuery, paginationCount, paginationStaleCount } = scopeCheck;
        const allIds = Array.from({ length: paginationCount }, (_, i) => 500 + i);
        const firstStale = 500 + paginationCount;
        mysql(`UPDATE zip.posts SET title='정리한 주민 안내', body='기존 준비는 끝났습니다.'
            WHERE id BETWEEN ${firstStale} AND ${firstStale + paginationStaleCount - 1};`);
        assert.equal(pending(), paginationStaleCount);
        const staleHits = await elastic(`${index}/_search`, { method: 'POST', body: { size: 64, version: true,
            query: { combined_fields: { query: paginationQuery, fields: ['title^3', 'body'], operator: 'and' } },
            sort: ['_score', { created_at: 'desc' }, { post_id: 'desc' }] } });
        const staleCount = staleHits.hits.hits.filter(hit => Number(hit._id) >= firstStale && hit._version === 1).length;
        assert.equal(staleCount, 64);
        const pages = [];
        for (let page = 0; page < 3; page++) pages.push(await read(paginationQuery, { page, phase: 'pagination' }));
        assert.deepEqual(pages.map(page => [page.ids.length, page.hasNext]), [[20, true], [1, false], [0, false]]);
        assert.deepEqual(pages.flatMap(page => page.ids).sort((a, b) => a - b), allIds);
        start();
        await settle();
        await refresh();
        assert.deepEqual(await read(paginationQuery, { phase: 'pagination' }), pages[0]);
        checks.pagination = { firstBatchStale: staleCount, staleDocuments: paginationStaleCount, pages, pendingAfterRestart: pending() };
        save();
    } finally {
        await stop();
        proxy.setFault(null);
    }
}

module.exports = { run };
