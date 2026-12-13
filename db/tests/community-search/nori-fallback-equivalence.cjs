const assert = require('node:assert/strict');

// Independent check of the SQL projection and existing LIKE contract after the timed workload.
// The live DB remains authoritative: no result-page cache or alternate visibility rules.
const marker = String.raw`(?m)^[ \t]*\[(사진 [0-9]+|/?(가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용)( · (가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용))*)\][ \t]*\r?$`;
const markerSql = `CONVERT(X'${Buffer.from(marker).toString('hex')}' USING utf8mb4)`;

async function verifyFallback({ app, mysql, member, cases, common, rebuildPlan, restartPlan, comparisonLoad, report }) {
    const result = report.fallbackEquivalence = { passed: false, comparedPages: 0, mismatchedPages: 0, projectionRows: null, projectionMismatches: null };
    const [rows, mismatches] = mysql(`SELECT COUNT(*), SUM(NOT (CAST(trial_body_plain AS BINARY) <=> CAST(REGEXP_REPLACE(body, ${markerSql}, '') AS BINARY))
        OR NOT (CAST(trial_body_compact AS BINARY) <=> CAST(REPLACE(REGEXP_REPLACE(body, ${markerSql}, ''), ' ', '') AS BINARY))
        OR NOT (CAST(trial_title_compact AS BINARY) <=> CAST(REPLACE(title, ' ', '') AS BINARY))) FROM zip.posts;`).split('\t').map(Number);
    result.projectionRows = rows;
    result.projectionMismatches = mismatches;
    assert(rows > 0 && mismatches === 0, 'MySQL fallback projection differs from original text');

    const probes = cases.flatMap(({ query, scope, category }) => [0, 1].map(page => ({ query, scope, category, page })));
    const crossScopeQueries = [...new Set([...common, ...comparisonLoad.rare, ...comparisonLoad.empty,
        ...Object.values(rebuildPlan.queries), restartPlan.createdTitle, restartPlan.editedTitle,
        '사진', '굵게', 'F_9%', 'F!9', '분리수거', '분리 수거', '현관 열쇠 복사 가격', '헉'])];
    for (const query of crossScopeQueries) for (const scope of ['here', 'near', 'all']) for (const page of [0, 1]) {
        probes.push({ query, scope, category: 'FREE', page });
    }
    for (const { query, scope, category, page } of probes) {
        const route = '/api/posts?' + new URLSearchParams({ q: query, scope, category, page });
        const legacy = await app(route, { token: member, mode: 'like-legacy' });
        const optimized = await app(route, { token: member, mode: 'like' });
        try { assert.deepEqual(optimized, legacy); }
        catch (error) {
            result.mismatchedPages++;
            result.firstMismatch = { query, scope, category, page };
            throw error;
        }
        result.comparedPages++;
    }
    result.passed = true;
    return result;
}

module.exports = { verifyFallback };
