const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { stats } = require('./run-nori-mixed.cjs');

const operations = ['search', 'list', 'detail', 'create', 'edit', 'delete'];
const reads = new Set(operations.slice(0, 3));
const scopes = ['here', 'near', 'all'];

function seedOperationalPosts(plan, posts, regions) {
    const regionKeys = Object.keys(regions);
    for (let i = 0; i < plan.additionalPosts; i++) {
        const id = 30000 + i;
        assert(!posts.has(id));
        const topic = plan.additionalTopics[i % plan.additionalTopics.length];
        posts.set(id, { id, region: regionKeys[i % regionKeys.length], category: plan.categories[Math.floor(i / 3) % plan.categories.length],
            day: 1 + i % 28, title: `${topic} 합성 기록 ${i}`,
            body: `${topic} 관련 주민 정보 및 관리 기록입니다. `.repeat(1 + i % 8).trim() });
    }
}

function operationalLoad({ plan, report, app, posts, cases, scopeRegions, regions, member, neighbor, common, rare, empty }) {
    const inactive = new Map();
    const changed = new Map();
    const writes = { create: 0, edit: 0, delete: 0 };
    const phases = {};
    const measurements = report.operationalLoad = { plan, stages: [], phases, writes, checks: {
        listItems: 0, searchItems: 0, positiveDetails: 0, negativeDetails: 0, editedDetails: 0,
        editedListOrSearchItems: 0, selectedRegionSearches: 0, searchMix: {}, listSorts: {},
    }, passed: false };
    const reserve = plan.stages.reduce((sum, s) => sum + s.seconds * s.edit, 0);
    assert(plan.stages.every(s => s.create === s.edit && s.edit === s.delete));
    const targets = [...posts.values()].filter(p => p.id >= 10000 && p.id < 20000 && p.region === 'home').slice(-2 * reserve);
    assert.equal(targets.length, 2 * reserve);
    const mutableIds = new Set(targets.map(p => p.id));
    const stable = [...posts.values()].filter(p => p.id >= 10000 && !mutableIds.has(p.id));
    let writeOffset = 0;
    const stages = plan.stages.map(s => {
        const stage = { ...s, writeOffset, rows: [], maxInFlight: 0 };
        writeOffset += s.seconds * s.edit;
        return stage;
    });
    let phase = 'before-loss';
    let peakTask;
    const count = (obj, key) => { obj[key] = (obj[key] ?? 0) + 1; };
    const violation = (kind, postId, context) => report.violations.push({ kind, postId, ...context });
    const payload = (title, slot) => ({ category: 'FREE', title, body: `합성 운영 부하 기록 ${slot}` });

    function verifyPage(data, test, operation, started) {
        const ids = data.items.map(post => Number(post.id));
        assert(ids.length <= 20 && new Set(ids).size === ids.length && (!data.hasNext || ids.length === 20));
        measurements.checks[`${operation}Items`] += ids.length;
        const allowed = test.regionId ? [test.regionId] : scopeRegions[test.scope].map(name => regions[name]);
        for (const post of data.items) {
            const id = Number(post.id);
            if (!allowed.includes(Number(post.region.id)) || (test.category && post.category !== test.category)) {
                violation('region-or-category', id, { operation, scope: test.scope, regionId: test.regionId, category: test.category });
            }
            if (inactive.get(id) <= started) violation('inactive-page-item', id, { operation });
            const edit = changed.get(id);
            if (edit?.at <= started) {
                measurements.checks.editedListOrSearchItems++;
                if (post.title !== edit.title || post.preview !== edit.body) violation('stale-page-item', id, { operation });
            }
        }
    }

    async function send(stage, op, sequence, started) {
        const counts = phases[phase] ??= {};
        const slot = stage.writeOffset + sequence;
        let fallback = null;
        if (op === 'search') {
            const bucket = sequence % 10;
            const group = Math.floor(sequence / 10);
            const scope = scopes[group % scopes.length];
            let test;
            if (bucket < 3) {
                test = { ...cases[(group * 3 + bucket) % cases.length] };
                count(measurements.checks.searchMix, 'fixed');
            } else {
                const pool = bucket < 8 ? common : bucket === 8 ? plan.additionalTopics : [...rare, ...empty];
                const name = bucket < 8 ? 'common' : bucket === 8 ? 'extra' : 'rareOrEmpty';
                test = { query: pool[(group + bucket) % pool.length], scope, category: bucket === 8 ? plan.categories[group % plan.categories.length] : 'FREE' };
                if ((group * 7 + bucket - 3) % 10 === 0) {
                    test.scope = 'here'; test.regionId = regions.other; measurements.checks.selectedRegionSearches++;
                }
                count(measurements.checks.searchMix, name);
            }
            const params = new URLSearchParams({ q: test.query, scope: test.scope, category: test.category, page: sequence % 5 === 4 ? 1 : 0 });
            if (test.regionId) params.set('regionId', test.regionId);
            const result = await app(`/api/posts?${params}`, { token: member, mode: 'nori-refined', metadata: true });
            verifyPage(result.data, test, op, started);
            fallback = result.fallback;
        } else if (op === 'list') {
            const scope = scopes[sequence % scopes.length];
            const category = sequence % 4 === 0 ? null : plan.categories[Math.floor(sequence / 4) % plan.categories.length];
            const sort = sequence % 5 < 3 ? 'latest' : sequence % 5 === 3 ? 'views' : 'popular';
            const params = new URLSearchParams({ scope, sort, page: sequence % 5 === 2 ? 1 : 0 });
            if (category) params.set('category', category);
            const test = { scope, category };
            if (sequence % 10 === 7) { test.scope = 'here'; test.regionId = regions.other; params.set('scope', 'here'); params.set('regionId', regions.other); }
            const result = await app(`/api/posts?${params}`, { token: member, metadata: true });
            verifyPage(result.data, test, op, started);
            count(measurements.checks.listSorts, sort);
            if (result.fallback) violation('unexpected-list-fallback', null, { fallback: result.fallback });
        } else if (op === 'detail') {
            const token = sequence % 3 === 0 ? neighbor : member;
            const deletions = [...inactive.keys()];
            if (sequence % 10 === 0 && deletions.length) {
                const id = deletions[sequence % deletions.length];
                try { await app(`/api/posts/${id}`, { token, status: 404 }); }
                catch (e) { if (e.message.includes('HTTP 200')) violation('inactive-detail-visible', id, {}); throw e; }
                measurements.checks.negativeDetails++;
            } else {
                const edits = [...changed.entries()];
                const entry = sequence % 5 === 0 && edits.length ? edits[sequence % edits.length] : null;
                const expected = entry ? { id: entry[0], ...entry[1] } : stable[sequence * 37 % stable.length];
                const post = await app(`/api/posts/${expected.id}`, { token });
                if (Number(post.id) !== expected.id || post.title !== expected.title || post.body !== expected.body ||
                    (expected.region && Number(post.region.id) !== regions[expected.region]) || (expected.category && post.category !== expected.category)) {
                    violation('detail-mismatch', expected.id, {});
                }
                measurements.checks.positiveDetails++;
                if (entry) measurements.checks.editedDetails++;
            }
        } else {
            if (op === 'create') {
                const body = payload(`합성 기록 등록 ${slot}`, slot);
                await app('/api/posts', { method: 'POST', token: member, status: 201, body });
            } else if (op === 'edit') {
                const id = targets[slot].id;
                const body = payload(`합성 기록 갱신 ${slot}`, slot);
                await app(`/api/posts/${id}`, { method: 'PATCH', token: member, body });
                changed.set(id, { at: performance.now(), ...body, region: 'home' });
            } else {
                const id = targets[reserve + slot].id;
                await app(`/api/posts/${id}`, { method: 'DELETE', token: member, status: 204 });
                inactive.set(id, performance.now());
            }
            writes[op]++;
        }
        count(counts, op);
        if (fallback) count(counts, 'fallback');
        return fallback;
    }

    async function drive(stage) {
        console.log(`Operational stage ${stage.name}: ${stage.seconds}s, ${JSON.stringify(Object.fromEntries(operations.map(op => [op, stage[op]])))}`);
        const jobs = operations.flatMap((op, i) => Array.from({ length: stage.seconds * stage[op] }, (_, sequence) =>
            ({ op, sequence, due: (sequence + (i + 1) / 7) * 1000 / stage[op] }))).sort((a, b) => a.due - b.due);
        console.log(`Operational stage timestamp ${stage.name} ${new Date().toISOString()}`);
        const start = performance.now() + 50;
        const requests = new Set();
        for (const { op, sequence, due } of jobs) {
            while (performance.now() < start + due) await delay(Math.max(1, start + due - performance.now()));
            const dispatched = performance.now();
            const row = { op, delayMs: dispatched - start - due };
            stage.rows.push(row);
            if (requests.size >= plan.clientMaxInFlight) { row.dropped = true; continue; }
            const task = send(stage, op, sequence, dispatched).then(fallback => {
                row.ms = performance.now() - dispatched; row.elapsed = row.ms + row.delayMs; row.fallback = fallback;
            }).catch(error => { row.error = error.message.match(/HTTP \d{3}/)?.[0] ?? error.name ?? 'Request failed'; })
                .finally(() => requests.delete(task));
            requests.add(task);
            stage.maxInFlight = Math.max(stage.maxInFlight, requests.size);
        }
        await delay(Math.max(0, start + stage.seconds * 1000 - performance.now()));
        await Promise.all(requests);
        const results = Object.fromEntries(operations.map(op => {
            const rows = stage.rows.filter(r => r.op === op);
            const ok = rows.filter(r => r.ms !== undefined);
            const errors = {}, fallback = {};
            for (const row of rows) { if (row.error) count(errors, row.error); if (row.fallback) count(fallback, row.fallback); }
            return [op, { scheduled: rows.length, successful: ok.length, dropped: rows.filter(r => r.dropped).length, errors, fallback,
                scheduledToResponseMs: stats(ok.map(r => r.elapsed)), responseMs: stats(ok.map(r => r.ms)), dispatchDelayMs: stats(rows.map(r => r.delayMs)) }];
        }));
        const passesPilot = operations.every(op => {
            const r = results[op];
            return r.scheduled === r.successful && r.dispatchDelayMs.p95 <= plan.thresholds.dispatchP95Ms &&
                r.scheduledToResponseMs.p95 <= (reads.has(op) ? plan.thresholds.searchP95Ms : plan.thresholds.writeP95Ms);
        });
        measurements.stages.push({ name: stage.name, seconds: stage.seconds, rates: Object.fromEntries(operations.map(op => [op, stage[op]])),
            maxInFlight: stage.maxInFlight, operations: results, passesPilot });
    }

    return { writes, inactive, phases, beforeLoss: async () => { for (const stage of stages.slice(0, -1)) await drive(stage); },
        startPeak: () => { peakTask = drive(stages.at(-1)); }, finishPeak: () => peakTask, mark: current => { phase = current; },
        evaluate() {
            const recovery = ['scanner-stopped', 'scanner-restarted'].every(name => {
                const row = phases[name];
                return row?.search > 0 && row.search === row.fallback && operations.every(op => row[op] > 0);
            });
            const c = measurements.checks;
            measurements.recoveryPhasesPassed = recovery;
            // A mixed search/list need not randomly return a just-edited post. The rebuild
            // runner explicitly asserts old title/body exclusion and new content inclusion
            // during fallback and after publication; those controls are the mandatory gate.
            // Keep opportunistic edited page-item checks, but don't require a random hit.
            const visibility = report.rebuild?.visibility;
            c.targetedRebuildVisibilityProbes = visibility ? { fallback: visibility.fallbackCases,
                restored: visibility.restoredCases, violations: visibility.privacyOrStaleViolations } : null;
            measurements.passed = recovery && measurements.stages.every(s => s.passesPilot) && !report.violations.length &&
                c.negativeDetails > 0 && c.editedDetails > 0 && c.selectedRegionSearches > 0 &&
                visibility?.fallbackCases > 0 && visibility?.restoredCases > 0 && visibility?.privacyOrStaleViolations === 0;
            return measurements.passed;
        } };
}

module.exports = { seedOperationalPosts, operationalLoad };
