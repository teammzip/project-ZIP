import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

function load(file, dependencies = {}) {
  const source = readFileSync(new URL(`../src/features/community/${file}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  vm.runInNewContext(outputText, { exports, require: (name) => dependencies[name] ?? {} })
  return exports
}

const postSearch = load('postSearch', { './types': load('types'), './postBody': load('postBody') })
const { normalizeTerm, withDefaults, rankLocal, DEFAULT_TERMS } = load('searchTerms', {
  '@tanstack/react-query': { useQuery: () => ({}) },
  '@/features/auth': { isMockApi: true },
  '@/lib/date': { todayStr: () => '2026-11-29' },
  './postSearch': postSearch,
  './server': { communityApi: {} },
})
const post = (id, title, body = '') => ({ id, title, body, ts: id })
const list = (value) => Array.from(value)

test('검색어는 서버와 같게 정리하고, 비거나 40자를 넘으면 세지 않는다', () => {
  assert.equal(normalizeTerm('  WiFi   공유기 '), 'wifi 공유기')
  assert.equal(normalizeTerm('   '), null)
  assert.equal(normalizeTerm('가'.repeat(41)), null)
})

test('최근 7일 동안 많이 검색한 순으로, 이 브라우저 글로 검색되는 말만 고른다', () => {
  const posts = [post(1, '곰팡이 제거'), post(2, '세탁방 추천'), post(3, '분리배출 요일')]
  const entries = [
    { term: '세탁방', day: '2026-11-29' },
    { term: '곰팡이', day: '2026-11-29' },
    { term: '곰팡이', day: '2026-11-28' },
    { term: '세탁방', day: '2026-11-27' },
    { term: '곰팡이', day: '2026-11-25' },
    { term: '분리배출', day: '2026-11-20' }, // 7일 지남
    { term: '우주망원경', day: '2026-11-29' }, // 검색되는 글이 없음
    { term: '우주망원경', day: '2026-11-28' },
  ]
  assert.deepEqual(list(rankLocal(entries, posts, '2026-11-29')), ['곰팡이', '세탁방'])
})

test('기록이 8개가 안 되면 기본 단어로 채우고, 겹치는 말은 한 번만 보인다', () => {
  const terms = list(withDefaults(['곰팡이', '보일러']))
  assert.equal(terms.length, 8)
  assert.deepEqual(terms.slice(0, 2), ['곰팡이', '보일러'])
  assert.equal(terms.filter((t) => t === '곰팡이').length, 1)
  assert.ok(terms.slice(2).every((t) => list(DEFAULT_TERMS).includes(t)))
})
