const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { indexDocument } = require('./nori-index-document.cjs');

const index = '/posts-comparison';
const defaultBatchSize = 64;

function pinTrialWorker(label) {
    const cpuset = process.env.ZIP_NORI_WORKER_CPUSET;
    if (cpuset === undefined) return;
    assert(process.platform === 'linux' && process.env.ZIP_NORI_TRIAL === '1' && /^\d+(,\d+)*$/.test(cpuset));
    // fork() inherits the external client CPU. Re-pin each worker thread to the server CPUs.
    execFileSync('taskset', ['-apc', cpuset, String(process.pid)], { encoding: 'utf8', timeout: 5000 });
    assert.equal(require('node:os').availableParallelism(), new Set(cpuset.split(',')).size);
    if (process.env.ZIP_NORI_WORKER_NICE !== undefined) {
        const priority = Number(process.env.ZIP_NORI_WORKER_NICE);
        assert(Number.isInteger(priority) && priority >= 0 && priority <= 10);
        // Apply nice to every existing thread, not only the main JavaScript thread.
        for (const id of require('node:fs').readdirSync('/proc/self/task')) {
            require('node:os').setPriority(Number(id), priority);
            assert.equal(require('node:os').getPriority(Number(id)), priority);
        }
        console.error(`${label} nice: ${priority}`);
    }
    console.error(`${label} CPU affinity: ${cpuset}`);
}

function trialMysqlHost(url) {
    const staging = process.env.ZIP_NORI_TRIAL === '1';
    const parsed = new URL(url);
    if (staging) assert.equal(parsed.href, 'http://nori-es:9200/');
    else assert.equal(parsed.hostname, '127.0.0.1');
    return staging ? 'nori-db' : '127.0.0.1';
}

function mysqlClientOptions(host, port) {
    return ['--no-defaults', ...(process.platform === 'win32' ? ['--no-login-paths'] : []), '--protocol=TCP',
        `--host=${host}`, `--port=${port}`, '--user=zip_eval', '--database=zip', '--connect-timeout=2',
        '--default-character-set=utf8mb4', '--batch', '--raw', '--skip-column-names'];
}
const postRevisionSelect = `SELECT JSON_OBJECT(
        'id', CAST(o.post_id AS CHAR), 'revision', CAST(o.revision AS CHAR),
        'status', p.status, 'regionId', CAST(p.region_id AS CHAR), 'category', p.category,
        'title', p.title, 'body', p.body, 'createdAt', DATE_FORMAT(p.created_at, '%Y-%m-%dT%H:%i:%sZ'))
      FROM zip.search_index_outbox o LEFT JOIN zip.posts p ON p.id = o.post_id`;

function positiveInteger(value) {
    const digits = String(value);
    assert(/^[1-9][0-9]{0,18}$/.test(digits) && BigInt(digits) <= 9223372036854775807n, 'Invalid index ID or revision');
    return digits;
}

function snapshot(mysql, batchSize) {
    // The pending secondary index avoids walking already acknowledged primary-key rows.
    const select = process.env.ZIP_NORI_CPU_TUNING === '1'
        ? postRevisionSelect.replace('search_index_outbox o LEFT', 'search_index_outbox o FORCE INDEX (search_index_pending) LEFT')
        : postRevisionSelect;
    const result = mysql(`${select}
      WHERE o.pending = TRUE ORDER BY o.post_id LIMIT ${batchSize};`);
    return result ? result.split(/\r?\n/).map(line => JSON.parse(line)) : [];
}

function searchDocument(post) {
    return post.status === 'VISIBLE' ? { ...indexDocument(post, true), search_visible: true }
        : { post_id: String(post.id), search_visible: false };
}

async function writeBatch(url, changes, target = index) {
    assert(/^\/[a-z][a-z0-9-]*$/.test(target), 'Expected a single test index or alias');
    const body = changes.flatMap(post => {
        const id = positiveInteger(post.id);
        const revision = positiveInteger(post.revision);
        return [`{"index":{"_id":"${id}","version":${revision},"version_type":"external"}}`, JSON.stringify(searchDocument(post))];
    }).join('\n') + '\n';
    const response = await fetch(url + target + '/_bulk', { method: 'POST', headers: { 'Content-Type': 'application/x-ndjson' },
        body, signal: AbortSignal.timeout(3000) });
    if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Elasticsearch bulk HTTP ${response.status}`);
    }
    const { items } = await response.json();
    assert.equal(items.length, changes.length, 'Elasticsearch did not report every bulk item');
    const accepted = [];
    let conflicts = 0;
    let failed = 0;
    let retryableFailures = 0;
    for (const [i, { index: item }] of items.entries()) {
        assert.equal(item._id, String(changes[i].id));
        if (item.status === 409 && item.error?.type === 'version_conflict_engine_exception') conflicts++;
        else if (![200, 201].includes(item.status)) {
            failed++;
            if ([429, 502, 503, 504].includes(item.status)) retryableFailures++;
            continue;
        }
        accepted.push(changes[i]);
    }
    return { accepted, conflicts, failed, retryableFailures };
}

function acknowledge(mysql, changes) {
    if (!changes.length) return 0;
    const rows = changes.map(({ id, revision }) => `(${positiveInteger(id)},${positiveInteger(revision)})`);
    // Keep the job pending when a newer revision committed after this snapshot was read.
    return Number(mysql(`UPDATE search_index_outbox SET applied_revision = revision
        WHERE pending = TRUE AND (post_id, revision) IN (${rows.join(',')}); SELECT ROW_COUNT();`));
}

async function main() {
    pinTrialWorker('Index worker');
    const [client, port, url, hook, target, rows] = process.argv.slice(2);
    assert(process.send && client && /^\d+$/.test(port));
    const dbHost = trialMysqlHost(url);
    const batchSize = rows === undefined ? defaultBatchSize : Number(rows);
    assert(Number.isInteger(batchSize) && batchSize >= 1 && batchSize <= 256);
    const pollMs = Number(process.env.ZIP_NORI_WORKER_POLL_MS ?? 100);
    assert(Number.isInteger(pollMs) && pollMs >= 100 && pollMs <= 1000);
    const mysql = input => execFileSync(client, mysqlClientOptions(dbHost, port),
        { input, encoding: 'utf8', windowsHide: true, timeout: 5000 }).trim();
    process.once('disconnect', () => process.exit());
    let pause = hook === 'pause-before-ack';
    while (true) {
        try {
            const jobs = snapshot(mysql, batchSize);
            if (jobs.length) {
                const { accepted, conflicts, failed } = await writeBatch(url, jobs, target);
                const metrics = { attempted: jobs.length, accepted: accepted.length, conflicts, failed };
                if (pause) {
                    pause = false;
                    // The integration test can stop this process after Elasticsearch accepted a batch.
                    await new Promise(resolve => {
                        process.once('message', resolve);
                        process.send({ stage: 'beforeAck', ...metrics });
                    });
                }
                const acknowledged = acknowledge(mysql, accepted);
                process.send({ stage: 'ack', ...metrics, acknowledged });
            }
        } catch (error) {
            process.send({ stage: 'retry', reason: error.message.split('\n')[0] });
        }
        await delay(pollMs);
    }
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });

module.exports = { index, writeBatch, postRevisionSelect, searchDocument, trialMysqlHost, mysqlClientOptions, pinTrialWorker };
