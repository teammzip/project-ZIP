const assert = require('node:assert/strict');
const { drive, stageSummary } = require('./run-nori-outage-capacity.cjs');

function rebuildLoad({ plan, report, app, posts, cases, scopeRegions, regions, member, common }) {
    const inactive = new Map();
    const writes = { create: 0, edit: 0, delete: 0 };
    const reserve = plan.stageSeconds * plan.levels.reduce((sum, level) => sum + level.perWriteOperationPerSecond, 0);
    const targets = [...posts.values()].filter(post => post.id >= 10000 && post.region === 'home').slice(-2 * reserve);
    assert.equal(targets.length, 2 * reserve);
    let writeOffset = 0;
    const stages = plan.levels.map(level => {
        const stage = { ...level, name: `search-${level.searchPerSecond}`, seconds: plan.stageSeconds, writeOffset,
            maxInFlight: 0, rows: [], samples: [] };
        writeOffset += stage.seconds * stage.perWriteOperationPerSecond;
        return stage;
    });
    const phases = {};
    const measurements = report.fixedLoad = { stages: [], phases, writes, passed: false };
    let phase = 'before-loss';
    let peakTask;

    const body = '합성 부하 데이터 확인';
    const postData = title => ({ category: 'FREE', title, body });

    async function send(stage, operation, sequence, started) {
        const counts = (phases[phase] ??= {});
        const slot = stage.writeOffset + sequence;
        let fallback = null;
        if (operation === 'search') {
            const test = sequence % 2 === 0 ? cases[Math.floor(sequence / 2) % cases.length] : {
                query: common[Math.floor(sequence / 2) % common.length], scope: ['here', 'near', 'all'][sequence % 3], category: 'FREE',
            };
            const params = new URLSearchParams({ q: test.query, scope: test.scope, category: test.category,
                page: sequence % 8 === 7 ? 1 : 0 });
            const result = await app(`/api/posts?${params}`, { token: member, mode: 'nori-refined', metadata: true });
            const allowed = scopeRegions[test.scope].map(region => regions[region]);
            const ids = result.data.items.map(post => Number(post.id));
            assert(ids.length <= 20 && new Set(ids).size === ids.length && (!result.data.hasNext || ids.length === 20));
            for (const post of result.data.items) {
                if (!allowed.includes(Number(post.region.id)) || post.category !== test.category || inactive.get(Number(post.id)) <= started) {
                    report.violations.push({ postId: Number(post.id), scope: test.scope, category: test.category });
                }
            }
            fallback = result.fallback;
        } else {
            if (operation === 'create') {
                await app('/api/posts', { method: 'POST', token: member, status: 201, body: postData(`합성 적재 기록 ${slot}`) });
            } else if (operation === 'edit') {
                await app(`/api/posts/${targets[slot].id}`, { method: 'PATCH', token: member, body: postData(`합성 갱신 기록 ${slot}`) });
            } else {
                const id = targets[reserve + slot].id;
                await app(`/api/posts/${id}`, { method: 'DELETE', token: member, status: 204 });
                inactive.set(id, performance.now());
            }
            writes[operation]++;
        }
        counts[operation] = (counts[operation] ?? 0) + 1;
        if (fallback) counts.fallback = (counts.fallback ?? 0) + 1;
        return fallback;
    }

    async function runStages(selected) {
        await drive({ stages: selected, plan, send, transition() {}, observe() {} });
        measurements.stages.push(...selected.map(stage => stageSummary(stage, plan.thresholds)));
    }

    return {
        writes,
        inactive,
        phases,
        beforeLoss: () => runStages(stages.slice(0, -1)),
        startPeak: () => { peakTask = runStages(stages.slice(-1)); },
        finishPeak: () => peakTask,
        mark: current => { phase = current; },
        evaluate() {
            const duringRecovery = ['scanner-stopped', 'scanner-restarted'].every(name => {
                const counts = phases[name];
                return counts?.search > 0 && ['create', 'edit', 'delete'].every(operation => counts[operation] > 0)
                    && counts.search === counts.fallback;
            });
            measurements.passed = duringRecovery && measurements.stages.every(stage => stage.passesPilot) && !report.violations.length;
            return measurements.passed;
        },
    };
}

module.exports = { rebuildLoad };
