import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { test } from 'node:test'
import { AxiosError } from 'axios'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryObserver, queryOptions } from '@tanstack/react-query'

const require = createRequire(import.meta.url)
const jsxRuntime = require('react/jsx-runtime')
const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText

test('삭제 월급은 별도 버튼 없이 기존 수입 기록과 문서 등록을 안내한다', () => {
  const components = {}, buttons = []
  const queries = ledgerQueries()
  let state = { month: '2026-12', status: 'deleted', amount: 2700000, paymentDate: '2026-12-01' }
  vm.runInNewContext(compile('../src/features/life/components/SalaryMonthNotice.tsx'), { exports: components, require: (name) => {
    if (name === '@tanstack/react-query') return { useQuery: (options) => {
      assert.deepEqual([...options.queryKey], ['ledger', '1', 'session', 'income', 'fixed', 'salary-state', 'Asia/Seoul', '2026-12'])
      return { data: state }
    } }
    if (name === '@/features/auth') return { useAuthStore: (select) => select({ user: { id: '1' }, sessionKey: 'session' }) }
    if (name === '../ledgerQueries') return queries
    if (name === '@/components/ui') return { Button: (props) => { buttons.push(props); return React.createElement('button', { onClick: props.onClick }, props.children) } }
    if (name === 'react-router-dom') return { Link: ({ to, children }) => React.createElement('a', { href: to }, children) }
    if (name === '@/lib/date') return { won: (amount) => `${amount}원` }
    if (name === '@/lib/apiClient') return { getErrorMessage: () => '요청 실패' }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  const render = () => renderToStaticMarkup(React.createElement(components.SalaryMonthNotice, { month: '2026-12', currentMonth: '2026-12', timeZone: 'Asia/Seoul', onRetry() {} }))
  assert.match(render(), /삭제한 이력/)
  assert.match(render(), /수입 기록하기에서 월급을 선택하거나 문서를 등록/)
  assert.doesNotMatch(render(), /새 월급 등록/)
  assert.equal(buttons.length, 0)
  state = { ...state, status: 'not-due' }
  assert.match(render(), /수령일.*아직 오지/)
  state = { ...state, status: 'manual', amount: 0, paymentDate: null }
  assert.match(render(), /실제 받은 금액을 입력하거나 급여명세서/)
  assert.doesNotMatch(render(), /자동 등록/)
  state = { ...state, status: 'registered' }
  assert.equal(render(), '')
})

test('가계부 API는 조회 시간대·유형을 전달하고 등록·수정·삭제 경로를 구분한다', async () => {
  const calls = [], exports = {}
  const apiClient = Object.fromEntries(['get', 'post', 'put', 'delete'].map((method) => [method, async (...args) => { calls.push([method, ...args]); return { data: [] } }]))
  vm.runInNewContext(compile('../src/features/life/ledgerApi.ts'), { exports, require: () => ({ apiClient }) })
  await exports.getLedger('income', '2026-11', 'Asia/Seoul', 'other')
  assert.equal(calls[0][1], '/ledger/income')
  assert.equal(calls[0][2].params.incomeType, 'other')
  assert.equal(calls[0][2].params.timeZone, 'Asia/Seoul')
  await exports.getLedger('spend', '2026-11', 'Asia/Seoul')
  assert.equal(calls[1][1], '/ledger/spend')
  assert.equal(calls[1][2].params.month, '2026-11')
  assert.equal('incomeType' in calls[1][2].params, false)
  const body = { amount: 1000, cat: '식비', date: '2026-11-19', memo: '' }
  await exports.saveLedger('spend', 'Asia/Seoul', body)
  await exports.saveLedger('spend', 'Asia/Seoul', body, '12')
  await exports.deleteLedger('spend', '12')
  assert.deepEqual(calls.slice(2).map((call) => call.slice(0, 2)), [['post', '/ledger/spend'], ['put', '/ledger/spend/12'], ['delete', '/ledger/spend/12']])
})

function ledgerQueries(getLedger, getSalaryMonth) {
  const exports = {}
  vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), { exports, require: (name) => {
    if (name === './ledgerApi') return { getLedger }
    if (name === './salaryApi') return { getSalaryMonth }
    return { queryOptions }
  } })
  return exports
}

test('월급 안내는 조회 시간대의 이번 달에 1분, 지난 달에 5분 간격으로 조회한다', async () => {
  const calls = []
  const { salaryMonthOptions } = ledgerQueries(undefined, async (...args) => { calls.push(args); return { status: 'deleted' } })
  const options = (current, zone = 'Asia/Seoul', session = 'session') => salaryMonthOptions('1', session, '2026-11', zone, current)
  const current = options('2026-11', 'America/Los_Angeles')
  const previous = options('2026-12')
  assert.equal(current.refetchInterval, 60_000)
  assert.equal(previous.refetchInterval, 300_000)
  assert.equal(previous.refetchOnWindowFocus, true)
  assert.equal(options('2026-12', 'Asia/Seoul', null).enabled, false)
  const client = new QueryClient()
  const observer = new QueryObserver(client, { ...previous, refetchOnMount: false })
  try {
    assert.deepEqual(await client.fetchQuery(previous), { status: 'deleted' })
    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0].slice(0, 2), ['2026-11', 'Asia/Seoul'])
    assert.ok(calls[0][2] instanceof AbortSignal)
    const unsubscribe = observer.subscribe(() => {})
    try {
      client.getQueryCache().onFocus()
      await new Promise(setImmediate)
      assert.equal(calls.length, 2)
    } finally { unsubscribe() }
  } finally { client.clear() }
})

test('수입 설정을 저장하면 지난 달 안내도 같은 회원·세션에서 즉시 다시 조회한다', async () => {
  const { salaryMonthOptions, invalidateSalaryIncome } = ledgerQueries()
  const key = (month, owner = '1', session = 'session') => salaryMonthOptions(owner, session, month, 'Asia/Seoul', '2026-12').queryKey
  const client = new QueryClient(), subscriptions = [], calls = []
  const affected = [key('2026-11'), key('2026-12')]
  const unaffected = [key('2026-11', '2'), key('2026-11', '1', 'other-session')]
  try {
    for (const queryKey of [...affected, ...unaffected]) {
      client.setQueryData(queryKey, 'cached')
      const observer = new QueryObserver(client, {
        queryKey, staleTime: Infinity, queryFn: async () => { calls.push(queryKey); return 'refreshed' },
      })
      subscriptions.push(observer.subscribe(() => {}))
    }
    await invalidateSalaryIncome(client, '1', 'session')
    assert.deepEqual(calls, affected)
    for (const queryKey of unaffected) assert.equal(client.getQueryData(queryKey), 'cached')
  } finally {
    subscriptions.forEach((unsubscribe) => unsubscribe())
    client.clear()
  }
})

test('수입 문서 결과는 시간대 없이 수입 ID 한 건을 읽고 최신 수령 월로 연결한다', async () => {
  const calls = [], api = {}, components = {}
  const row = { id: '42', date: '2026-10-10', cat: '연금', amount: 17000 }
  vm.runInNewContext(compile('../src/features/documents/api.ts'), { exports: api, require: (name) => name === '@/lib/apiClient'
    ? { apiClient: { get: async (...args) => { calls.push(args); return { data: row } } } }
    : { PHOTO_LIMIT_BYTES: 2_000_000 } })
  const queries = ledgerQueries()
  let receiptOptions
  let result = { data: row }
  vm.runInNewContext(compile('../src/features/documents/IncomeDocumentImport.tsx'), { exports: components, require: (name) => {
    if (name === 'react') return { useState: (initial) => [initial === null ? { id: row.id, month: '2026-09' } : initial, () => {}] }
    if (name === 'react-router-dom') return { Link: ({ to, children }) => React.createElement('a', { href: to }, children) }
    if (name === '@tanstack/react-query') return { useQuery: (config) => {
      receiptOptions = config
      assert.deepEqual([...config.queryKey], ['ledger', '1', 'session', 'income-document', row.id])
      return result
    } }
    if (name === '@/components/ui') return { Button: ({ children }) => React.createElement('button', null, children) }
    if (name === '@/features/auth') return { useAuthStore: (select) => select({ user: { id: '1' }, sessionKey: 'session' }) }
    if (name === '@/features/life/ledgerQueries') return queries
    if (name === '@/features/life/useBillingTimeZone') return { useBillingTimeZone: () => ({}) }
    if (name === '@/lib/date') return { won: (value) => `${value}원` }
    if (name === './api') return api
    if (name.startsWith('@/') || name.startsWith('./')) return { default: {} }
    return require(name)
  } })
  const receipt = () => renderToStaticMarkup(components.AiIncomeDocumentImport({ startOpen: false }))
  assert.match(receipt(), /2026-10 고정 수입/)
  assert.match(receipt(), /my\/budget\/income\?month=2026-10#income-document-42/)
  assert.match(receipt(), /17000원/)
  const client = new QueryClient()
  try {
    assert.deepEqual(await client.fetchQuery(receiptOptions), row)
    assert.equal(calls.length, 1)
    assert.equal(calls[0][0], '/documents/incomes/42')
    assert.deepEqual(Object.keys(calls[0][1]), ['signal'])
  } finally { client.clear() }
  result = { data: row, isError: true, error: new AxiosError('삭제', undefined, undefined, undefined, { status: 404 }) }
  assert.match(receipt(), /등록한 수입 내역을 찾을 수 없어요/)
  assert.doesNotMatch(receipt(), /income-document-42|17000원/)
  result = { isError: true, error: new Error('연결 실패') }
  assert.match(receipt(), /다시 조회/)
})

test('두 화면의 기타 지출 조회가 요청과 최신 응답을 공유한다', async () => {
  let requests = 0
  const { ledgerSpendOptions } = ledgerQueries(async () => { requests++; return [] })
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })
  const home = ledgerSpendOptions('1', 'session', '2026-11', 'Asia/Seoul', true)
  const ledger = ledgerSpendOptions('1', 'session', '2026-11', 'Asia/Seoul', true)
  try {
    await Promise.all([client.fetchQuery(home), client.fetchQuery(ledger)])
    const observer = new QueryObserver(client, ledger)
    const stop = observer.subscribe(() => {})
    try {
      assert.deepEqual(observer.getCurrentResult().data, [])
      assert.equal(requests, 1)
    } finally { stop() }
  } finally { client.clear() }
})

test('기타 지출 날짜를 옮기면 해당 회원·세션에서 이동 전후 월의 모든 시간대 캐시만 갱신한다', async () => {
  const { ledgerSpendOptions, invalidateLedgerSpendMonths } = ledgerQueries()
  const client = new QueryClient()
  const key = (month, zone = 'Asia/Seoul', session = 'session', owner = '1') => ledgerSpendOptions(owner, session, month, zone, true).queryKey
  const affected = [key('2026-10'), key('2026-11'), key('2026-11', 'UTC')]
  const unaffected = [key('2026-09'), key('2026-11', 'UTC', 'other-session'), key('2026-11', 'UTC', 'session', '2'), ['ledger', '1', 'session', 'income', 'fixed', 'Asia/Seoul', '2026-11']]
  try {
    for (const queryKey of [...affected, ...unaffected]) client.setQueryData(queryKey, [])
    await invalidateLedgerSpendMonths(client, '1', 'session', '2026-10-23', '2026-11-02')
    for (const queryKey of affected) assert.equal(client.getQueryState(queryKey).isInvalidated, true)
    for (const queryKey of unaffected) assert.equal(client.getQueryState(queryKey).isInvalidated, false)
  } finally { client.clear() }
})

function view(result = {}, user = '1', kind = 'spend', { incomeType, draft, client, ledgerApi, category = '식비', confirm = () => true } = {}) {
  const exports = {}, options = [], buttons = [], navigations = [], submits = [], toasts = [], chosen = [], confirmations = []
  // 실제 모듈을 같은 가짜 의존성으로 불러옴 (분석 · 날짜별 목록 · 화면 배치)
  const real = {
    '../breakdown': '../src/features/life/breakdown.ts',
    './CategoryBreakdown': '../src/features/life/components/CategoryBreakdown.tsx',
    '../ledgerSummary': '../src/features/life/ledgerSummary.ts',
    '../monthlyPeriod': '../src/features/life/monthlyPeriod.ts',
    '../useLedgerSheet': '../src/features/life/useLedgerSheet.ts',
    './LedgerLayout': '../src/features/life/components/LedgerLayout.tsx',
  }
  const track = (create) => (type, props, key) => {
    if (type === 'form' && props.onSubmit) submits.push(props.onSubmit)
    return create(type, props, key)
  }
  const card = ({ title, actions, children }) => React.createElement('section', null, React.createElement('h2', null, title), actions, children)
  const load = (name) => {
    if (name === 'react') return { useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}], useRef: () => ({ current: false }), useEffect() {} }
    if (name === 'react/jsx-runtime') return { ...jsxRuntime, jsx: track(jsxRuntime.jsx), jsxs: track(jsxRuntime.jsxs) }
    if (name === 'react-router-dom') return {
      Link: ({ to, children }) => React.createElement('a', { href: to }, children),
      useLocation: () => ({ search: '', hash: '' }),
      useNavigate: () => (to) => navigations.push(to),
    }
    if (name === '@tanstack/react-query') return {
      useQuery: (config) => { options.push(config); return { ...result, refetch() {} } },
      useQueryClient: () => client ?? { invalidateQueries() {} },
    }
    if (name === '@/features/auth') return { useAuthStore: (selector) => selector({ user: user ? { id: user } : null, sessionKey: user ? 'session' : null }) }
    if (name === '@/features/documents/IncomeDocumentImport') return { SalaryDocumentButton: () => null }
    if (name === '../useSalarySettings') return { useSalarySettings: () => ({}) }
    // 2026-12-05 가계부 리디자인: 고른 달 · 시간대는 가계부 머리(LedgerShell)가 내려 줌
    if (name === '../ledgerMonth') return { useLedgerMonth: () => ({ month: '2026-11', currentMonth: '2026-11', timeZone: 'Asia/Seoul', ready: true, choose: (month) => chosen.push(month) }) }
    if (name === '../ledgerToast') return { showLedgerToast: (text, tone = 'success') => toasts.push({ text, tone }) }
    if (name === './LedgerIcons') return { CategoryIcon: () => null, LedgerIcon: () => null }
    if (name === '@/lib/useMediaQuery') return { useMediaQuery: () => false }
    if (name === '@/lib/cx') return { cx: (...values) => values.filter(Boolean).join(' ') }
    if (name === '../ledgerCategories') return { useLedgerCategorySettings: () => ({ categories: [{ name: category }], loading: false, failed: false }) }
    if (name === './LedgerCategoryDialog') return { LedgerCategoryDialog: () => null }
    if (name === './SalaryMonthNotice') return { SalaryMonthNotice: () => null }
    if (name === './SalaryInfo') return { SalaryInfo: () => null }
    if (name === '../ledgerApi') return ledgerApi ?? {}
    if (name === '../ledgerQueries') return ledgerQueries()
    if (name === '../salaryApi') return { getSalary() {} }
    if (name === '../ledgerMemoNavigation') return { returnedMemoDraft: () => draft, rememberLedgerValues() {}, clearMemoDraft() {} }
    if (name === '@/components/ui') return {
      Card: card,
      Modal: () => null,
      // block 은 진짜 <button> 에 넘기지 않으려고 꺼내기만 함 (_ = 일부러 안 씀)
      Button: ({ children, variant, block: _block, ...props }) => {
        buttons.push({ children, variant, onClick: props.onClick })
        return React.createElement('button', props, children)
      },
      AmountInput: () => React.createElement('input'),
    }
    if (name === '@/lib/date') return { won: (amount) => `${amount}원` }
    if (name === '@/lib/apiClient') return { getErrorMessage: () => '조회 실패' }
    if (name.endsWith('.css')) return { default: {} }
    // 2026-12-02 가계부 세부내역 (도넛 대신): 실제 모듈을 같은 가짜 의존성으로 불러옴
    if (name in real) {
      const mod = {}
      vm.runInNewContext(compile(real[name]), { exports: mod, Date, require: load })
      return mod
    }
    return require(name)
  }
  vm.runInNewContext(compile('../src/features/life/components/ServerMoneyLog.tsx'), { exports, Intl, Date, URLSearchParams, window: { confirm: (message) => { confirmations.push(message); return confirm(message) } }, require: load })
  return { html: () => renderToStaticMarkup(exports.ServerMoneyLog({ kind, incomeType })), options, buttons, navigations, submits, toasts, chosen, confirmations }
}

test('고정 수입 등록 경로를 구분하고 월급 삭제 전에 재등록 방법을 안내한다', async () => {
  for (const [source, label] of [['salary-settings', '수입 정보 자동 등록'], ['direct', '직접 입력'], ['document', '문서 등록'], ['unknown', '경로 확인 불가']]) {
    const row = { id: '1', date: '2026-11-01', cat: '월급', amount: 1200, memo: '', salaryManaged: true, registrationSource: source }
    const ui = view({ data: [row] }, '1', 'income', { incomeType: 'fixed', confirm: () => false })
    assert.match(ui.html(), new RegExp(label))
    await ui.buttons.find((button) => button.children === '기록 삭제').onClick()
    assert.match(ui.confirmations[0], /수입 정보를 다시 저장해도 자동 등록되지/)
    assert.match(ui.confirmations[0], /수입 기록하기 또는 문서 등록/)
  }
  const legacy = view({ data: [{ id: '2', date: '2026-11-01', cat: '급여', amount: 1200, salaryManaged: true }] }, '1', 'income')
  assert.match(legacy.html(), /경로 확인 불가/)
  assert.doesNotMatch(legacy.html(), /수입 정보 자동 등록/)
  const document = view({ data: [{ id: '3', date: '2026-11-01', cat: '연금', amount: 1200, documentImported: true }] }, '1', 'income')
  assert.match(document.html(), /등록 경로: 문서 등록/)
  const spend = view({ data: [{ id: '4', date: '2026-11-01', cat: '식비', amount: 1200 }] })
  assert.doesNotMatch(spend.html(), /등록 경로/)
})

test('서버 월별 기록의 합계·설정 메뉴와 입력 폼을 표시한다', () => {
  const ui = view({ data: [{ id: '1', date: '2026-11-19', cat: '식비', amount: 1200, memo: '점심' }], isPending: false })
  const html = ui.html()
  assert.match(html, /1200원/)
  assert.match(html, /1건/)
  assert.match(html, /기록 설정/)
  assert.match(html, /수정/)
  assert.match(html, /기록 삭제/)
  // 2026-12-05: 날짜별 묶음 머리 · 메모를 이름으로 · 지출은 − 금액
  assert.match(html, /11월 19일 목요일/)
  assert.match(html, />점심</)
  assert.match(html, /−1200원/)
  assert.match(html, /카테고리 관리/)
  assert.deepEqual(Array.from(ui.options[0].queryKey), ['ledger', '1', 'session', 'spend', '2026-11', 'Asia/Seoul'])
})

test('조회 실패를 빈 기록으로 숨기지 않고 비로그인 조회를 막는다', () => {
  const failed = view({ isError: true, isPending: false })
  assert.match(failed.html(), /조회 실패/)
  assert.doesNotMatch(failed.html(), /이 달에는 기록이 없어요/)
  const anonymous = view({}, null)
  assert.match(anonymous.html(), /로그인 후/)
  assert.equal(anonymous.options[0].enabled, false)
})

test('자동 월급 줄은 수정·삭제를 제공하고 수입 정보 진입은 하나만 보인다', () => {
  const ui = view({ data: [{ id: '1', date: '2026-11-01', cat: '월급', amount: 2500000, memo: '', salaryManaged: true }], isPending: false }, '1', 'income')
  const html = ui.html()
  assert.ok(ui.buttons.find((button) => button.children === '수정'))
  assert.equal([...html.matchAll(/<button[^>]*>수입 정보<\/button>/g)].length, 1)
  assert.doesNotMatch(html, /수입 정보 설정|>월급 기록 방식<|수입 문서 가져오기/)
  assert.doesNotMatch(html, /href="\/my\/settings\?section=income/)
  assert.match(html, /기록 삭제/)
})

test('지난달 월급에는 수정 대신 마감 안내를 표시한다', () => {
  const ui = view({ data: [{ id: '1', date: '2026-10-01', cat: '월급', amount: 2500000, salaryManaged: true }] }, '1', 'income')
  assert.match(ui.html(), /마감된 월급 · 수정 불가/)
  assert.equal(ui.buttons.find((button) => button.children === '수정'), undefined)
})

test('급여 기록이 없어도 고정 수입에서 수입 정보 모달을 열 수 있다', () => {
  const empty = { data: [], isPending: false }
  assert.match(view(empty, '1', 'income').html(), /<button[^>]*>수입 정보</)
  assert.doesNotMatch(view(empty).html(), /<button[^>]*>수입 정보</)
})

test('기존에 직접 등록한 고정 월급도 수정하고 수입 정보 설정으로 연결한다', () => {
  const ui = view({ data: [{ id: '1', date: '2026-11-01', cat: '월급', amount: 2500000, memo: '', salaryManaged: false }] }, '1', 'income')
  const html = ui.html()
  assert.ok(ui.buttons.find((button) => button.children === '수정'))
  assert.match(html, /<button[^>]*>수입 정보</)
  assert.match(html, /기록 삭제/)
})

test('다른 달로 수입을 옮기면 같은 세션의 해당 유형·두 달과 집계 범위가 겹치는 합계만 재조회한다', async () => {
  const { ledgerIncomeOptions, incomeSummaryOptions, ledgerSpendOptions, salarySettingsKey } = ledgerQueries()
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  const requests = [], subscriptions = []
  const month = (value, zone = 'Asia/Seoul', incomeType = 'other', session = 'session', owner = '1') =>
    ledgerIncomeOptions(owner, session, incomeType, value, zone, true).queryKey
  const summary = (value, zone = 'Asia/Seoul', session = 'session', owner = '1') =>
    incomeSummaryOptions(owner, session, zone, value, true).queryKey
  const affected = [month('2025-12'), month('2026-01', 'UTC'), summary('2026-11'), summary('2026-12', 'UTC')]
  const inactive = month('2026-01')
  const unaffected = [
    month('2026-02'), month('2026-01', 'UTC', 'fixed'), month('2026-01', 'UTC', 'other', 'old-session'),
    summary('2025-11'), summary('2027-01'), summary('2026-11', 'UTC', 'old-session'), summary('2026-11', 'UTC', 'session', '2'),
    ledgerSpendOptions('1', 'session', '2026-01', 'UTC', true).queryKey, salarySettingsKey('1', 'session'),
  ]
  const row = { id: '42', date: '2025-12-31', cat: '식비', amount: 1200, memo: '' }
  const saves = []
  try {
    client.setQueryData(inactive, [])
    for (const queryKey of [...affected, ...unaffected]) {
      client.setQueryData(queryKey, [])
      const observer = new QueryObserver(client, {
        queryKey, staleTime: Infinity,
        queryFn: async () => { requests.push([...queryKey]); return [] },
      })
      subscriptions.push(observer.subscribe(() => {}))
    }
    const ui = view({ data: [row], isPending: false }, '1', 'income', {
      incomeType: 'other', client, draft: { row, recordId: row.id, values: { date: '2026-01-01', amount: '1300' } },
      ledgerApi: { saveLedger: async (...args) => saves.push(args) },
    })
    ui.html()
    await ui.submits[0]({ preventDefault() {} })
    assert.equal(saves.length, 1)
    assert.equal(saves[0][2].incomeType, 'other')
    assert.equal(saves[0][3], row.id)
    // 저장한 날짜의 달로 머리의 월 선택을 옮김
    assert.deepEqual(ui.chosen, ['2026-01'])
    assert.deepEqual(new Set(requests.map((key) => JSON.stringify(key))), new Set(affected.map((key) => JSON.stringify(key))))
    assert.equal(requests.length, affected.length)
    assert.equal(client.getQueryState(inactive).isInvalidated, true)
    for (const key of unaffected) assert.equal(client.getQueryState(key).isInvalidated, false)
  } finally {
    subscriptions.forEach((unsubscribe) => unsubscribe())
    client.clear()
  }
})

test('일반 수입을 등록하거나 삭제하면 그 달과 합계만 무효화하고 실패하면 모두 유지한다', async () => {
  const { ledgerIncomeOptions, incomeSummaryOptions, salarySettingsKey } = ledgerQueries()
  const row = { id: '42', date: '2026-11-01', cat: '식비', amount: 1200, memo: '' }
  const affected = [
    ledgerIncomeOptions('1', 'session', 'fixed', '2026-11', 'Asia/Seoul', true).queryKey,
    incomeSummaryOptions('1', 'session', 'Asia/Seoul', '2026-11', true).queryKey,
  ]
  const unaffected = [
    ledgerIncomeOptions('1', 'session', 'fixed', '2026-10', 'Asia/Seoul', true).queryKey,
    salarySettingsKey('1', 'session'),
  ]
  for (const remove of [false, true]) {
    for (const fails of [false, true]) {
      const client = new QueryClient()
      const calls = []
      const mutate = async (...args) => {
        calls.push(args)
        if (fails) throw new Error('요청 실패')
      }
      try {
        for (const key of [...affected, ...unaffected]) client.setQueryData(key, [])
        const ui = view({ data: [row], isPending: false }, '1', 'income', {
          client, draft: { values: { date: row.date, amount: '1200' } },
          ledgerApi: { saveLedger: mutate, deleteLedger: mutate },
        })
        ui.html()
        if (remove) await ui.buttons.find((button) => button.children === '기록 삭제').onClick()
        else await ui.submits[0]({ preventDefault() {} })
        assert.equal(calls.length, 1)
        if (remove) assert.deepEqual(calls[0], ['income', row.id])
        else assert.equal(calls[0][3], undefined)
        for (const key of affected) assert.equal(client.getQueryState(key).isInvalidated, !fails)
        assert.equal(ui.toasts.at(-1)?.tone, fails ? 'error' : 'success')
        for (const key of unaffected) assert.equal(client.getQueryState(key).isInvalidated, false)
      } finally { client.clear() }
    }
  }
})

test('가계부 월급 등록·삭제는 해당 월 기록·안내와 합계만 무효화한다', async () => {
  const { ledgerIncomeOptions, incomeSummaryOptions, ledgerSpendOptions, salarySettingsKey, salaryMonthOptions } = ledgerQueries()
  const row = { id: '42', date: '2026-11-01', cat: '월급', amount: 1200, memo: '', salaryManaged: true }
  const previousMonth = ledgerIncomeOptions('1', 'session', 'fixed', '2026-10', 'Asia/Seoul', true).queryKey
  const affected = [
    ledgerIncomeOptions('1', 'session', 'fixed', '2026-11', 'Asia/Seoul', true).queryKey,
    incomeSummaryOptions('1', 'session', 'Asia/Seoul', '2026-11', true).queryKey,
    ...['Asia/Seoul', 'UTC'].map((zone) => salaryMonthOptions('1', 'session', '2026-11', zone, '2026-12').queryKey),
  ]
  const unaffected = [
    previousMonth, salarySettingsKey('1', 'session'),
    salaryMonthOptions('1', 'session', '2026-10', 'Asia/Seoul', '2026-12').queryKey,
    ledgerIncomeOptions('1', 'session', 'other', '2026-11', 'Asia/Seoul', true).queryKey,
    ledgerSpendOptions('1', 'session', '2026-11', 'Asia/Seoul', true).queryKey,
    salarySettingsKey('1', 'old-session'), salarySettingsKey('2', 'session'),
  ]
  for (const remove of [false, true]) {
    const client = new QueryClient()
    const calls = []
    const mutate = async (...args) => { calls.push(args) }
    try {
      for (const key of [...affected, ...unaffected]) client.setQueryData(key, [])
      const ui = view({ data: [row], isPending: false }, '1', 'income', {
        client, draft: { values: { date: row.date, amount: '1200' } }, category: '월급',
        ledgerApi: { saveLedger: mutate, deleteLedger: mutate },
      })
      ui.html()
      if (remove) await ui.buttons.find((button) => button.children === '기록 삭제').onClick()
      else await ui.submits[0]({ preventDefault() {} })
      assert.equal(calls.length, 1)
      for (const key of affected) assert.equal(client.getQueryState(key).isInvalidated, true)
      for (const key of unaffected) assert.equal(client.getQueryState(key).isInvalidated, false)
    } finally { client.clear() }
  }
})

test('문서 수입을 수정·삭제하면 해당 회원과 세션의 수입 한 건 캐시도 갱신한다', async () => {
  const { incomeDocumentReceiptKey } = ledgerQueries()
  const row = { id: '42', date: '2026-11-01', cat: '연금', amount: 1200, memo: '', documentImported: true }
  const receipt = (owner = '1', session = 'session', id = row.id) => incomeDocumentReceiptKey(owner, session, id)
  const unaffected = [receipt('2'), receipt('1', 'other-session'), receipt('1', 'session', '43')]
  for (const remove of [false, true]) {
    for (const fails of [false, true]) {
      const client = new QueryClient()
      const mutate = async () => { if (fails) throw new Error('요청 실패') }
      try {
        for (const key of [receipt(), ...unaffected]) client.setQueryData(key, row)
        const ui = view({ data: [row], isPending: false }, '1', 'income', {
          client, draft: { row, recordId: row.id, values: { date: '2026-10-01', amount: '1600' } }, category: '연금',
          ledgerApi: { saveLedger: mutate, deleteLedger: mutate },
        })
        ui.html()
        if (remove) await ui.buttons.find((button) => button.children === '기록 삭제').onClick()
        else await ui.submits[0]({ preventDefault() {} })
        assert.equal(client.getQueryState(receipt()).isInvalidated, !fails)
        for (const key of unaffected) assert.equal(client.getQueryState(key).isInvalidated, false)
      } finally { client.clear() }
    }
  }
})
