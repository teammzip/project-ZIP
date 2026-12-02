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
