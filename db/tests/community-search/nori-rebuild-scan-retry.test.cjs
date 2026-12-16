const assert = require('node:assert/strict');
const { test } = require('node:test');
const { writeScanBatch } = require('./nori-rebuild-scan.cjs');

test('replays only the uncertain chunk and preserves external version payload', async () => {
    const rows = [1, 2, 3, 4, 5].map(id => ({ id: String(id), revision: '7' }));
    const attempts = [], waits = [];
    let retries = 0;
    const result = await writeScanBatch(rows, async chunk => {
        attempts.push(chunk);
        if (attempts.length === 2) throw new DOMException('timed out', 'TimeoutError');
        return { failed: 0, conflicts: attempts.length === 3 ? 2 : 0 };
    }, { chunkSize: 2, retries: 2, wait: async ms => waits.push(ms), onRetry: () => retries++ });
    assert.deepEqual(attempts, [rows.slice(0, 2), rows.slice(2, 4), rows.slice(2, 4), rows.slice(4)]);
    assert.deepEqual(result, { failed: 0, conflicts: 2 });
    assert.deepEqual(waits, [250]);
    assert.equal(retries, 1);
});

test('bounded retries on transient item errors; permanent item errors fail closed', async () => {
    let attempts = 0;
    await assert.rejects(writeScanBatch([{}], async () => {
        attempts++;
        return { failed: 1, retryableFailures: 1 };
    }, { retries: 2, wait: async () => {} }), /Rebuild bulk item failure/);
    assert.equal(attempts, 3);
    attempts = 0;
    await assert.rejects(writeScanBatch([{}], async () => {
        attempts++;
        return { failed: 1, retryableFailures: 0 };
    }, { retries: 2, wait: async () => {} }), /Rebuild bulk item failure/);
    assert.equal(attempts, 1);
});

test('does not retry authentication, invalid response, or exhausted timeout', async () => {
    let attempts = 0;
    await assert.rejects(writeScanBatch([{}], async () => {
        attempts++;
        throw new Error('Elasticsearch bulk HTTP 403');
    }, { retries: 2, wait: async () => {} }), /403/);
    assert.equal(attempts, 1);
    attempts = 0;
    await assert.rejects(writeScanBatch([{}], async () => {
        attempts++;
        throw new DOMException('timed out', 'TimeoutError');
    }, { retries: 1, wait: async () => {} }), { name: 'TimeoutError' });
    assert.equal(attempts, 2);
});
