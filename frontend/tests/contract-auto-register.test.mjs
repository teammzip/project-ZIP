import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

function setup(responses, postError) {
  const calls = [], exports = {}
  const apiClient = {
    post: async (...args) => {
      calls.push(['post', ...args])
      if (postError) {
        const error = postError
        postError = undefined
        throw error
      }
    },
    get: async (...args) => {
      calls.push(['get', ...args])
      const data = responses.shift()
      if (data instanceof Error) throw data
      assert.ok(data, '예상하지 못한 월별 목록 조회')
      return { data }
    },
  }
  const code = ts.transpileModule(readFileSync(new URL('../src/features/life/billsApi.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  vm.runInNewContext(code, { exports, require: () => ({ apiClient }) })
  return { calls, api: exports }
}
test('자동 등록이 필요 없는 달은 재조회할 때마다 GET 한 번만 호출한다', async () => {
  const first = { autoRegistrationRequired: false, items: [{ paid: false }] }
  const paid = { autoRegistrationRequired: false, items: [{ paid: true }] }
  const { calls, api } = setup([first, paid])
  assert.equal(await api.getMonthlyBills('2026-10', 'Asia/Seoul'), first)
  assert.equal(await api.getMonthlyBills('2026-10', 'Asia/Seoul'), paid)
  assert.deepEqual(calls.map(([method, path]) => [method, path]), [
    ['get', '/bills/monthly'], ['get', '/bills/monthly'],
  ])
})

test('과거 월에 누락된 내역이 있으면 선택 월·시간대로 등록하고 저장된 목록을 반환한다', async () => {
  const persisted = { autoRegistrationRequired: false, housingItems: [{ snapshot: true }] }
  const { calls, api } = setup([{ autoRegistrationRequired: true }, persisted, persisted])
  const signal = new AbortController().signal
  assert.equal(await api.getMonthlyBills('2026-09', 'America/Los_Angeles', signal), persisted)
  await api.getMonthlyBills('2026-09', 'America/Los_Angeles', signal)
  assert.deepEqual(calls.map(([method, path]) => [method, path]), [
    ['get', '/bills/monthly'], ['post', '/bills/monthly/auto-register'],
    ['get', '/bills/monthly'], ['get', '/bills/monthly'],
  ])
  for (const call of calls) {
    const options = call.at(-1)
    assert.equal(options.params.month, '2026-09')
    assert.equal(options.params.timeZone, 'America/Los_Angeles')
    assert.equal(options.signal, signal)
  }
})

test('구버전 서버가 필드를 생략하면 자동 등록하고 다시 조회한다', async () => {
  const persisted = { housingItems: [{ snapshot: true }] }
  const { calls, api } = setup([{}, persisted])
  assert.equal(await api.getMonthlyBills('2026-10', 'Asia/Seoul'), persisted)
  assert.deepEqual(calls.map(([method]) => method), ['get', 'post', 'get'])
})

test('자동 등록 실패를 반환하고 다음 시도에서 목록부터 다시 확인한다', async () => {
  const pending = { autoRegistrationRequired: true }
  const persisted = { autoRegistrationRequired: false }
  const { calls, api } = setup([pending, pending, persisted], new Error('자동 등록 실패'))
  await assert.rejects(api.getMonthlyBills('2026-11', 'Asia/Seoul'), /자동 등록 실패/)
  assert.deepEqual(calls.map(([method]) => method), ['get', 'post'])
  assert.equal(await api.getMonthlyBills('2026-11', 'Asia/Seoul'), persisted)
  assert.deepEqual(calls.map(([method]) => method), ['get', 'post', 'get', 'post', 'get'])
})

test('조회가 거부되거나 읽기 전용 경로를 사용하면 자동 등록하지 않는다', async () => {
  const pending = { autoRegistrationRequired: true }
  const { calls, api } = setup([new Error('미래 월'), pending])
  await assert.rejects(api.getMonthlyBills('2026-12', 'Asia/Seoul'), /미래 월/)
  assert.equal(await api.readMonthlyBills('2026-11', 'Asia/Seoul'), pending)
  assert.deepEqual(calls.map(([method]) => method), ['get', 'get'])
})
