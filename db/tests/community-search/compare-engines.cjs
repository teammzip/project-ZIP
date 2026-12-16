const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const os = require('node:os');
const { createHash, randomBytes } = require('node:crypto');
const { execFile, spawn, spawnSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { promisify } = require('node:util');
const { plainBody, indexDocument: projectIndexDocument } = require('./nori-index-document.cjs');
const { backendClasspath: prepareBackendClasspath } = require('./nori-backend-classpath.cjs');

const root = path.resolve(__dirname, '../../..');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const mixed = process.argv[2] === '--nori-mixed';
const durable = process.argv[2] === '--nori-durable';
const durableMixed = process.argv[2] === '--nori-durable-mixed';
const capacity = process.argv[2] === '--nori-outage-capacity';
const stagingTrial = process.argv[2] === '--nori-staging-trial';
const cpuTuning = stagingTrial && process.env.ZIP_NORI_CPU_TUNING === '1';
const operationalTrial = stagingTrial && process.env.ZIP_NORI_OPERATIONAL_TRIAL === '1';
const listTuning = stagingTrial && process.env.ZIP_NORI_LIST_TUNING === '1';
const tokenTuning = stagingTrial && process.env.ZIP_NORI_TOKEN_TUNING === '1';
const pacedTuning = stagingTrial && process.env.ZIP_NORI_PACED_TUNING === '1';
const listDiagnostics = listTuning || (stagingTrial && process.env.ZIP_NORI_LIST_DIAGNOSTICS === '1');
assert(!operationalTrial || cpuTuning, 'The operational trial requires the isolated CPU study configuration');
assert(!listTuning || cpuTuning, 'The list study requires isolated CPU tuning');
assert(!tokenTuning || listTuning, 'The token study requires isolated list tuning');
assert(!pacedTuning || tokenTuning, 'The paced study requires isolated token tuning');
const rebuildRestart = process.argv[2] === '--nori-rebuild-restart' || stagingTrial;
const rebuild = process.argv[2] === '--nori-rebuild' || rebuildRestart;
const versioned = durable || durableMixed || capacity || rebuild;
const refinement = mixed || versioned || process.argv[2] === '--nori-refinement';
assert(process.argv.length === 2 || (process.argv.length === 3 && refinement),
    'Expected --nori-refinement, --nori-mixed, --nori-durable, --nori-durable-mixed, --nori-outage-capacity, --nori-rebuild, --nori-rebuild-restart, --nori-staging-trial, or no arguments');
const readFixture = (file, hash) => {
    const contents = fs.readFileSync(path.join(__dirname, file), 'utf8').replaceAll('\r\n', '\n');
    assert.equal(sha256(contents), hash, `Use a new version to change fixed inputs: ${file}`);
    return JSON.parse(contents);
};
const comparisonSha256 = '9c850f20fc1eb11121d2db0e0616e8ec6b9a550b9fa065b0192fc3ee227501c5';
const comparison = readFixture('engine-comparison-v1.json', comparisonSha256);
const fixtureSha256 = refinement ? '5a1dceac12e0cf4bcffe1cc8da8e35970053e16aa0de6e7a8118c8b452839c38' : comparisonSha256;
const fixture = refinement ? readFixture('nori-refinement-holdout-v1.json', fixtureSha256) : comparison;
const rulesSha256 = 'ddfa674fcbee5494c840be9aa2446cd9b21cf9ab2c9198e7a33da60da9d55028';
if (refinement) readFixture(fixture.rules, rulesSha256);
const mixedSha256 = 'a10ab81ef7eb009231ef1731598e5bb490d966dfda960d46c67df3c2e00f22c2';
const mixedPlan = mixed || versioned ? readFixture('nori-mixed-workload-v1.json', mixedSha256) : null;
const durableMixedFile = 'nori-durable-mixed-workload-v1.json';
const durableMixedSha256 = 'd51fb414cb95f9e91d16e722d188a3bceab1dca3d13d82fc6b0df7a07829beb2';
const durableMixedPlan = durableMixed ? readFixture(durableMixedFile, durableMixedSha256) : null;
const capacitySha256 = 'b0f7163d57dd3627c74df5235ce1fb0f8a2d8a05164e2a66e17d2774dcc24c88';
const capacityPlan = capacity || stagingTrial ? readFixture('nori-outage-capacity-workload-v1.json', capacitySha256) : null;
const operationalSha256 = 'dbe066d5c53bcfe347ccf925e973c8033404a910c3e3e6074add7c298086fa26';
const operationalPlan = operationalTrial ? readFixture('nori-operational-workload-v1.json', operationalSha256) : null;
const rebuildSha256 = 'cf0c1f7730ced50029dfc73b9405b7ca4d9fef78250c97cb1b26fe8f4790bec0';
const rebuildPlan = rebuild ? readFixture('nori-rebuild-workload-v1.json', rebuildSha256) : null;
const restartSha256 = '56d684ff91a02e948aa8519986988a295b5db532c2269ae13fc0119c0949223b';
const restartPlan = rebuildRestart ? readFixture('nori-rebuild-restart-workload-v1.json', restartSha256) : null;
const mixedModule = mixedPlan ? require('./run-nori-mixed.cjs') : null;

const modes = refinement ? ['like', 'nori', 'nori-refined'] : ['like', 'ngram', 'nori'];
const esModes = modes.filter(mode => mode.startsWith('nori'));
const refinementPrivacy = ['현관 열쇠 복사 가격', 'F_9%', '헉'];
const fromFields = (fields, row) => Object.fromEntries(fields.map((field, index) => [field, row[index]]));
const posts = new Map(fixture.posts.map(row => [row[0], fromFields(fixture.postFields, row)]));
const cases = fixture.cases.map(row => fromFields(fixture.caseFields, row));
const regions = { home: 100002, neighbor: 100003, other: 100004 };
const scopeRegions = { here: ['home'], near: ['home', 'neighbor'], all: Object.keys(regions) };
const date = day => `2026-01-${String(day).padStart(2, '0')} 00:00:00`;
const sqlText = value => `CONVERT(X'${Buffer.from(value).toString('hex')}' USING utf8mb4)`;
const ids = page => page.items.map(item => Number(item.id));
const sorted = values => [...values].sort((a, b) => a - b);
const processes = [];
const cleanup = [];
const rootPassword = stagingTrial ? process.env.ZIP_NORI_ROOT_PASSWORD : randomBytes(24).toString('hex');
const appPassword = stagingTrial ? process.env.ZIP_NORI_APP_PASSWORD : randomBytes(24).toString('hex');
const loginPassword = `Aa1!${randomBytes(6).toString('hex')}`;
const redact = text => [rootPassword, appPassword, loginPassword].filter(Boolean).reduce((result, value) => result.replaceAll(value, '[redacted]'), text);
const mysqlHome = process.env.ZIP_SEARCH_MYSQL_HOME ?? 'C:/Program Files/MySQL/MySQL Server 9.6';
const javaHome = process.env.JAVA_HOME ?? '';
const jar = path.resolve(process.env.ZIP_SEARCH_JAR ?? path.join(root, 'backend/build/libs/backend-0.0.1-SNAPSHOT.jar'));
const esHome = path.resolve(process.env.ZIP_SEARCH_ES_HOME ?? path.join(root, 'db/private/zip-search-runtime/elasticsearch-9.5.7'));

function execute(command, args, options = {}) {
    const result = spawnSync(command, args, { windowsHide: true, encoding: 'utf8', timeout: 90000, ...options });
    assert.equal(result.status, 0, `${path.basename(command)}: ${redact((result.stderr || result.error?.message || '').trim())}`);
    return result.stdout.trim();
}

function launch(work, label, command, args, options = {}) {
    const fd = fs.openSync(path.join(work, `${label}.log`), 'w');
    const child = spawn(command, args, { cwd: work, stdio: ['ignore', fd, fd], windowsHide: true, ...options });
    fs.closeSync(fd);
    child.on('error', error => console.error(label, error.message));
    processes.push(child);
    return child;
}

async function ports(count) {
    const servers = Array.from({ length: count }, () => net.createServer());
    try {
        await Promise.all(servers.map(server => new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))));
        return servers.map(server => server.address().port);
    } finally {
        await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
    }
}

async function ready(label, child, check, attempts = 160) {
    let error;
    for (let attempt = 0; attempt < attempts && child.exitCode === null; attempt++) {
        try { return await check(); } catch (failure) { error = failure; }
        await delay(500);
    }
    throw new Error(`${label} failed to start: ${error?.message ?? child.exitCode}`);
}

function seedScope() {
    const { query, paginationQuery, paginationCount, paginationStaleCount, updated } = comparison.scopeCheck;
    const add = (id, region, category, day, title) => posts.set(id, { id, region, category, day, title, body: title });
    ['home', 'neighbor', 'other', 'home', 'home', 'home', 'home'].forEach((region, index) =>
        add(401 + index, region, 'FREE', index + 1, `${query} 준비 안내`));
    if (refinement) {
        for (const id of [updated.hidden, updated.deleted]) {
            const post = posts.get(id);
            post.title = '현관용 키 추가 제작 요금';
            post.body += ' F_9% 헉';
        }
    }
    for (let i = 0; i < paginationCount + paginationStaleCount; i++) {
        add(500 + i, 'home', 'FREE', i < paginationCount ? 3 : 10, `${paginationQuery} 이용 안내`);
    }
}

function seedLoad({ fillerPosts, commonPosts, common, rare }) {
    const rarePosts = 24;
    const randomTopics = ['발매트 먼지 정리', '책상 조명 각도', '난방 타이머 점검', '빗물받이 안전 점검', '공원 산책로 보행', '거실 러그 관리'];
    for (let i = 0; i < fillerPosts; i++) {
        const id = 10000 + i;
        const region = Object.keys(regions)[i % 3];
        const topic = i < commonPosts ? common[i % common.length] : i < commonPosts + rarePosts
            ? rare[i % rare.length] : randomTopics[i % randomTopics.length];
        const title = `${topic} 생활 기록 ${i}`;
        const body = `${topic} 일정과 확인 사항을 기록했습니다. `.repeat(2 + i % 5).trim();
        posts.set(id, { id, region, category: 'FREE', day: 5 + i % 4, title, body });
    }
}

function validateCases() {
    assert.equal(posts.size, fixture.posts.length, 'Duplicate fixture post');
    assert.equal(new Set(cases.map(row => row.query)).size, cases.length);
    for (const { query, scope, category, relevant, partial } of cases) {
        assert(query.length <= 40 && scope in scopeRegions);
        assert.equal(new Set([...relevant, ...partial]).size, relevant.length + partial.length);
        for (const id of [...relevant, ...partial]) {
            const post = posts.get(id);
            assert(post?.category === category && scopeRegions[scope].includes(post.region), `Out-of-scope judgment for ${query}: ${id}`);
        }
    }
}

function summarize(rows, mode) {
    const positive = rows.filter(row => row.relevant.length);
    const negative = rows.filter(row => !row.relevant.length);
    const rank = row => row.results[mode].rank;
    const dcg = grades => grades.reduce((sum, grade, index) => sum + (2 ** grade - 1) / Math.log2(index + 2), 0);
    const ndcg = row => dcg(row.results[mode].top5Grades) /
        dcg([...row.relevant.map(() => 2), ...row.partial.map(() => 1)].slice(0, 5));
    return {
        positive: positive.length,
        negative: negative.length,
        hitAt1: positive.filter(row => rank(row) === 1).length,
        hitAt5: positive.filter(row => rank(row) && rank(row) <= 5).length,
        ndcgAt5: positive.length ? Number((positive.reduce((sum, row) => sum + ndcg(row), 0) / positive.length).toFixed(4)) : null,
        positiveEmpty: positive.filter(row => row.results[mode].returned === 0).length,
        positiveNoRelevantReturned: positive.filter(row => !rank(row)).length,
        negativeNonEmpty: negative.filter(row => row.results[mode].returned > 0).length,
    };
}

async function main() {
    if (stagingTrial) {
        assert(process.platform === 'linux' && process.env.ZIP_NORI_TRIAL === '1' && rootPassword && appPassword && rootPassword !== appPassword,
            'Run the staging trial in its dedicated Compose project');
    } else {
        assert.equal(process.platform, 'win32', 'Windows isolated engine runner');
        assert(fs.existsSync(path.join(esHome, 'plugins/analysis-nori')), 'Set ZIP_SEARCH_ES_HOME to Elasticsearch with analysis-nori installed');
    }
    assert(javaHome && fs.existsSync(jar), 'Set JAVA_HOME and build the current backend bootJar');
    validateCases();
    seedScope();
    if (mixed || durableMixed || capacity || rebuild || fixture.load) seedLoad(comparison.load);
    if (operationalTrial) require('./nori-operational-load.cjs').seedOperationalPosts(operationalPlan, posts, regions);
    const privateDir = path.join(root, 'db/private');
    fs.mkdirSync(privateDir, { recursive: true });
    const prefix = stagingTrial ? 'nori-staging-trial-' : rebuildRestart ? 'nori-rebuild-restart-' : rebuild ? 'nori-rebuild-' : capacity ? 'nori-outage-capacity-'
        : durableMixed ? 'nori-durable-mixed-' : durable ? 'nori-durable-'
        : mixed ? 'nori-mixed-' : refinement ? 'nori-refinement-' : 'engine-comparison-';
    const work = fs.mkdtempSync(path.join(privateDir, prefix));
    console.log('Isolated run:', work);
    const report = {
        fixture: fixture.version, fixtureSha256, gitBase: stagingTrial ? process.env.ZIP_NORI_TRIAL_REVISION : execute('git', ['rev-parse', 'HEAD'], { cwd: root }),
        jarSha256: sha256(fs.readFileSync(jar)), environment: { platform: process.platform, logicalProcessors: os.cpus().length },
        runnerSha256: sha256(fs.readFileSync(__filename, 'utf8').replaceAll('\r\n', '\n')),
        adapterSha256: sha256(fs.readFileSync(path.join(__dirname, 'engine-comparison-repository.java.txt'), 'utf8').replaceAll('\r\n', '\n')),
        engineSettings: fixture.engineSettings, posts: posts.size, quality: {}, scope: {}, latency: {}, rows: [], violations: [],
        searchRequests: { quality: 0, scope: 0, loadWarmup: 0, loadMeasured: 0 },
    };
    if (refinement) Object.assign(report, {
        rulesSha256, comparisonScopeSha256: comparisonSha256,
        refinementAdapterSha256: sha256(fs.readFileSync(path.join(__dirname, 'nori-refinement-repository.java.txt'), 'utf8').replaceAll('\r\n', '\n')),
    });
    if (mixed || durableMixed || capacity || rebuild) Object.assign(report, {
        experiment: mixedPlan.version, workloadSha256: mixedSha256,
        mixedRunnerSha256: sha256(fs.readFileSync(path.join(__dirname, 'run-nori-mixed.cjs'), 'utf8').replaceAll('\r\n', '\n')),
    });
    if (versioned) {
        report.experiment = stagingTrial ? 'nori-staging-rebuild-v1'
            : restartPlan?.version ?? rebuildPlan?.version ?? capacityPlan?.version ?? durableMixedPlan?.version ?? 'nori-durable-v1';
        const testRunner = rebuild ? 'run-nori-rebuild.cjs' : capacity ? 'run-nori-outage-capacity.cjs'
            : durableMixed ? 'run-nori-durable-mixed.cjs' : 'run-nori-durable.cjs';
        report.durableInputs = Object.fromEntries(['nori-index-document.cjs', 'nori-index-outbox.sql',
            'nori-index-worker.cjs', testRunner, ...(rebuild ? ['nori-rebuild-scan.cjs', 'nori-backend-classpath.cjs'] : []),
            ...(stagingTrial ? ['nori-rebuild-load.cjs', 'run-nori-outage-capacity.cjs'] : [])].map(file => [file,
            sha256(fs.readFileSync(path.join(__dirname, file), 'utf8').replaceAll('\r\n', '\n'))]));
    }
    if (durableMixed) report.durableWorkloadSha256 = durableMixedSha256;
    if (capacityPlan) report.capacityWorkloadSha256 = capacitySha256;
    if (operationalTrial) {
        report.experiment = operationalPlan.version;
        report.operationalWorkloadSha256 = operationalSha256;
        report.operationalRunnerSha256 = sha256(fs.readFileSync(path.join(__dirname, 'nori-operational-load.cjs'), 'utf8').replaceAll('\r\n', '\n'));
    }
    if (rebuild) report.rebuildWorkloadSha256 = rebuildSha256;
    if (rebuildRestart) report.rebuildRestartWorkloadSha256 = restartSha256;
    const save = () => fs.writeFileSync(path.join(work, 'results.json'), `${JSON.stringify(report, null, 2)}\n`);
    const classpath = stagingTrial ? fs.readFileSync('/opt/zip-trial/runtime/classpath', 'utf8').trim()
        : prepareBackendClasspath(root, work, jar, javaHome);
    const [dbPort, esPort, apiPort, managementPort] = stagingTrial ? [3306, 9200, 8080] : await ports(capacity ? 4 : 3);
    const dbHost = stagingTrial ? 'nori-db' : '127.0.0.1';
    const esUrl = `http://${stagingTrial ? 'nori-es' : '127.0.0.1'}:${esPort}`;
    const apiUrl = `http://${stagingTrial ? 'nori-api' : '127.0.0.1'}:${apiPort}`;
    const proxy = mixedPlan && !stagingTrial ? await mixedModule.startProxy(esUrl, mixedPlan.faultHoldMs) : null;
    if (proxy) cleanup.push(proxy.close);
    const dataDir = path.join(work, 'mysql-data');
    const initFile = path.join(work, 'mysql-init.sql');
    const server = path.join(mysqlHome, 'bin/mysqld.exe');
    const mysqlClient = stagingTrial ? 'mysql' : path.join(mysqlHome, 'bin/mysql.exe');
    const mysqlArgs = [
        '--no-defaults', ...(!stagingTrial ? ['--no-login-paths'] : []), '--protocol=TCP', `--host=${dbHost}`, `--port=${dbPort}`,
        '--user=root', '--connect-timeout=2', '--default-character-set=utf8mb4', '--batch', '--raw', '--skip-column-names',
    ];
    const mysqlEnv = { ...process.env, MYSQL_PWD: rootPassword };
    const mysql = input => execute(mysqlClient, mysqlArgs, { input, env: mysqlEnv });
    let es = { exitCode: null };
    let settings;
    if (stagingTrial) {
        const cluster = await request(esUrl, '/');
        assert.equal(cluster.cluster_name, 'zip-nori-trial', 'Expected the isolated Elasticsearch cluster');
        const nodes = await request(esUrl, '/_nodes/plugins');
        assert(Object.values(nodes.nodes).every(node => node.plugins.some(plugin => plugin.name === 'analysis-nori')));
        const analysis = await request(esUrl, '/_analyze', { method: 'POST', body: { analyzer: 'nori', text: '분리수거 안내' } });
        assert(analysis.tokens.length > 1, 'Nori analysis produced no usable tokens');
        for (const target of ['/posts-comparison', '/posts-comparison-rebuild']) {
            const missing = await request(esUrl, target, { status: 404 });
            assert.equal(missing.error.type, 'index_not_found_exception', 'Expected unused trial index names');
        }
        settings = mysql('SELECT VERSION(), @@hostname, @@ngram_token_size, @@innodb_ft_enable_stopword;').split('\t');
        assert.equal(settings[1], 'zip-nori-trial-db', 'Expected the isolated MySQL instance');
        assert.equal(mysql('SELECT (SELECT COUNT(*) FROM zip.posts) + (SELECT COUNT(*) FROM zip.users);'), '0',
            'Use an empty trial database');
        assert.equal(mysql("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'zip' AND table_name = 'search_index_outbox';"), '0');
        report.environment.isolation = { cluster: cluster.cluster_name, mysql: settings[1], noriTokens: analysis.tokens.map(token => token.token) };
        if (cpuTuning) {
            assert.equal(mysql("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'zip' AND table_name = 'posts' AND column_name IN ('trial_body_plain','trial_body_compact','trial_title_compact','trial_gram_safe');"), '4');
            assert.equal(mysql("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema='zip' AND ((table_name='posts' AND column_name IN ('title','body','trial_title_compact','trial_body_plain','trial_body_compact')) OR (table_name='trial_search_gram' AND column_name='gram')) AND collation_name='utf8mb4_0900_ai_ci';"), '6');
            report.cpuTuning = { enabled: true, gramPrefilter: true, missingIndexBackoffMs: 250, cachedMissingIndexFallbackResponses: 0,
                probeSha256: sha256(fs.readFileSync(path.join(__dirname, 'nori-fallback-equivalence.cjs'), 'utf8').replaceAll('\r\n', '\n')) };
            if (listTuning) {
                assert.equal(mysql("SELECT COUNT(DISTINCT INDEX_NAME) FROM information_schema.statistics WHERE table_schema='zip' AND table_name='posts' AND INDEX_NAME LIKE 'trial_list_%';"), '6');
                report.cpuTuning.listTuning = true;
            }
            if (tokenTuning) report.cpuTuning.tokenTuning = true;
            if (pacedTuning) report.cpuTuning.pacedTuning = {
                scanPauseMs: Number(process.env.ZIP_NORI_SCAN_PAUSE_MS),
                workerPollMs: Number(process.env.ZIP_NORI_WORKER_POLL_MS),
                ...(process.env.ZIP_NORI_WORKER_NICE === undefined ? {} : { workerNice: Number(process.env.ZIP_NORI_WORKER_NICE) }),
                ...(process.env.ZIP_NORI_SCAN_BULK_CHUNK === undefined ? {} : {
                    scanBulkChunk: Number(process.env.ZIP_NORI_SCAN_BULK_CHUNK),
                    scanBulkRetries: Number(process.env.ZIP_NORI_SCAN_BULK_RETRIES),
                }),
            };
            if (process.env.ZIP_NORI_WORKER_CPUSET) {
                const clientCpu = process.env.ZIP_NORI_CLIENT_CPU;
                const serverCpus = process.env.ZIP_NORI_WORKER_CPUSET.split(',');
                assert(/^\d+$/.test(clientCpu) && !serverCpus.includes(clientCpu));
                assert.equal(os.availableParallelism(), 1, 'The load client must use its own CPU');
                report.cpuTuning.cpuAffinity = { clientCpu, serverCpus, runnerAvailableParallelism: os.availableParallelism() };
            }
        }
    } else {
        fs.mkdirSync(dataDir);
        execute(server, ['--no-defaults', '--initialize-insecure', `--basedir=${mysqlHome}`, `--datadir=${dataDir}`]);
        fs.writeFileSync(initFile, `ALTER USER 'root'@'localhost' IDENTIFIED BY '${rootPassword}';\n`);
        try {
            const db = launch(work, 'mysql', server, ['--no-defaults', `--basedir=${mysqlHome}`, `--datadir=${dataDir}`,
                `--init-file=${initFile}`, '--bind-address=127.0.0.1', `--port=${dbPort}`, '--mysqlx=OFF', '--skip-log-bin',
                '--innodb-buffer-pool-size=128M', '--ngram-token-size=2', '--secure-file-priv=NULL']);
            settings = await ready('MySQL', db, () => {
                const result = mysql('SELECT VERSION(), @@datadir, @@ngram_token_size, @@innodb_ft_enable_stopword;').split('\t');
                assert.equal(path.resolve(result[1]).toLowerCase(), path.resolve(dataDir).toLowerCase());
                return result;
            });
        } finally {
            fs.unlinkSync(initFile);
        }
        es = launch(work, 'elastic', path.join(esHome, 'bin/elasticsearch.bat'), [
            '-Ediscovery.type=single-node', '-Enetwork.host=127.0.0.1', `-Ehttp.port=${esPort}`, '-Etransport.port=0',
            '-Expack.security.enabled=false', '-Expack.security.autoconfiguration.enabled=false', '-Expack.ml.enabled=false',
            ...(rebuild ? ['-Eaction.auto_create_index=false'] : []),
            `-Epath.data=${path.join(work, 'es-data')}`, `-Epath.logs=${path.join(work, 'es-logs')}`,
        ], { shell: true, env: { ...process.env, ES_JAVA_OPTS: '-Xms512m -Xmx512m -XX:ActiveProcessorCount=4' } });
        mysql(fs.readFileSync(path.join(root, 'db/schema.sql'), 'utf8'));
        mysql(`CREATE USER 'zip_eval'@'127.0.0.1' IDENTIFIED BY '${appPassword}';
            GRANT SELECT, INSERT, UPDATE, DELETE ON zip.* TO 'zip_eval'@'127.0.0.1';`);
    }
    const [version, , tokenSize, stopwordEnabled] = settings;
    Object.assign(report.environment, { mysql: version, tokenSize: Number(tokenSize), stopwordEnabled: stopwordEnabled === '1',
        mysqlBufferPoolMiB: Number(mysql('SELECT @@innodb_buffer_pool_size;')) / 1024 / 1024 });
    const java = path.join(javaHome, 'bin', stagingTrial ? 'java' : 'java.exe');
    const hash = execute(java, ['-cp', classpath, 'com.zip.backend.tools.PasswordHash'], { input: `${loginPassword}\n` });
    mysql(`USE zip;
        INSERT INTO regions (id,parent_id,name,level) VALUES (100001,NULL,'평가시',1),(100002,100001,'첫동네',2),(100003,100001,'이웃동네',2),(100004,100001,'다른동네',2);
        INSERT INTO region_neighbors VALUES (100002,100003),(100003,100002);
        INSERT INTO users (id,login_id,password_hash,nickname,region_id,role,region_verified_at) VALUES
        (100002,'zipeval02','${hash}','평가회원',100002,'USER',NOW()),
        (100003,'zipeval03','${hash}','평가이웃',100003,'USER',NOW()),
        (100004,'zipeval04','${hash}','평가타동',100004,'USER',NOW()),
        (100009,'zipeval09','${hash}','평가관리',NULL,'ADMIN',NULL);`);
    if (!refinement) mysql(`USE zip;
        CREATE TABLE search_benchmark_text (post_id BIGINT UNSIGNED PRIMARY KEY, title VARCHAR(100) NOT NULL, body TEXT NOT NULL,
            FULLTEXT INDEX search_benchmark_terms (title, body) WITH PARSER ngram,
            FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);
    const api = stagingTrial ? { exitCode: null } : launch(work, 'backend', java, ['-Dfile.encoding=UTF-8', '-XX:ActiveProcessorCount=4', `-Dzip.search.comparison.url=${proxy?.url ?? esUrl}`,
        ...(mixedPlan ? [`-Dzip.search.comparison.budget-ms=${mixedPlan.upstreamBudgetMs}`] : []),
        ...(versioned ? ['-Dzip.search.comparison.durable=true'] : []),
        ...(refinement ? [`-Dzip.search.comparison.rules=${path.join(__dirname, fixture.rules)}`] : []),
        ...(capacity ? [`-DZIP_MANAGEMENT_PORT=${managementPort}`, `-DZIP_MANAGEMENT_PASSWORD_HASH=${hash}`] : []),
        '-cp', classpath, 'com.zip.backend.BackendApplication', `--server.port=${apiPort}`, '--server.address=127.0.0.1',
        `--spring.datasource.url=jdbc:mysql://127.0.0.1:${dbPort}/zip?characterEncoding=UTF-8&connectionTimeZone=UTC`,
        '--spring.datasource.username=zip_eval', `--spring.datasource.password=${appPassword}`,
        `--zip.auth.jwt-secret=${randomBytes(32).toString('base64')}`, `--zip.files.directory=${path.join(work, 'uploads')}`,
        '--zip.trash.reminder.enabled=false', '--zip.rent.reminder.enabled=false', '--zip.bills.auto-register.enabled=false',
        // Synthetic mixed-write tests reuse a small set of accounts on an isolated server.
        ...(mixed || versioned ? ['--zip.community.post-gap-seconds=0', '--zip.community.post-per-window=100000',
            '--zip.community.post-per-day=100000', '--zip.community.new-account-post-per-day=100000'] : []),
        '--zip.cleanup.enabled=false', '--zip.mail.log-only=true', '--spring.config.import=', '--spring.main.banner-mode=off']);

    async function request(base, route, { method = 'GET', body, token, mode, status = 200, ndjson = false, metadata = false } = {}) {
        const headers = {};
        if (body !== undefined) headers['Content-Type'] = ndjson ? 'application/x-ndjson' : 'application/json';
        if (token) headers.Authorization = `Bearer ${token}`;
        if (mode) headers['X-Zip-Search-Experiment'] = mode;
        const response = await fetch(base + route, { method, headers, signal: AbortSignal.timeout(15000),
            body: body === undefined || ndjson ? body : JSON.stringify(body) });
        const text = await response.text();
        assert.equal(response.status, status, `${route}: HTTP ${response.status}, ${text.slice(0, 300)}`);
        if (cpuTuning && response.headers.get('x-zip-search-fallback-cached') === 'true') report.cpuTuning.cachedMissingIndexFallbackResponses++;
        const data = text ? JSON.parse(text) : null;
        return metadata ? { data, fallback: response.headers.get('x-zip-search-fallback') } : data;
    }
    const elastic = (route, options) => request(esUrl, route, options);
    const app = (route, options) => request(apiUrl, route,
        stagingTrial && options?.mode === 'nori-refined' ? { ...options, mode: undefined } : options);
    report.environment.elasticsearch = (await ready('Elasticsearch', es, () => elastic('/'), 480)).version.number;
    report.environment.elasticHeapMiB = 512;
    const nodeInfo = await elastic('/_nodes/plugins');
    report.environment.noriPlugin = Object.values(nodeInfo.nodes)[0].plugins.find(plugin => plugin.name === 'analysis-nori').version;
    const createSearchIndex = target => elastic(target, { method: 'PUT', body: { settings: { number_of_shards: 1, number_of_replicas: 0,
        ...(mixedPlan ? { refresh_interval: mixedPlan.indexRefreshInterval } : {}) },
        mappings: { properties: {
            post_id: { type: 'long' }, region_id: { type: 'long' }, category: { type: 'keyword' }, created_at: { type: 'date' },
            title: { type: 'text', analyzer: 'nori' }, body: { type: 'text', analyzer: 'nori' },
            ...(refinement ? { title_literal: { type: 'keyword', ignore_above: 40 }, body_literal: { type: 'keyword', ignore_above: 40 } } : {}),
            ...(versioned ? { search_visible: { type: 'boolean' } } : {}),
        } } } });
    await createSearchIndex('/posts-comparison');
    await ready('ZIP API', api, () => app('/api/posts', { status: 401 }));
    const login = async number => (await app('/api/auth/login', { method: 'POST', body: { loginId: `zipeval${number}`, password: loginPassword } })).accessToken;
    const [member, neighbor, admin] = await Promise.all(['02', '03', '09'].map(login));

    function indexDocument(post, createdAt) {
        return projectIndexDocument({ ...post, regionId: regions[post.region], createdAt }, refinement);
    }

    const postList = [...posts.values()];
    for (let start = 0; start < postList.length; start += 400) {
        const batch = postList.slice(start, start + 400);
        const inserts = `USE zip;
            INSERT INTO posts (id,user_id,region_id,category,title,body,created_at) VALUES ${batch.map(post =>
                `(${post.id},${regions[post.region]},${regions[post.region]},${sqlText(post.category)},${sqlText(post.title)},${sqlText(post.body)},'${date(post.day)}')`).join(',')};`;
        mysql(refinement ? inserts : `${inserts}
            INSERT INTO search_benchmark_text (post_id,title,body) VALUES ${batch.map(post =>
                `(${post.id},${sqlText(post.title)},${sqlText(plainBody(post.body))})`).join(',')};`);
        if (versioned) continue;
        const bulk = batch.flatMap(post => [
            { index: { _id: String(post.id) } },
            indexDocument(post, date(post.day).replace(' ', 'T') + 'Z'),
        ]).map(row => JSON.stringify(row)).join('\n') + '\n';
        const response = await elastic('/posts-comparison/_bulk', { method: 'POST', body: bulk, ndjson: true });
        assert(!response.errors, 'Elasticsearch bulk indexing failed');
    }
    if (versioned) {
        assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.posts;')), posts.size);
        const outboxSql = fs.readFileSync(path.join(__dirname, 'nori-index-outbox.sql'), 'utf8');
        const workerEnv = { ...process.env, MYSQL_PWD: appPassword };
        const execMysql = promisify(execFile);
        const readSql = async sql => (await execMysql(mysqlClient, [...mysqlArgs, `--execute=${sql}`],
            { encoding: 'utf8', windowsHide: true, timeout: 5000, env: mysqlEnv })).stdout.trim();
        if (rebuild) {
            mysql(outboxSql);
            const load = operationalTrial ? require('./nori-operational-load.cjs').operationalLoad({
                plan: operationalPlan, report, app, posts, cases, scopeRegions, regions, member, neighbor,
                common: comparison.load.common, rare: comparison.load.rare, empty: comparison.load.empty,
            }) : stagingTrial ? require('./nori-rebuild-load.cjs').rebuildLoad({
                plan: capacityPlan, report, app, posts, cases, scopeRegions, regions, member, common: comparison.load.common,
            }) : undefined;
            try {
                let workloadFailure;
                try {
                    await require('./run-nori-rebuild.cjs').run({ plan: { ...rebuildPlan, restart: restartPlan,
                        ...(operationalTrial ? { initialPosts: rebuildPlan.initialPosts + operationalPlan.additionalPosts } : {}) }, report, save, esUrl, elastic, createSearchIndex,
                        app, mysql, readSql, cases, scopeCheck: comparison.scopeCheck, regions, member, neighbor, admin, mysqlClient, dbPort, workerEnv, load });
                } catch (error) { workloadFailure = error; }
                if (cpuTuning && report.rebuild?.integrityPassed) {
                    const verification = require('./nori-fallback-equivalence.cjs');
                    report.cpuTuning.timedWorkloadSqlDigests = verification.summarizeMysqlDigests(mysql);
                    if (listDiagnostics) report.cpuTuning.topMysqlDigests = verification.topMysqlDigests(mysql);
                    await verification.verifyFallback({ app, mysql, member, cases, common: comparison.load.common,
                        rebuildPlan, restartPlan, comparisonLoad: comparison.load, report });
                    if (listTuning) await verification.verifyListPages({ app, member, neighbor, regions, report });
                }
                if (workloadFailure) throw workloadFailure;
            } finally {
                if (cpuTuning) save();
                if (stagingTrial) console.log(`ZIP_NORI_TRIAL_RESULT ${JSON.stringify(report)}`);
            }
        } else if (capacity) {
            const scrape = async () => {
                const response = await fetch(`http://127.0.0.1:${managementPort}/actuator/prometheus`, {
                    headers: { Authorization: `Basic ${Buffer.from(`zip-monitor:${loginPassword}`).toString('base64')}` },
                    signal: AbortSignal.timeout(5000),
                });
                assert.equal(response.status, 200, 'Metrics endpoint response');
                return response.text();
            };
            await ready('ZIP API metrics', api, scrape, 20);
            await require('./run-nori-outage-capacity.cjs').run({ plan: { ...mixedPlan, ...capacityPlan }, report, save,
                proxy, elastic, app, mysql, readSql, scrape, member, neighbor, admin, posts, cases, regions, scopeRegions,
                common: comparison.load.common, mysqlClient, dbPort, workerEnv, outboxSql, sqlText });
        } else if (durableMixed) {
            mysql(outboxSql);
            await require('./run-nori-durable-mixed.cjs').run({ plan: { ...mixedPlan, ...durableMixedPlan },
                report, save, proxy, request, elastic, app, mysql, posts, cases, regions, indexDocument,
                common: comparison.load.common, scopeRegions, member, neighbor, admin, mysqlClient, dbPort, workerEnv, outboxSql });
        } else {
            mysql(outboxSql);
            await require('./run-nori-durable.cjs').run({ report, save, proxy, esUrl, elastic, app, mysql, mysqlClient, dbPort,
                workerEnv, cases, scopeCheck: comparison.scopeCheck, regions, member, neighbor, admin, login });
        }
        console.log('Results:', path.join(work, 'results.json'));
        return;
    }
    await elastic('/posts-comparison/_refresh', { method: 'POST' });
    assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.posts;')), posts.size);
    if (!refinement) assert.equal(Number(mysql('SELECT COUNT(*) FROM zip.search_benchmark_text;')), posts.size);
    assert.equal((await elastic('/posts-comparison/_count')).count, posts.size);
    save();
    console.log(`Loaded the same ${posts.size} posts into MySQL and Elasticsearch.`);

    if (mixed) {
        await mixedModule.run({ plan: mixedPlan, report, save, proxy, request, elastic, app, mysql, posts, cases, regions,
            common: comparison.load.common, scopeRegions, scopeCheck: comparison.scopeCheck, indexDocument, member, neighbor, admin });
        console.log('Results:', path.join(work, 'results.json'));
        return;
    }

    async function search(mode, test, phase, page = 0) {
        const query = new URLSearchParams({ q: test.query, category: test.category, page });
        if (test.scope) query.set('scope', test.scope);
        if (test.regionId) query.set('regionId', test.regionId);
        report.searchRequests[phase]++;
        const result = await app(`/api/posts?${query}`, { token: member, mode });
        assert(Array.isArray(result.items) && result.items.length <= 20 && typeof result.hasNext === 'boolean');
        const allowed = test.regionId ? (test.scope === 'near' ? ['neighbor', 'home'] : ['neighbor']) : scopeRegions[test.scope ?? 'all'];
        for (const id of ids(result)) {
            const post = posts.get(id);
            if (!post || post.inactive || post.category !== test.category || !allowed.includes(post.region)) {
                report.violations.push({ mode, phase, query: test.query, scope: test.scope, regionId: test.regionId, page, id });
            }
        }
        if (new Set(ids(result)).size !== result.items.length) report.violations.push({ mode, phase, page, duplicate: ids(result) });
        return result;
    }

    async function collect(mode, test, phase) {
        const returned = [];
        const pageSizes = [];
        for (let page = 0; page <= posts.size / 20; page++) {
            const data = await search(mode, test, phase, page);
            for (const id of ids(data)) {
                if (returned.includes(id)) report.violations.push({ mode, phase, page, duplicate: id });
                returned.push(id);
            }
            pageSizes.push(data.items.length);
            if (!data.hasNext) return { returned, pageSizes };
            assert.equal(data.items.length, 20, 'hasNext with a partial page');
        }
        throw new Error('Pagination did not terminate');
    }

    const { query, category, expected, updated, selectedRegion, paginationQuery, paginationCount, paginationStaleCount } = comparison.scopeCheck;
    const staleIds = Object.values(updated);
    for (const mode of modes) {
        const before = await collect(mode, { query, scope: 'here', category }, 'scope');
        assert.deepEqual(sorted(before.returned), [401, ...staleIds], `${mode}: initial scope controls`);
    }
    if (refinement) {
        report.scope.refinementPrivacy = [];
        for (const probe of refinementPrivacy) {
            const test = { query: probe, scope: 'here', category };
            const before = await collect('nori-refined', test, 'scope');
            assert.deepEqual(sorted(before.returned), [updated.hidden, updated.deleted], `Public controls for ${probe}`);
            report.scope.refinementPrivacy.push({ query: probe, before: before.returned });
        }
    }
    await app('/api/reports', { method: 'POST', body: { targetType: 'POST', targetId: String(updated.hidden), reason: 'ABUSE' }, token: neighbor, status: 204 });
    await app(`/api/admin/reports?targetType=POST&targetId=${updated.hidden}`, { method: 'PATCH', body: { status: 'HIDDEN' }, token: admin, status: 204 });
    await app(`/api/posts/${updated.deleted}`, { method: 'DELETE', token: member, status: 204 });
    mysql(`USE zip;
        UPDATE posts SET region_id = ${regions.neighbor} WHERE id = ${updated.movedToNeighbor};
        UPDATE posts SET category = 'TIP' WHERE id = ${updated.movedCategory};
        UPDATE posts SET status = 'HIDDEN' WHERE id BETWEEN ${500 + paginationCount} AND ${499 + paginationCount + paginationStaleCount};`);
    posts.get(updated.hidden).inactive = true;
    posts.get(updated.deleted).inactive = true;
    posts.get(updated.movedToNeighbor).region = 'neighbor';
    posts.get(updated.movedCategory).category = 'TIP';
    for (let i = paginationCount; i < paginationCount + paginationStaleCount; i++) posts.get(500 + i).inactive = true;
    const raw = await elastic('/posts-comparison/_search', { method: 'POST', body: { query: { ids: { values: staleIds } } } });
    const stale = raw.hits.hits.map(hit => [Number(hit._id), hit._source.region_id, hit._source.category]).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(stale, staleIds.map(id => [id, regions.home, 'FREE']));
    report.scope.staleElasticDocuments = stale;
    if (refinement) {
        for (const probe of report.scope.refinementPrivacy) {
            const after = await collect('nori-refined', { query: probe.query, scope: 'here', category }, 'scope');
            probe.staleIndexAfter = after.returned;
            assert.deepEqual(after.returned, [], `Stale refinement candidates for ${probe.query}`);
        }
    }
    const stalePage = await elastic('/posts-comparison/_search', { method: 'POST', body: { size: 64, query: { combined_fields: {
        query: paginationQuery, fields: ['title^3', 'body'], operator: 'and',
    } }, sort: ['_score', { created_at: 'desc' }, { post_id: 'desc' }] } });
    report.scope.staleInFirstCandidateBatch = stalePage.hits.hits.filter(hit => posts.get(Number(hit._id)).inactive).length;
    assert.equal(report.scope.staleInFirstCandidateBatch, 64);
    for (const mode of modes) {
        report.scope[mode] = {};
        for (const [label, expectedIds] of Object.entries(expected)) {
            const selected = label.startsWith('selected');
            const test = { query, category, scope: selected ? (label === 'selectedNear' ? 'near' : undefined) : label,
                regionId: selected ? regions[selectedRegion] : undefined };
            const result = await collect(mode, test, 'scope');
            // The stale Nori region prefilter can omit the moved-in region until the index is refreshed.
            const allowedMissing = esModes.includes(mode) && label === 'selectedHere' ? updated.movedToNeighbor : null;
            const missing = expectedIds.filter(id => !result.returned.includes(id));
            const extra = result.returned.filter(id => !expectedIds.includes(id));
            const detail = { mode, label, expectedIds, returned: result.returned, missing, extra };
            assert(!extra.length && missing.every(id => id === allowedMissing), JSON.stringify(detail));
            report.scope[mode][label] = { returned: result.returned, missing };
        }
        const test = { query: paginationQuery, scope: 'here', category };
        const result = await collect(mode, test, 'scope');
        assert.deepEqual(sorted(result.returned), Array.from({ length: paginationCount }, (_, index) => 500 + index));
        assert.deepEqual(result.pageSizes, [20, 1]);
        const afterLast = await search(mode, test, 'scope', 2);
        assert.deepEqual([afterLast.items.length, afterLast.hasNext], [0, false]);
        report.scope[mode].pagination = { ...result, afterLast: afterLast.items.length };
    }
    for (const id of [updated.hidden, updated.deleted]) await elastic(`/posts-comparison/_doc/${id}`, { method: 'DELETE' });
    for (const id of [updated.movedToNeighbor, updated.movedCategory]) {
        const post = posts.get(id);
        await elastic(`/posts-comparison/_update/${id}`, { method: 'POST', body: { doc: { region_id: regions[post.region], category: post.category } } });
    }
    await elastic('/posts-comparison/_refresh', { method: 'POST' });
    for (const mode of esModes) {
        const refreshed = await collect(mode, { query, category, regionId: regions[selectedRegion] }, 'scope');
        assert.deepEqual(sorted(refreshed.returned), expected.selectedHere);
        const resultGroup = refinement ? report.scope[mode] : report.scope;
        resultGroup.refreshedSelectedHere = refreshed.returned;
    }
    save();
    assert(!report.violations.length, 'Scope violation');
    console.log('Scope and paging checked. Scoring the frozen queries.');

    for (const test of cases) {
        const row = { id: test.id, query: test.query, group: test.group, relevant: test.relevant, partial: test.partial, results: {} };
        for (const mode of modes) {
            const { returned } = await collect(mode, test, 'quality');
            const top5 = returned.slice(0, 5);
            row.results[mode] = { rank: returned.findIndex(id => test.relevant.includes(id)) + 1 || null,
                returned: returned.length, ...(refinement ? { ids: returned } : {}),
                top5, top5Grades: top5.map(id => test.relevant.includes(id) ? 2 : test.partial.includes(id) ? 1 : 0) };
        }
        report.rows.push(row);
    }
    report.quality = Object.fromEntries([['total', report.rows], ...[...new Set(cases.map(row => row.group))]
        .map(group => [group, report.rows.filter(row => row.group === group)])]
        .map(([group, rows]) => [group, Object.fromEntries(modes.map(mode => [mode, summarize(rows, mode)]))]));
    // Capture analyzer output for interpreting failures without changing the comparison.
    report.noriTokens = {};
    const tokenQueries = refinement ? cases.map(row => row.query)
        : [...cases.filter(row => row.group === 'form-spacing' || row.group === 'alternate-wording').map(row => row.query), 'A_7%', '쌀'];
    for (const text of tokenQueries) {
        const analyzed = await elastic('/posts-comparison/_analyze', { method: 'POST', body: { analyzer: 'nori', text } });
        report.noriTokens[text] = analyzed.tokens.map(token => token.token);
    }
    save();
    assert(!report.violations.length, 'Quality request returned out-of-scope data');
    console.log('Quality:', JSON.stringify(report.quality.total));
    if (!fixture.load) {
        console.log('Search requests:', report.searchRequests, '\nResults:', path.join(work, 'results.json'));
        return;
    }

    const { scopes, commonPages, common, rare, empty, concurrency, warmupPerEngineAndScenario, rounds, requestsPerRound } = fixture.load;
    const scenarios = [
        ...scopes.flatMap(scope => commonPages.map(page => [`common-${scope}-p${page}`, scope, page, common])),
        ['rare-all-p0', 'all', 0, rare], ['nomatch-all-p0', 'all', 0, empty],
    ];
    const orders = [modes, [modes[1], modes[2], modes[0]], [modes[2], modes[0], modes[1]],
        [...modes].reverse(), [modes[1], modes[0], modes[2]], [modes[0], modes[2], modes[1]]];
    assert.equal(orders.length, rounds);
    async function sample(mode, scope, page, queries, count, phase) {
        return (await Promise.all(Array.from({ length: concurrency }, async (_, worker) => {
            const rows = [];
            for (let i = worker; i < count; i += concurrency) {
                const query = queries[i % queries.length];
                const start = performance.now();
                try {
                    const result = await search(mode, { query, scope, category: 'FREE' }, phase, page);
                    rows.push({ ms: performance.now() - start, items: result.items.length, hasNext: result.hasNext });
                } catch (error) {
                    rows.push({ error: error.message });
                }
            }
            return rows;
        }))).flat();
    }
    for (const [label, scope, page, queries] of scenarios) {
        const collected = Object.fromEntries(modes.map(mode => [mode, []]));
        for (const mode of modes) {
            const warmup = await sample(mode, scope, page, queries, warmupPerEngineAndScenario, 'loadWarmup');
            assert(!warmup.some(row => row.error), `Warmup error ${label} ${mode}: ${warmup.find(row => row.error)?.error}`);
        }
        for (const order of orders) {
            for (const mode of order) collected[mode].push(...await sample(mode, scope, page, queries, requestsPerRound, 'loadMeasured'));
        }
        report.latency[label] = Object.fromEntries(modes.map(mode => {
            const samples = collected[mode];
            const durations = samples.filter(row => !row.error).map(row => row.ms).sort((a, b) => a - b);
            const percentile = p => durations.length ? Number(durations[Math.ceil(p * durations.length) - 1].toFixed(2)) : null;
            return [mode, { requests: samples.length, errors: samples.length - durations.length,
                p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99), firstError: samples.find(row => row.error)?.error,
                emptyPages: samples.filter(row => row.items === 0).length,
                fullPagesWithNext: samples.filter(row => row.items === 20 && row.hasNext).length }];
        }));
        save();
        console.log(label, Object.fromEntries(modes.map(mode => [mode, report.latency[label][mode].p95])));
    }
    report.environment.elasticPrimaryStoreBytes = (await elastic('/posts-comparison/_stats/store'))._all.primaries.store.size_in_bytes;
    save();
    assert(!report.violations.length, 'Load request returned out-of-scope data');
    console.log('Search requests:', report.searchRequests, '\nResults:', path.join(work, 'results.json'));
}

main().catch(error => { console.error(redact(String(error.stack))); process.exitCode = 1; }).finally(() => {
    for (const child of processes.reverse()) {
        if (child.pid && child.exitCode === null) spawnSync('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
    }
    for (const close of cleanup.reverse()) close();
});
