const assert = require('node:assert/strict');
const { execFile, fork } = require('node:child_process');
const { on, once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { promisify } = require('node:util');
const { postRevisionSelect, writeBatch, trialMysqlHost, mysqlClientOptions, pinTrialWorker } = require('./nori-index-worker.cjs');

async function readComplete(readSql, sql, onRetry) {
    const marker = 'zip_rebuild_read_complete';
    // A successful Windows CLI exit can still leave truncated stdout.
    for (let attempt = 0; attempt < 5; attempt++) {
        const lines = (await readSql(`${sql}\nSELECT '${marker}';`)).split(/\r?\n/);
        if (lines.at(-1) === marker) return lines.slice(0, -1);
        onRetry();
        await delay(100);
    }
    throw new Error('MySQL did not return a complete rebuild query result');
}

async function readRevisions(readRows, after, through, batchRows) {
    assert(/^\d+$/.test(after) && /^[1-9]\d*$/.test(through));
    assert(Number.isInteger(batchRows) && batchRows >= 1 && batchRows <= 256);
    const rows = await readRows(`${postRevisionSelect} WHERE o.post_id > ${after} AND o.post_id <= ${through}
        ORDER BY o.post_id LIMIT ${batchRows};`);
    return rows.map(line => JSON.parse(line));
}

async function scan({ fetchRows, writeRows, beforeWrite, afterWrite }) {
    const progress = { batches: 0, rows: 0, conflicts: 0, lastId: '0' };
    while (true) {
        const batch = await fetchRows(progress.lastId);
        if (!batch.length) return progress;
        await beforeWrite(batch);
        const result = await writeRows(batch);
        assert.equal(result.failed, 0);
        progress.batches++;
        progress.rows += batch.length;
        progress.conflicts += result.conflicts;
        progress.lastId = batch.at(-1).id;
        await afterWrite?.(progress);
    }
}

// An uncertain bulk response can have written some or all documents. Replaying
// the exact snapshot is safe because every action uses strict external revisions.
// Retain the logical batch and do not advance its cursor until every chunk succeeds.
function transientBulkError(error) {
    return ['TimeoutError', 'AbortError'].includes(error?.name) ||
        /^Elasticsearch bulk HTTP (429|502|503|504)$/.test(error?.message ?? '') ||
        (error instanceof TypeError && error.message === 'fetch failed');
}

async function writeScanBatch(rows, writeRows, { chunkSize = 256, retries = 0, wait = delay, onRetry = () => {} } = {}) {
    assert(Number.isInteger(chunkSize) && chunkSize >= 1 && chunkSize <= 256);
    assert(Number.isInteger(retries) && retries >= 0 && retries <= 3);
    let conflicts = 0;
    for (let start = 0; start < rows.length; start += chunkSize) {
        const chunk = rows.slice(start, start + chunkSize);
        for (let attempt = 0; ; attempt++) {
            let retry = false;
            try {
                const result = await writeRows(chunk);
                if (result.failed === 0) {
                    conflicts += result.conflicts;
                    break;
                }
                retry = result.failed === result.retryableFailures;
                if (!retry || attempt >= retries) throw new Error('Rebuild bulk item failure');
            } catch (error) {
                if (!transientBulkError(error) || attempt >= retries) throw error;
                retry = true;
            }
            assert(retry);
            onRetry();
            await wait(250 * 2 ** attempt);
        }
    }
    return { failed: 0, conflicts };
}

async function scanInProcess({ client, port, url, target, highWater, batchRows, stopAfter = 0, hookId = 0, env, beforeWrite, timeout }) {
    const child = fork(__filename, [client, String(port), url, target, highWater, String(batchRows), String(stopAfter), String(hookId)],
        { env, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
    const exited = once(child, 'exit');
    try {
        for await (const [event] of on(child, 'message', { close: ['disconnect'], signal: AbortSignal.timeout(timeout) })) {
            if (event.stage === 'captured') {
                await beforeWrite(event.batch);
                child.send('continue');
                continue;
            }
            if (event.stage === 'paused') {
                assert(child.kill('SIGKILL'), 'The partial scanner did not terminate');
                const [code, signal] = await exited;
                assert.equal(code, null);
                assert.equal(signal, 'SIGKILL');
                return event.progress;
            }
            assert.equal(event.stage, 'finished');
            assert.deepEqual(await exited, [0, null]);
            return event.progress;
        }
        throw new Error(`Rebuild scanner exited before reporting completion: ${await exited}`);
    } finally {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        await exited;
    }
}

async function main() {
    pinTrialWorker('Rebuild scanner');
    const [client, port, url, target, highWater, pageSize, stopAfter, hookId] = process.argv.slice(2);
    assert(process.send && /^\d+$/.test(port));
    const pauseMs = Number(process.env.ZIP_NORI_SCAN_PAUSE_MS ?? 0);
    assert(Number.isInteger(pauseMs) && pauseMs >= 0 && pauseMs <= 1000);
    const dbHost = trialMysqlHost(url);
    const execute = promisify(execFile);
    const readSql = async sql => (await execute(client, [...mysqlClientOptions(dbHost, port), `--execute=${sql}`],
    { encoding: 'utf8', windowsHide: true, timeout: 5000 })).stdout.trim();
    let retries = 0, bulkRetries = 0;
    const chunkSize = Number(process.env.ZIP_NORI_SCAN_BULK_CHUNK ?? 256);
    const maxBulkRetries = Number(process.env.ZIP_NORI_SCAN_BULK_RETRIES ?? 0);
    async function pause(event) {
        const continuation = once(process, 'message');
        process.send(event);
        const [message] = await continuation;
        assert.equal(message, 'continue');
    }
    const progress = await scan({
        fetchRows: after => readRevisions(sql => readComplete(readSql, sql, () => retries++), after, highWater, Number(pageSize)),
        writeRows: rows => writeScanBatch(rows, chunk => writeBatch(url, chunk, target), {
            chunkSize, retries: maxBulkRetries, onRetry: () => { bulkRetries++; },
        }),
        beforeWrite: async batch => {
            if (batch.some(row => row.id === hookId)) await pause({ stage: 'captured', batch });
        },
        afterWrite: async current => {
            if (current.batches === Number(stopAfter)) await pause({ stage: 'paused', progress: { ...current, retries, bulkRetries } });
            if (pauseMs) await delay(pauseMs);
        },
    });
    process.send({ stage: 'finished', progress: { ...progress, retries, bulkRetries } }, () => process.disconnect());
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; process.disconnect(); });

module.exports = { readComplete, readRevisions, scan, scanInProcess, writeScanBatch };
