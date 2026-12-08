// 내 정보 "이번 달 수입·지출" 카드가 서버 모드에서 서버 기록을 읽는지 (2026-11-28: 전에는 브라우저 저장값만 읽어 0원)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const calls = []
const exports = {}
vm.runInNewContext(ts.transpileModule(source('../src/features/life/ledgerQueries.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
  exports,
  require: (name) => {
    if (name === '@tanstack/react-query') return { queryOptions: (o) => o }
    if (name === './billsApi') return { getMonthlyBills: async (...a) => calls.push(['bills', ...a.slice(0, 2)]) }
    if (name === './ledgerApi') return { getIncomeSummary: async (...a) => calls.push(['income', a[0]]), getLedger: async () => [] }
    if (name === './salaryApi') return {}
    throw new Error(name)
  },
})

test('수입 합계 · 고정 지출 조회는 홈이 쓰던 캐시 키 그대로 (저장 후 무효화가 카드에도 적용)', async () => {
  const income = exports.incomeSummaryOptions('u1', 's1', 'Asia/Seoul', '2026-11', true)
  assert.deepEqual([...income.queryKey], ['ledger', 'u1', 's1', 'income-summary', 'Asia/Seoul', '2026-11'])
  const bills = exports.monthlyBillsOptions('u1', 's1', 'Asia/Seoul', '2026-11', true)
  assert.deepEqual([...bills.queryKey], ['monthly-bills', 'u1', 's1', 'Asia/Seoul', '2026-11'])
  await income.queryFn({ signal: undefined })
  await bills.queryFn({ signal: undefined })
  assert.deepEqual(calls, [['income', 'Asia/Seoul'], ['bills', '2026-11', 'Asia/Seoul']])
})

test('로그인 · 세션 · 시간대가 준비되지 않으면 조회하지 않음', () => {
  assert.equal(exports.incomeSummaryOptions(undefined, 's1', 'Asia/Seoul', '2026-11', true).enabled, false)
  assert.equal(exports.monthlyBillsOptions('u1', null, 'Asia/Seoul', '2026-11', true).enabled, false)
  assert.equal(exports.monthlyBillsOptions('u1', 's1', 'Asia/Seoul', '2026-11', false).enabled, false)
})

test('내 정보 카드: 서버 모드는 서버 조회 3개(수입 합계 · 고정 지출 · 기타 지출)로 합산, 가짜 모드만 브라우저 저장값', () => {
  const myInfo = source('../src/features/life/components/MyInfo.tsx')
  assert.match(myInfo, /isMockApi \? <LocalBudgetSummaryCard \/> : <ServerBudgetSummaryCard \/>/)
  const server = myInfo.slice(myInfo.indexOf('function ServerBudgetSummaryCard'), myInfo.indexOf('function BudgetSummaryView'))
  assert.match(server, /incomeSummaryOptions\(/)
  assert.match(server, /monthlyBillsOptions\(/)
  assert.match(server, /ledgerSpendOptions\(/)
  assert.doesNotMatch(server, /useLifeStore/)
  const home = source('../src/features/life/components/HomeWidgets.tsx')
  assert.match(home, /useQuery\(incomeSummaryOptions\(/)
  assert.match(home, /useQuery\(monthlyBillsOptions\(/)
})

const payments = {}
vm.runInNewContext(ts.transpileModule(source('../src/features/life/payments.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: payments, require: () => ({}) })

test('공과금 납부 비율: 서버 고정 지출 중 납부한 항목 비율 (반올림, 없으면 0%)', () => {
  const bill = (paid) => ({ paid })
  assert.equal(payments.billPaidRate([]), 0)
  assert.equal(payments.billPaidRate([bill(true), bill(true), bill(false)]), 67)
  assert.equal(payments.billPaidRate([true, true, true, true, true, false, false].map(bill)), 71) // 발표 계정 11월: 7개 중 5개 납부
})

test('내 정보 요약: 공과금 납부는 서버 모드에서 고정 지출 서버 조회를 쓰고, 일정은 동기화된 저장소를 그대로 셈', () => {
  const myInfo = source('../src/features/life/components/MyInfo.tsx')
  assert.match(myInfo, /isMockApi \? <LocalBillPaidRate month=\{month\} \/> : <ServerBillPaidRate \/>/)
  const server = myInfo.slice(myInfo.indexOf('function ServerBillPaidRate'))
  assert.match(server, /monthlyBillsOptions\(/)
  assert.match(server, /billPaidRate\(\[\.\.\.\(query\.data\.housingItems \?\? \[\]\), \.\.\.query\.data\.items\]\)/)
  assert.match(source('../src/features/life/calendarSync.ts'), /write: \(list\) => useLifeStore\.setState\(\{ events: list \}\)/)
})
