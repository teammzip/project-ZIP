const fs = require('node:fs')
const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { legacyMigrations, incrementalMigrations, dataMigrations, flywayMigrations } = require('./migration-path.cjs')

const read = path => fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
function tables(sql) {
  return new Map([...sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?`([^`]+)` \(([\s\S]*?)\) ENGINE=/g)]
    .map(match => [match[1], match[2]]))
}
const normalize = text => text.replace(/ COMMENT .*/, '').replace(/[,;]$/, '').trim()
function columns(body) {
  return new Map([...body.matchAll(/^\s*`([^`]+)` (.+)$/gm)].map(match => [match[1], normalize(match[2])]))
}
function definitions(body) {
  return new Map([...body.matchAll(/^\s*(PRIMARY KEY|UNIQUE KEY `([^`]+)`|KEY `([^`]+)`|CONSTRAINT `([^`]+)`) (.+)$/gm)]
    .map(match => [match[2] || match[3] || match[4] || 'PRIMARY', normalize(match[0])]))
}
const schema = read('db/schema.sql')
const current = tables(schema)
const migrations = [...legacyMigrations, ...incrementalMigrations]
  .map(name => [`db/migrations/${name}`, read(`db/migrations/${name}`)])
const versioned = flywayMigrations.map(name => [`db/flyway/${name}`, read(`db/flyway/${name}`)])

test('Flyway baseline resources stay immutable', () => {
  const baseline = [
    ['db/flyway/V1__schema.sql', '0305bdc19e3b4ead07317929bd77531eedca8bb0ecba9a0967f4a78ed149a4a8'],
    ['db/migrations/20261122_01_regions_nationwide.sql', 'e0cd389977756730b38ec613ca259d6f93f2c02d7c7a059739616c0b253e718a'],
    ['db/migrations/20261122_02_trash_schedules_nationwide.sql', '90f21d72cbcd5621cf958d7125beda4b5931b5c3167af58e808acaee315de7d7'],
    ['db/migrations/20261122_04_region_neighbors_nationwide.sql', 'bf0beded1f234aa480b4a03edb040ea696728c9dbacddbfbbdab9f145140356c'],
  ]
  for (const [file, checksum] of baseline) {
    assert.equal(createHash('sha256').update(read(file)).digest('hex'), checksum, `${file}: add a new Flyway version`)
  }
})

test('all supported migration files are included in the validation path', () => {
  const files = fs.readdirSync('db/migrations').filter(name => name.endsWith('.sql')).sort()
  assert.deepEqual([...legacyMigrations, ...incrementalMigrations, ...dataMigrations].sort(), files)
  const versions = new Set()
  for (const [file, sql] of versioned) {
    const match = /\/V([1-9]\d*)__([a-z0-9_]+)\.sql$/.exec(file)
    assert(match && Number(match[1]) > 4 && !versions.has(match[1]), `${file}: use a distinct version starting at V5`)
    versions.add(match[1])
    assert(!/^\s*(?:USE\b|(?:CREATE|DROP|ALTER)\s+(?:DATABASE|SCHEMA)\b)/im.test(sql), `${file}: must stay in the configured database`)
  }
})

test('data migrations only change rows, not table structure', () => {
  // 데이터 마이그레이션은 구조 비교에서 빠지므로, 실제로 표 구조를 안 바꾸는지 따로 확인 (임시 표는 허용)
  for (const name of dataMigrations) {
    const sql = read(`db/migrations/${name}`).replace(/(CREATE|DROP) TEMPORARY TABLE/g, '')
    assert(!/^\s*(CREATE|ALTER|DROP|RENAME|TRUNCATE)\b/im.test(sql), `${name}: structure change`)
  }
})

test('foreign keys reference existing compatible columns and SET NULL allows NULL', () => {
  const seen = new Set()
  for (const [name, body] of current) {
    seen.add(name)
    for (const fk of body.matchAll(/FOREIGN KEY \(`([^`]+)`\) REFERENCES `([^`]+)` \(`([^`]+)`\)([^\n]*)/g)) {
      assert(seen.has(fk[2]), `${name}: dependency ${fk[2]} must be created first`)
      const from = columns(body).get(fk[1])
      const to = columns(current.get(fk[2])).get(fk[3])
      assert(from && to, `${name}: missing FK column`)
      const type = value => value.match(/^\w+(?:\([^)]*\))?(?: UNSIGNED)?(?: CHARACTER SET \w+ COLLATE \w+)?/)[0]
      assert.equal(type(from), type(to), `${name}.${fk[1]} type`)
      if (fk[4].includes('SET NULL')) assert(!from.includes('NOT NULL'), `${name}.${fk[1]} nullable`)
    }
  }
})

test('all migrations produce the same columns, named keys and constraints as fresh schema', () => {
  const baseline = tables(read('db/tests/18_legacy_schema.sql'))
  const state = new Map([...baseline].map(([name, body]) => [name, { columns: columns(body), definitions: definitions(body) }]))
  for (const [, migration] of [...migrations, ...versioned]) {
    // information_schema 로 확인한 뒤 PREPARE 로 지우는 표('DROP TABLE x')는 같은 파일에서 다시 만들 수 있음 (예: 20261121_06 쓰레기 배출표)
    for (const [, table] of migration.matchAll(/^\s*'DROP TABLE `?(\w+)`?'/gm)) state.delete(table)
    for (const [name, body] of tables(migration)) {
      assert(!state.has(name), `duplicate new table ${name}`)
      state.set(name, { columns: columns(body), definitions: definitions(body) })
    }
    // Include DDL guarded by an information_schema check and executed with PREPARE.
    const constraintFragments = new Map([...migration.matchAll(/^SET (@\w+) = '(ADD CONSTRAINT .+)';$/gm)]
      .map(([, variable, constraint]) => [variable, constraint]))
    const ddl = migration
      .replace(/CONCAT\('(ALTER TABLE (?:[^']|'')*)',\s*(@\w+)\)/g, (expression, alter, variable) =>
        constraintFragments.has(variable) ? alter.replace(/''/g, "'") + constraintFragments.get(variable) + ';' : expression)
      .replace(/^\s*'(ALTER TABLE .+)'$/gm, (_, alter) => alter.replace(/''/g, "'") + ';')
    for (const alter of ddl.matchAll(/ALTER TABLE `?(\w+)`?\s+([\s\S]*?);/g)) {
      const table = state.get(alter[1])
      assert(table, `unknown table ${alter[1]}`)
      for (const [, quoted, unquoted, definition] of alter[2].matchAll(
        /^\s*(?:ADD|MODIFY) (?:(?:COLUMN )?`(\w+)`|(?:COLUMN )?((?!(?:CONSTRAINT|UNIQUE|KEY|PRIMARY|FOREIGN|CHECK)\b)\w+)) (.+)$/gm
      )) {
        table.columns.set(quoted || unquoted, normalize(definition))
      }
      for (const [, column] of alter[2].matchAll(/DROP COLUMN `(\w+)`/g)) table.columns.delete(column)
      for (const [, index] of alter[2].matchAll(/DROP INDEX `(\w+)`/g)) table.definitions.delete(index)
      const added = alter[2].replace(/^\s*ADD (CONSTRAINT|UNIQUE KEY|KEY) /gm, '$1 ')
      for (const [name, definition] of definitions(added)) table.definitions.set(name, definition)
    }
    for (const [, table] of migration.matchAll(/^DROP TABLE IF EXISTS `(\w+)`;/gm)) state.delete(table)
    if (migration.includes('RENAME TABLE todos TO todos_legacy_20261031')) state.delete('todos')
  }
  assert.equal(state.size, current.size)
  for (const [name, body] of current) {
    assert.deepEqual(state.get(name).columns, columns(body), `${name} columns`)
    assert.deepEqual(state.get(name).definitions, definitions(body), `${name} constraints`)
  }
})

test('schema audit snapshot covers actual tables and the ordered column set', () => {
  const expected = JSON.parse(read('db/tests/schema_expected.json'))
  assert.deepEqual(expected.tables.map(row => row.table), [...current.keys()])
  const actual = [...current].flatMap(([table, body]) => [...columns(body).keys()].map(column => `${table}.${column}`))
  assert.deepEqual(expected.columns.map(row => `${row.table}.${row.column}`), actual)
  const literal = JSON.stringify(expected).replace(/\\/g, '\\\\').replace(/'/g, "''")
  assert(read('db/tests/15_schema_audit.sql').includes(`SET @zip_audit_expected='${literal}';`))
  for (const path of ['15_schema_audit.sql', '20_migration_schema_audit.sql']) {
    const assignments = [...read(`db/tests/${path}`).matchAll(/^SET @zip_audit_expected=.*;$/gm)]
    assert.equal(assignments.length, 1, `${path}: exactly one expected schema assignment`)
    assert.equal(assignments[0][0], `SET @zip_audit_expected='${literal}';`, `${path}: current schema metadata`)
  }
})

test('isolated migration fixture contains current migrations in order and final audit stays synchronized', () => {
  const fixture = read('db/tests/19_migration_upgrade.sql')
  let previous = -1
  for (const [name, migration] of migrations) {
    const position = fixture.indexOf(migration.replace(/USE `zip`;/g, 'USE `zip_migration_test`;'))
    assert(position > previous, `fixture missing/out of order: ${name}`)
    previous = position
  }
  assert(read('db/tests/20_migration_schema_audit.sql').endsWith(
    read('db/tests/15_schema_audit.sql').replace('USE zip_test;', 'USE zip_migration_test;')))
})

test('latest normal and rejection fixtures use schema columns and explicit test DBs', () => {
  for (const path of ['22_latest_requirements_positive.sql', '23_latest_requirements_negative.sql', '24_life_categories_positive.sql', '25_life_categories_negative.sql']) {
    const sql = read(`db/tests/${path}`)
    assert(sql.includes('USE zip_test;') && sql.includes('ROLLBACK;'))
    assert(!/^\s*(COMMIT|CREATE|ALTER|DROP|TRUNCATE)\b/m.test(sql))
    for (const insert of sql.matchAll(/INSERT INTO (\w+)\s*\(([^)]+)\)/g)) {
      const actual = columns(current.get(insert[1]))
      for (const column of insert[2].split(',').map(value => value.trim())) assert(actual.has(column), `${path}: ${column}`)
    }
  }
  const rejects = read('db/tests/23_latest_requirements_negative.sql')
  for (const match of rejects.matchAll(/-- W\d+:.*?\/ ((?:uk|ck)_\w+)/g)) assert(schema.includes(`\`${match[1]}\``))
})

// db/README.md 가 schema.sql 과 어긋나면 실패. 일반 인덱스와 설명 문장은 대조하지 않는다.
test('db/README.md documents every table, column, key and foreign key of schema.sql', () => {
  const readme = read('db/README.md')
  const part = (from, to) => {
    const start = readme.indexOf(`\n## ${from}. `), end = readme.indexOf(`\n## ${to}. `)
    assert(start >= 0 && end > start, `db/README.md: ## ${from}. / ## ${to}. 제목이 필요합니다`)
    return readme.slice(start, end)
  }
  const overview = part(4, 5), details = part(5, 6)
  const sections = new Map(details.split(/\n(?=#{1,3} )/)
    .map(block => [block.match(/^### `(\w+)`/)?.[1], block]).filter(([name]) => name))
  const comparable = value => value.replace(/[`'\\\s]/g, '').toUpperCase().replace(/^FALSE$/, '0').replace(/^TRUE$/, '1')
  const names = list => [...list.matchAll(/`(\w+)`/g)].map(match => match[1]).join(',')
  const problems = [...sections.keys()].filter(name => !current.has(name)).map(name => `${name}: schema.sql 에 없는 표 설명`)
  const relations = new Set()

  for (const [table, body] of current) {
    for (const [, column, target] of body.matchAll(/FOREIGN KEY \(`(\w+)`\) REFERENCES `(\w+)`/g)) {
      relations.add(`${target} → ${table}.${column}`)
    }
    if (!new RegExp(`^\\|[^|\\n]*\`${table}\``, 'm').test(overview)) problems.push(`${table}: 4장 표 목록에 없음`)
    const section = sections.get(table)
    if (!section) { problems.push(`${table}: 5장 컬럼 설명에 없음`); continue }

    const rows = new Map([...section.matchAll(/^\| `(\w+)` \| (.*?) \| (필수|허용) \| (.*?) \|/gm)]
      .map(([, column, type, required, fallback]) => [column, { type, required, fallback }]))
    const actual = columns(body)
    for (const column of rows.keys()) if (!actual.has(column)) problems.push(`${table}.${column}: schema.sql 에 없는 컬럼`)
    for (const [column, definition] of actual) {
      const row = rows.get(column)
      if (!row) { problems.push(`${table}.${column}: 컬럼 설명 없음`); continue }
      const type = definition.match(/^\w+(?:\((?:[^()']|'[^']*')*\))?(?: UNSIGNED)?/)[0]
      const fallback = definition.match(/ DEFAULT (\([^)]*\)+|'[^']*'|[\w().]+)/)?.[1]
      const expected = { type, required: definition.includes('NOT NULL') ? '필수' : '허용',
        fallback: fallback && fallback !== 'NULL' ? fallback : '—' }
      for (const key of ['type', 'required', 'fallback']) {
        if (comparable(row[key]) !== comparable(expected[key])) {
          problems.push(`${table}.${column}: ${key} 문서 ${row[key]} / schema ${expected[key]}`)
        }
      }
    }

    const primary = body.match(/PRIMARY KEY \(([^)]*)\)/)?.[1]
    const documented = section.match(/^- 기본키: (.*)$/m)?.[1]
    if (primary && names(primary) !== names(documented || '')) problems.push(`${table}: 기본키`)

    const constraints = [...body.matchAll(/^\s*(?:UNIQUE KEY|CONSTRAINT) `(\w+)` ([^\n]*)/gm)]
    for (const [, name, definition] of constraints) {
      const line = section.split('\n').find(text => text.startsWith('- ') && text.includes(`\`${name}\``))
      if (!line) { problems.push(`${table}: 제약 ${name} 설명 없음`); continue }
      const reference = definition.match(/^FOREIGN KEY .*REFERENCES `(\w+)`.*?(?:ON DELETE (CASCADE|SET NULL|RESTRICT))?,?$/)
      if (reference && (!line.includes(`\`${reference[1]}\``) || line.match(/ON DELETE (CASCADE|SET NULL|RESTRICT)/)?.[1] !== reference[2])) {
        problems.push(`${table}: 외래키 ${name} 대상 또는 ON DELETE`)
      }
    }
    for (const [, name] of section.matchAll(/^- (?:외래키|UNIQUE|CHECK(?:: CONSTRAINT)?) `(\w+)`/gm)) {
      if (!constraints.some(match => match[1] === name)) problems.push(`${table}: schema.sql 에 없는 제약 ${name}`)
    }
  }

  const drawn = new Set([...overview.matchAll(/^\s*(\w+) \S+--\S+ (\w+) : "(\w+)"/gm)]
    .map(([, target, table, column]) => `${target} → ${table}.${column}`))
  for (const relation of relations) if (!drawn.has(relation)) problems.push(`관계도에 없음: ${relation}`)
  for (const relation of drawn) if (!relations.has(relation)) problems.push(`schema.sql 에 없는 관계: ${relation}`)

  for (const [file, pattern, expected] of [
    ['db/README.md', /테이블 \*\*(\d+)개\*\*/g, current.size],
    ['db/README.md', /\*\*(\d+)테이블 · VIEW/g, current.size],
    ['db/README.md', /외래키 (\d+)개/g, relations.size],
    ['frontend/API.md', /(\d+)테이블 \+ VIEW/g, current.size],
  ]) {
    const found = [...read(file).matchAll(pattern)].map(match => Number(match[1]))
    if (!found.length || found.some(count => count !== expected)) problems.push(`${file}: ${pattern.source} 문서 ${found} / schema ${expected}`)
  }

  assert.deepEqual(problems, [], `schema.sql 에 맞춰 문서를 고쳐 주세요:\n${problems.join('\n')}`)
})
