const assert = require('node:assert/strict');

// Independent check of the SQL projection and existing LIKE contract after the timed workload.
// The live DB remains authoritative: no result-page cache or alternate visibility rules.
const marker = String.raw`(?m)^[ \t]*\[(사진 [0-9]+|/?(가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용)( · (가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용))*)\][ \t]*\r?$`;
const markerSql = `CONVERT(X'${Buffer.from(marker).toString('hex')}' USING utf8mb4)`;

function summarizeMysqlDigests(mysql) {
    const rows = mysql(`SELECT CASE
        WHEN DIGEST_TEXT LIKE '%JOIN \`search_index_outbox\`%' THEN 'nori-hydration'
        WHEN DIGEST_TEXT LIKE '%\`trial_search_gram\`%' AND DIGEST_TEXT LIKE 'SELECT%' THEN 'gram-prefilter-like'
        WHEN DIGEST_TEXT LIKE '%REGEXP_REPLACE%' THEN 'legacy-like'
        WHEN DIGEST_TEXT LIKE '%\`trial_body_%' THEN 'projected-like'
        WHEN DIGEST_TEXT LIKE '%\`search_index_outbox\` \`o\`%' AND DIGEST_TEXT LIKE '%\`pending\` = TRUE%' AND DIGEST_TEXT LIKE '%JSON_OBJECT%' THEN 'pending-worker'
        WHEN DIGEST_TEXT LIKE '%\`search_index_outbox\` \`o\`%' AND DIGEST_TEXT LIKE '%JSON_OBJECT%' THEN 'rebuild-scan'
        ELSE 'other' END AS kind, SUM(COUNT_STAR), ROUND(SUM(SUM_TIMER_WAIT)/1e12,2), SUM(SUM_ROWS_EXAMINED)
        FROM performance_schema.events_statements_summary_by_digest WHERE SCHEMA_NAME='zip' AND DIGEST_TEXT IS NOT NULL
        GROUP BY kind ORDER BY kind;`);
    return Object.fromEntries(rows.split(/\r?\n/).map(line => {
        const [kind, statements, cumulativeSeconds, examinedRows] = line.split('\t');
        return [kind, { statements: Number(statements), cumulativeSeconds: Number(cumulativeSeconds), examinedRows: Number(examinedRows) }];
    }));
}

function topMysqlDigests(mysql) {
    const rows = mysql(`SELECT JSON_OBJECT('query', DIGEST_TEXT, 'statements', COUNT_STAR,
        'cumulativeSeconds', ROUND(SUM_TIMER_WAIT/1e12,3), 'examinedRows', SUM_ROWS_EXAMINED,
        'sortRows', SUM_SORT_ROWS, 'sortScan', SUM_SORT_SCAN, 'diskTempTables', SUM_CREATED_TMP_DISK_TABLES)
        FROM performance_schema.events_statements_summary_by_digest
        WHERE SCHEMA_NAME='zip' AND DIGEST_TEXT IS NOT NULL ORDER BY SUM_TIMER_WAIT DESC LIMIT 30;`);
    return rows ? rows.split(/\r?\n/).map(line => JSON.parse(line)) : [];
}

async function verifyListPages({ app, member, neighbor, regions, report }) {
    const result = report.listEquivalence = { passed: false, comparedPages: 0, mismatchedPages: 0 };
    const ranges = [{ scope: 'all' }, { scope: 'here' }, { scope: 'near' },
        { scope: 'here', regionId: regions.other }, { scope: 'near', regionId: regions.other }];
    for (const token of [member, neighbor]) for (const range of ranges) for (const sort of ['latest','views','popular']) {
        for (const category of [null,'FREE','TIP','QUESTION','TOWN']) for (const page of [0,1,3]) {
            const params = new URLSearchParams({ ...range, sort, page });
            if (category) params.set('category', category);
            const route = `/api/posts?${params}`;
            const legacy = await app(route, { token, mode: 'like-legacy' });
            const optimized = await app(route, { token, mode: 'like' });
            try { assert.deepEqual(optimized, legacy); }
            catch (error) { result.mismatchedPages++; result.firstMismatch = { ...range, sort, category, page }; throw error; }
            result.comparedPages++;
        }
    }
    result.passed = true;
}

function expectedGrams(title, body, tokenTuning) {
    const grams = new Set();
    for (const text of [title, body, title.replaceAll(' ', ''), body.replaceAll(' ', '')]) {
        if (tokenTuning) for (const ch of text) {
            if (ch !== '|' && /^[가-힣!-~]$/u.test(ch)) grams.add(ch.toLowerCase());
        }
        for (let i = 1; i < text.length; i++) {
            const gram = text.slice(i - 1, i + 1);
            if (/^[가-힣]{2}$/u.test(gram)) grams.add(gram);
        }
    }
    return [...grams].sort();
}

function verifyGramInventory(mysql, result, tokenTuning) {
    const inventory = result.gramInventory = { rows: 0, safeRows: 0, bypassRows: 0, indexedGrams: 0, mismatches: 0 };
    let after = '0';
    while (true) {
        const raw = mysql(`SELECT JSON_OBJECT('id',CAST(p.id AS CHAR),'title',p.title,'body',p.trial_body_plain,'status',p.status,
            'safe',p.trial_gram_safe,'grams',(SELECT JSON_ARRAYAGG(g.gram) FROM zip.trial_search_gram g WHERE g.post_id=p.id))
            FROM zip.posts p WHERE p.id > ${after} ORDER BY p.id LIMIT 128;`);
        if (!raw) break;
        for (const line of raw.split(/\r?\n/)) {
            const row = JSON.parse(line);
            const safe = !/[^가-힣 -~\r\n\t]/u.test(row.title + row.body) && [...row.body].length <= 2000;
            const expected = safe && row.status === 'VISIBLE' ? expectedGrams(row.title, row.body, tokenTuning) : [];
            const actual = (row.grams ?? []).sort();
            try {
                assert.equal(Boolean(row.safe), safe);
                assert.deepEqual(actual, expected);
            } catch (error) { inventory.mismatches++; throw error; }
            inventory.rows++;
            inventory.safeRows += Number(safe);
            inventory.bypassRows += Number(!safe);
            inventory.indexedGrams += actual.length;
            after = row.id;
        }
    }
    assert.equal(inventory.rows, result.projectionRows);
    assert.equal(inventory.indexedGrams, Number(mysql('SELECT COUNT(*) FROM zip.trial_search_gram;')));
    assert.equal(inventory.mismatches, 0);
}

function verifyGramEdges(mysql, result, tokenTuning) {
    const sqlText = text => `CONVERT(X'${Buffer.from(text).toString('hex')}' USING utf8mb4)`;
    const markerBody = '[빨강 · 인용]\n가 나 다\n[/빨강 · 인용]';
    const edge = mysql(`USE zip; START TRANSACTION;
        INSERT INTO posts(user_id,region_id,category,title,body) VALUES(100002,100002,'FREE',${sqlText('가 나')},${sqlText(markerBody)});
        SET @safe_id=LAST_INSERT_ID();
        SELECT trial_gram_safe, (SELECT COUNT(*) FROM trial_search_gram WHERE post_id=@safe_id AND gram=${sqlText('가나')}),
            (SELECT COUNT(*) FROM trial_search_gram WHERE post_id=@safe_id AND gram=${sqlText('빨강')}) FROM posts WHERE id=@safe_id;
        UPDATE posts SET title=${sqlText('다 라')}, body=${sqlText('다 라')} WHERE id=@safe_id;
        SELECT SUM(gram=${sqlText('가나')}),SUM(gram=${sqlText('다라')}) FROM trial_search_gram WHERE post_id=@safe_id;
        UPDATE posts SET status='HIDDEN' WHERE id=@safe_id;
        SELECT COUNT(*) FROM trial_search_gram WHERE post_id=@safe_id;
        INSERT INTO posts(user_id,region_id,category,title,body) VALUES(100002,100002,'FREE',${sqlText('가나')},${sqlText('가나 é')});
        SET @unsafe_id=LAST_INSERT_ID();
        SELECT trial_gram_safe,(SELECT COUNT(*) FROM trial_search_gram WHERE post_id=@unsafe_id) FROM posts WHERE id=@unsafe_id;
        SELECT COUNT(*) FROM posts p JOIN (SELECT post_id AS id FROM trial_search_gram WHERE gram=${sqlText('가나')}
            UNION ALL SELECT id FROM posts WHERE trial_gram_safe=FALSE) g ON g.id=p.id WHERE p.id=@unsafe_id;
        ROLLBACK;`).split(/\r?\n/);
    assert.deepEqual(edge, ['1\t1\t0','0\t1','0','0\t0','1']);
    result.gramEdgeCases = { markerAndSpacing: true, editRemovesOldGram: true, hiddenRemovesGrams: true, unusualUnicodeBypasses: true, rolledBack: true };
    if (tokenTuning) {
        const literal = mysql(`USE zip; START TRANSACTION;
            INSERT INTO posts(user_id,region_id,category,title,body) VALUES(100002,100002,'FREE',${sqlText('Q_4% C++ 가 나')},${sqlText('가 나')});
            SET @id=LAST_INSERT_ID();
            SELECT SUM(gram=${sqlText('q')}),SUM(gram=${sqlText('_')}),SUM(gram=${sqlText('%')}),SUM(gram=${sqlText('+')}),SUM(gram=${sqlText('가')}),SUM(gram=${sqlText('|')}) FROM trial_search_gram WHERE post_id=@id;
            UPDATE posts SET title=${sqlText('Z-2 다')},body=${sqlText('다')} WHERE id=@id;
            SELECT SUM(gram=${sqlText('q')}),SUM(gram=${sqlText('z')}),SUM(gram=${sqlText('가')}),SUM(gram=${sqlText('다')}) FROM trial_search_gram WHERE post_id=@id;
            UPDATE posts SET status='HIDDEN' WHERE id=@id;
            SELECT COUNT(*) FROM trial_search_gram WHERE post_id=@id;
            ROLLBACK;`).split(/\r?\n/);
        assert.deepEqual(literal, ['1\t1\t1\t1\t1\t0','0\t1\t0\t1','0']);
        result.gramEdgeCases.singleLiteralAndEscapes = true;
    }
}

async function verifyFallback({ app, mysql, member, cases, common, rebuildPlan, restartPlan, comparisonLoad, report }) {
    const result = report.fallbackEquivalence = { passed: false, comparedPages: 0, mismatchedPages: 0, projectionRows: null, projectionMismatches: null };
    const [rows, mismatches] = mysql(`SELECT COUNT(*), SUM(NOT (CAST(trial_body_plain AS BINARY) <=> CAST(REGEXP_REPLACE(body, ${markerSql}, '') AS BINARY))
        OR NOT (CAST(trial_body_compact AS BINARY) <=> CAST(REPLACE(REGEXP_REPLACE(body, ${markerSql}, ''), ' ', '') AS BINARY))
        OR NOT (CAST(trial_title_compact AS BINARY) <=> CAST(REPLACE(title, ' ', '') AS BINARY))) FROM zip.posts;`).split('\t').map(Number);
    result.projectionRows = rows;
    result.projectionMismatches = mismatches;
    assert(rows > 0 && mismatches === 0, 'MySQL fallback projection differs from original text');
    const tokenTuning = report.cpuTuning?.tokenTuning === true;
    verifyGramInventory(mysql, result, tokenTuning);
    verifyGramEdges(mysql, result, tokenTuning);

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

module.exports = { verifyFallback, summarizeMysqlDigests, topMysqlDigests, verifyListPages };
