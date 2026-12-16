const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function backendClasspath(root, work, jar, javaHome) {
    const javaTool = name => path.join(javaHome, 'bin', name + (process.platform === 'win32' ? '.exe' : ''));
    execFileSync(javaTool('jar'), ['xf', jar, 'BOOT-INF'], { cwd: work, windowsHide: true });
    const classpath = [path.join(work, 'BOOT-INF/classes'), path.join(work, 'BOOT-INF/lib/*')].join(path.delimiter);
    const repository = fs.readFileSync(path.join(root, 'backend/src/main/java/com/zip/backend/community/CommunityRepository.java'), 'utf8');
    const entry = /    List<PostRow> searchPosts\(long viewerId, List<Long> regions, String category, String keyword, PostSort sort, int limit, int offset(, YearMonth month)?\) \{/;
    const searchEntry = repository.match(entry);
    assert(searchEntry, 'Repository search entry changed');
    const withoutMonth = searchEntry[1] ? 'month == null && ' : '';
    const adapter = ['engine-comparison-repository.java.txt', 'nori-refinement-repository.java.txt']
        .map(file => fs.readFileSync(path.join(__dirname, file), 'utf8')).join('\n');
    const source = path.join(work, 'CommunityRepository.java');
    const matchEntry = '        String column = body ? SEARCH_BODY : "p.title";';
    assert(repository.includes(matchEntry), 'Repository LIKE match entry changed');
    const normalizedRepository = repository.replaceAll('\r\n', '\n');
    const postsEntry = '        PostSort sort, int limit, int offset, YearMonth month) {';
    assert(normalizedRepository.split(postsEntry).length === 2, 'Repository page query entry changed');
    const existsEntry = '        appendPostFilters(sql, args, regions, category, searchTerms(keyword));';
    assert(normalizedRepository.includes(existsEntry), 'Repository suggestion query entry changed');
    const withProjection = normalizedRepository.replace(existsEntry, `        var terms = searchTerms(keyword);
        sql.append(comparisonGramJoin(comparisonCandidateGram(terms), args));
        appendPostFilters(sql, args, regions, category, terms);`).replace(postsEntry, `${postsEntry}
        if (month == null && terms.isEmpty() && comparisonListTuning()) {
            return comparisonListPage(viewerId, regions, category, sort, limit, offset);
        }
        if (month == null && sort == PostSort.RELEVANCE && !terms.isEmpty() && comparisonProjection()) {
            return comparisonLikePage(viewerId, regions, category, terms, phrase, compactSingleQuery, limit, offset);
        }`).replace(matchEntry, `        if (comparisonProjection()) {
            String column = body ? (ignoreSpaces ? "p.trial_body_compact" : "p.trial_body_plain")
                : (ignoreSpaces ? "p.trial_title_compact" : "p.title");
            sql.append(column).append(" LIKE ? ESCAPE '!'");
            args.add(pattern);
            return;
        }
${matchEntry}`);
    fs.writeFileSync(source, withProjection.replace(entry, `${adapter}\n${searchEntry[0]}
        if (${withoutMonth}sort == PostSort.RELEVANCE && keyword != null) {
            String mode = comparisonMode();
            if ("ngram".equals(mode) || "nori".equals(mode) || "nori-refined".equals(mode)) {
                try {
                    return comparisonPosts(mode, viewerId, regions, category, keyword, limit, offset);
                } catch (ComparisonUnavailable failure) {
                    if (COMPARISON_BUDGET_MS <= 0 || !"nori-refined".equals(mode)) throw failure;
                    markComparisonFallback(failure);
                }
            }
        }`));
    const override = path.join(work, 'classes');
    fs.mkdirSync(override);
    execFileSync(javaTool('javac'), ['-encoding', 'UTF-8', '-cp', classpath, '-d', override, source], { windowsHide: true, stdio: 'inherit' });
    return `${override}${path.delimiter}${classpath}`;
}

if (require.main === module) {
    const [root, work, jar] = process.argv.slice(2);
    console.log(backendClasspath(root, work, jar, process.env.JAVA_HOME));
}

module.exports = { backendClasspath };
