import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import React from 'react'
import { QueryClient, QueryObserver, queryOptions } from '@tanstack/react-query'

const require = createRequire(import.meta.url)
const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const code = compile('../src/features/life/components/MonthlyBillActions.tsx')
const period = {}
vm.runInNewContext(compile('../src/features/life/monthlyPeriod.ts'), { exports: period, Date, Intl })
const ledgerQueries = {}
vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), {
  exports: ledgerQueries, require: (name) => name === '@tanstack/react-query' ? { queryOptions } : {},
})

function setup(overrides = {}, fail = false, client) {
  const state = [], pending = { current: false }, calls = [], invalidations = []
  let index = 0, menuOpen = true, now = Date.parse('2026-11-30T14:59:59Z')
  const exports = {}
  vm.runInNewContext(code, { exports, Date: { now: () => now }, window: { confirm: () => true }, require: (name) => {
    if (name === 'react') return { useRef: () => pending, useState: (initial) => {
      const slot = index++; if (!(slot in state)) state[slot] = typeof initial === 'function' ? initial() : initial
      return [state[slot], (value) => { state[slot] = value }]
    } }
    if (name === '@tanstack/react-query') return { useQueryClient: () => ({ invalidateQueries: async (filters) => {
      invalidations.push(filters)
      await client?.invalidateQueries(filters)
    } }) }
    if (name === '@/components/ui') return { Button: (props) => React.createElement('button', props) }
    if (name === '@/lib/apiClient') return { getErrorMessage: (error) => error.message }
    if (name === '../billsApi') return {
      setMonthlyBillPaid: async (...args) => { calls.push(['payment', ...args]); if (fail) throw new Error('저장 실패') },
      terminateMonthlyBill: async (...args) => { calls.push(['termination', ...args]) },
    }
    if (name === '../ledgerQueries') return ledgerQueries
    if (name === '../monthlyPeriod') return period
    if (name === '../useBillFormToday') return { useBillFormToday: (zone, active) => active ? period.dateInZone(now, zone) : undefined }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  const bill = { id: '20', name: '통신', snapshot: true, paid: false, active: true, ...overrides }
  const tree = () => { index = 0; return exports.MonthlyBillActions({ bill, owner: 'u1', sessionKey: 's1', month: '2026-11', timeZone: 'Asia/Seoul', housing: !!overrides.housing, menuOpen }) }
  function find(predicate, node) {
    if (Array.isArray(node)) { for (const value of node) { const found = find(predicate, value); if (found) return found } }
    else if (node && typeof node === 'object') {
      if (predicate(node)) return node
      return find(predicate, node.props?.children)
    }
  }
  return { tree, find: (predicate) => find(predicate, tree()), calls, invalidations, bill,
    setMenuOpen: (open) => { menuOpen = open }, advance: (date) => { now = Date.parse(date) } }
}
const flush = () => new Promise((resolve) => setImmediate(resolve))

test('등록된 건만 납부하고 중복 클릭은 한 번만 요청하며 합계를 갱신한다', async () => {
  const s = setup(), button = s.find((node) => node.props?.children === '납부 완료')
  button.props.onClick(); button.props.onClick()
  await flush()
  assert.equal(s.calls.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls[0])), ['payment', '20', '2026-11', 'Asia/Seoul', true])
  assert.deepEqual([...s.invalidations[0].queryKey], ['monthly-bills', 'u1', 's1'])
  assert.equal(setup({ snapshot: false }).find((node) => node.props?.children === '납부 완료'), undefined)
})
test('납부 취소를 전송하고 실패 시 성공 갱신을 하지 않는다', async () => {
  const s = setup({ paid: true })
  s.find((node) => node.props?.children === '납부 취소').props.onClick()
  await flush()
  assert.equal(s.calls[0].at(-1), false)
  assert.deepEqual([...s.invalidations[0].queryKey], ['monthly-bills', 'u1', 's1'])
  const failed = setup({}, true)
  failed.find((node) => node.props?.children === '납부 완료').props.onClick()
  await flush()
  assert.equal(failed.invalidations.length, 0)
  assert.equal(failed.find((node) => node.props?.role === 'alert').props.children, '저장 실패')
})

test('납부 후 같은 회원·세션·월의 활성 시간대만 다시 조회하고 다른 월의 캐시는 유지한다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  const requests = [], subscriptions = []
  const options = (month, timeZone = 'Asia/Seoul', sessionKey = 's1', owner = 'u1') =>
    ledgerQueries.monthlyBillsOptions(owner, sessionKey, timeZone, month, true)
  const affected = [options('2026-11'), options('2026-11', 'UTC')]
  const unaffected = [options('2026-12'), options('2026-11', 'UTC', 's2'), options('2026-11', 'UTC', 's1', 'u2')]
  const inactive = options('2026-11', 'America/Los_Angeles').queryKey
  try {
    client.setQueryData(inactive, [])
    for (const config of [...affected, ...unaffected]) {
      const { queryKey } = config
      client.setQueryData(queryKey, [])
      const observer = new QueryObserver(client, {
        ...config, staleTime: Infinity, gcTime: Infinity, refetchInterval: false,
        queryFn: async () => { requests.push([...queryKey]); return [] },
      })
      subscriptions.push(observer.subscribe(() => {}))
    }
    const s = setup({}, false, client)
    s.find((node) => node.props?.children === '납부 완료').props.onClick()
    await flush()
    assert.deepEqual(requests, affected.map(({ queryKey }) => [...queryKey]))
    assert.equal(client.getQueryState(inactive).isInvalidated, true)
    for (const { queryKey } of unaffected) assert.equal(client.getQueryState(queryKey).isInvalidated, false)
  } finally {
    subscriptions.forEach((unsubscribe) => unsubscribe())
    client.clear()
  }
})

test('월세의 납부 완료·취소는 선택 월과 알림을 함께 갱신한다', async () => {
  for (const paid of [true, false]) {
    const s = setup({ id: 'rent:2026-11', housing: true, paid })
    s.find((node) => node.props?.children === (paid ? '납부 취소' : '납부 완료')).props.onClick()
    await flush()
    assert.deepEqual(s.invalidations.map(({ queryKey }) => [...queryKey]), [['monthly-bills', 'u1', 's1'], ['notifications']])
  }
})

test('사용자가 입력한 해지 적용일을 전송하고 계약 비용은 해지 버튼을 제공하지 않는다', async () => {
  const s = setup()
  s.find((node) => node.props?.children === '정기 지출 해지').props.onClick()
  s.find((node) => node.type === 'input').props.onChange({ target: { value: '2099-12-01' } })
  s.find((node) => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls[0])), ['termination', '20', 'Asia/Seoul', '2099-12-01'])
  assert.deepEqual(s.invalidations.map(({ queryKey }) => [...queryKey]), [['monthly-bills']])
  assert.equal(s.invalidations[0].predicate, undefined)
  for (const value of [{ homeManaged: true }, { housing: true }, { active: false }, { monthlyOnly: true }, { terminationDate: '2099-12-01' }]) {
    assert.equal(setup(value).find((node) => node.props?.children === '정기 지출 해지'), undefined)
  }
})

test('해지 폼의 숨겨진 입력을 보존하고 다시 연 뒤 새 날짜로 검증한다', () => {
  const s = setup()
  s.find((node) => node.props?.children === '정기 지출 해지').props.onClick()
  const dateInput = () => s.find((node) => node.type === 'input')
  assert.equal(dateInput().props.min, '2026-11-30')
  dateInput().props.onChange({ target: { value: '2026-11-30' } })
  s.setMenuOpen(false)
  assert.equal(dateInput().props.min, undefined)
  s.advance('2026-11-30T15:00:00Z')
  s.setMenuOpen(true)
  assert.equal(dateInput().props.value, '2026-11-30')
  assert.equal(dateInput().props.min, '2026-12-01')
  s.find((node) => node.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(s.calls.length, 0)
  assert.match(s.find((node) => node.props?.role === 'alert').props.children, /오늘 이후/)
})
