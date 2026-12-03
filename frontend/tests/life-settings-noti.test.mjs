import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/features/life/settingsApi.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } })

function load(apiClient) {
  const exports = {}
  vm.runInNewContext(outputText, { exports, require: (name) => (name === '@/lib/apiClient' ? { apiClient } : {}) })
  return exports
}

test('알림 스위치 저장은 notiOn만 담은 PATCH 한 번을 보낸다', async () => {
  const calls = []
  const api = load({
    patch: async (url, body) => { calls.push([url, JSON.stringify(body)]); return { data: { notiOn: false } } },
  })
  assert.equal(await api.saveNotiOn(false), false)
  assert.deepEqual(calls, [['/me/settings/notifications', '{"notiOn":false}']])
})

test('서버가 응답한 값을 화면에 돌려준다', async () => {
  const api = load({ patch: async () => ({ data: { notiOn: true } }) })
  assert.equal(await api.saveNotiOn(false), true)
})

test('PATCH 실패를 화면에서 처리할 수 있도록 오류를 전달한다', async () => {
  const api = load({ patch: async () => { throw new Error('network') } })
  await assert.rejects(api.saveNotiOn(false), /network/)
})

test('알림 종류 하나를 바꾸면 그 종류만 담은 PATCH 를 보내고 서버의 전체 종류별 값을 돌려준다', async () => {
  const calls = []
  const all = { event: true, rent: true, comment: false, notice: true, support: true, moderation: true }
  const api = load({
    patch: async (url, body) => { calls.push([url, JSON.stringify(body)]); return { data: { notiOn: true, notiTypes: all } } },
  })
  assert.deepEqual(await api.saveNotiType('comment', false), all)
  assert.deepEqual(calls, [['/me/settings/notifications', '{"notiTypes":{"comment":false}}']])
})

// 종류 목록 · 기본값 (서버 NotificationKind 와 같은 이름 · 순서)
const kindsSource = readFileSync(new URL('../src/features/life/notiTypes.ts', import.meta.url), 'utf8')
const kinds = {}
vm.runInNewContext(ts.transpileModule(kindsSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: kinds })

test('알림 종류는 서버와 같은 여섯 가지이고, 저장값이 없거나 일부만 있으면 나머지는 켜짐', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(kinds.NOTI_KINDS.map((kind) => kind.key))), ['event', 'rent', 'comment', 'notice', 'support', 'moderation'])
  for (const kind of kinds.NOTI_KINDS) assert.ok(kind.when && kind.opens, kind.key)
  assert.deepEqual({ ...kinds.withDefaults(undefined) }, { ...kinds.ALL_NOTI_TYPES_ON })
  assert.deepEqual({ ...kinds.withDefaults({ notice: false }) }, { event: true, rent: true, comment: true, notice: false, support: true, moderation: true })
})
