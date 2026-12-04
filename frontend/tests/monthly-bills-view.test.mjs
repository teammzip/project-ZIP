import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { queryOptions } from '@tanstack/react-query'

const require = createRequire(import.meta.url)
const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
const period = {}
vm.runInNewContext(compile('../src/features/life/monthlyPeriod.ts'), { exports: period, Date, Intl })
const ledgerQueries = {}
vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), {
  exports: ledgerQueries, require: (name) => name === '@tanstack/react-query' ? { queryOptions } : {},
})

function setup(search = new URLSearchParams()) {
  let selection = null, currentMonth = '2026-05', queryOptions, clockZone = 'Asia/Seoul'
  let resolution = { choice: { timeZone: 'Asia/Seoul', source: 'address' }, resolving: false }
  let result = { data: undefined, isPending: true }, menuOpen = false
  const exports = {}
  const card = ({ title, actions, children }) => React.createElement('section', null, React.createElement('h2', null, title), actions, children)
  const load = (name) => {
    if (name === 'react') return { useState: (initial) => initial === false ? [menuOpen, (value) => { menuOpen = value }] : [selection, (value) => { selection = value }] }
    if (name === 'react-router-dom') return { useSearchParams: () => [search, (value) => { search = value }] }
    if (name === '@tanstack/react-query') return { useQuery: (options) => { queryOptions = options; return { ...result, refetch: () => {} } } }
    if (name === '@/features/auth') return { useAuthStore: (selector) => selector({ user: { id: 'a' }, sessionKey: 'test-session' }) }
    if (name === '@/features/documents/BillDocumentImport') return { BillDocumentImport: () => React.createElement('button', null, '고지서 가져오기') }
    if (name === '@/features/loan') return { LoanInterestCard: () => React.createElement('p', null, '전세 대출 이자 설정') }
    if (name === '../useLocalMonth') return { useLocalMonth: () => ({ currentMonth, timeZone: clockZone }) }
    if (name === '../useBillingTimeZone') return { useBillingTimeZone: () => resolution }
    if (name === '../monthlyPeriod') return period
    if (name === '../ledgerMemoNavigation') return { returnedMemoDraft: () => undefined }
    if (name === '../ledgerQueries') return ledgerQueries
    if (name === './MonthlyBillEditor') return { MonthlyBillEditor: () => null }
    if (name === './MonthlyBillActions') return { MonthlyBillActions: () => null }
    if (name === './MyInfo') return { LifeInfoForm: () => null }
    if (name === '@/components/ui') return { Card: card, Modal: () => null, Button: ({ children, ...props }) => React.createElement('button', props, children) }
    if (name === '@/lib/apiClient') return { getErrorMessage: () => '조회 실패' }
    if (name === '@/lib/date') return { won: (amount) => amount.toLocaleString('ko-KR') + '원' }
    if (name.endsWith('.css')) return { default: {} }
    // 2026-12-02 가계부 세부내역 (도넛 대신): 실제 모듈을 같은 가짜 의존성으로 불러옴
    if (name === '../breakdown' || name === './CategoryBreakdown') {
      const mod = {}
      vm.runInNewContext(compile(name === '../breakdown' ? '../src/features/life/breakdown.ts' : '../src/features/life/components/CategoryBreakdown.tsx'), { exports: mod, require: load })
      return mod
    }
    return require(name)
  }
  vm.runInNewContext(compile('../src/features/life/components/MonthlyFixedExpense.tsx'), { exports, URLSearchParams, require: load })
  const tree = () => exports.MonthlyFixedExpense()
  const picker = () => {
    const [, summary] = tree().props.children[0].props.children
    return summary.props.actions.props.children
  }
  const rowMenu = () => {
    const find = (node) => {
      if (Array.isArray(node)) return node.map(find).find(Boolean)
      if (!node?.props) return undefined
      return node.type?.name === 'MonthlyBillMenu' ? node : find(node.props.children)
    }
    const menu = find(tree())
    return menu.type(menu.props)
  }
  return { picker, tree, rowMenu, options: () => { tree(); return queryOptions }, setMonth: (value) => { currentMonth = value },
    result: (value) => { result = value }, resolution: (value) => { resolution = value }, zone: (value) => { clockZone = value }, html: () => renderToStaticMarkup(tree()) }
}
test('현재 월을 보고 있으면 새달로 전환하고 과거 선택은 유지한다', () => {
  const s = setup()
  assert.equal(s.picker().props.value, '2026-05')
  assert.equal(s.picker().props.max, '2026-05')
  s.setMonth('2026-06')
  assert.equal(s.picker().props.value, '2026-06')
  s.picker().props.onChange({ target: { value: '2026-04' } })
  s.setMonth('2026-07')
  assert.equal(s.picker().props.value, '2026-04')
  assert.equal(s.options().refetchInterval, false)
  s.picker().props.onChange({ target: { value: '2026-08' } })
  assert.equal(s.picker().props.value, '2026-04')
})
test('조회는 회원·세션·시간대·월로 구분하고 현재 월은 갱신한다', () => {
  const s = setup(), key = s.options().queryKey
  assert.equal(key.at(-2), 'Asia/Seoul')
  assert.equal(key.at(-1), '2026-05')
  assert.equal(s.options().refetchInterval, 60000)
  assert.equal(s.options().enabled, true)
})
test('월세 알림이 지정한 과거 월을 열고 조회 월을 직접 바꿀 수 있다', () => {
  const s = setup(new URLSearchParams('month=2026-03'))
  assert.equal(s.options().queryKey.at(-1), '2026-03')
  s.picker().props.onChange({ target: { value: '2026-04' } })
  assert.equal(s.options().queryKey.at(-1), '2026-04')
})
test('고정 지출은 요약 목록과 기록 폼으로 나뉘고 월별 조회라는 화면명을 쓰지 않는다', () => {
  const html = setup().html()
  assert.ok(html.includes('5월 고정 지출'))
  assert.ok(html.includes('고정 지출 기록하기'))
  assert.ok(!html.includes('고정 지출 월별 조회'))
  assert.ok(!html.includes('type="file"'))
})
test('미납·예정을 합계에 포함하고 로딩·실패·빈 목록을 구분한다', () => {
  const s = setup()
  assert.ok(s.html().includes('불러오는 중'))
  s.result({ isError: true, error: new Error() })
  assert.ok(s.html().includes('조회 실패'))
  const data = { month: '2026-05', timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-01T12:34:56+09:00', queriedAt: '2026-05-01T12:34:56+09:00', items: [] }
  s.result({ data })
  assert.ok(s.html().includes('첫 고정 지출을 기록해 보세요'))
  data.items = [{ id: '9007199254740993', name: '예정전기', tag: '공과금', amount: 40000, paid: false, snapshot: false, active: true },
    { id: '2', name: '납부통신', tag: '통신', amount: 30000, paid: true, paidAt: '2026-05-01T10:00:00+09:00', snapshot: true, active: true }]
  const html = s.html()
  for (const text of ['70,000원', '30,000원', '40,000원', '미납·예정', '납부 완료', '조회 시각']) assert.ok(html.includes(text))
})
test('우선순위 시간대가 확정되고 월 계산이 맞춰지기 전에는 조회하지 않는다', () => {
  const s = setup()
  s.resolution({ choice: undefined, resolving: true })
  assert.equal(s.options().enabled, false)
  assert.ok(s.html().includes('등록 주소와 현재 위치의 시간대를 확인'))
  s.resolution({ choice: { timeZone: 'America/New_York', source: 'location' }, resolving: false })
  assert.equal(s.options().enabled, false)
  s.zone('America/New_York')
  assert.equal(s.options().enabled, true)
  assert.ok(s.html().includes('선택한 월을 불러오는 중'))
})


test('서버 계약 항목을 합계에 포함하고 계약 형태와 내 집 정보 안내를 표시한다', () => {
  const s = setup()
  s.result({ data: { contractKind: 'monthly', month: '2026-05', timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00', items: [], housingItems: [{ id: 'rent:2026-05', name: '월세', tag: '월세', amount: 550000, paid: false, active: true, snapshot: false, dueDate: '2026-05-31', memo: '계약 기준 예정 금액', source: 'rent' }] } })
  assert.ok(s.html().includes('월세 계약'))
  assert.ok(!s.html().includes('전세 대출 이자 설정'))
  assert.ok(s.html().includes('550,000원'))
  assert.ok(s.html().includes('내 집 정보에서 수정'))
  assert.ok(s.html().includes('href="/my/settings?sheet=home"'))
  s.result({ data: { contractKind: 'jeonse', timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00', items: [], housingItems: [] } })
  const html = s.html()
  assert.ok(html.includes('전세 계약'))
  assert.match(html, /전세 대출 이자 설정.*5월 고정 지출/)
  assert.ok(!html.includes('550,000원'))
})

test('계약 기간 밖이면 제외 사유와 실제 계약 기간을 표시한다', () => {
  const s = setup()
  const data = { contractKind: 'monthly', contractPeriod: { from: '2026-01', through: '2026-04', outside: true }, items: [], housingItems: [], timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00' }
  s.result({ data })
  assert.ok(s.html().includes('자동 등록 대상에서 제외'))
  assert.ok(s.html().includes('2026-01'))
  assert.ok(s.html().includes('2026-04'))
  s.result({ data: { ...data, contractPeriod: { ...data.contractPeriod, outside: false } } })
  assert.ok(!s.html().includes('자동 등록 대상에서 제외'))
  assert.ok(s.html().includes('등록된 계약 기간 2026-01 ~ 2026-04'))
})

test('월세와 계약 관리비는 납부 상태를 표시하고 실제 납부 시각은 숨긴다', () => {
  const s = setup()
  const common = { active: true, snapshot: true, dueDate: '2026-05-15' }
  s.result({ data: { contractKind: 'monthly', timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00',
    periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00',
    housingItems: [{ ...common, id: 'rent:2026-05', name: '월세', tag: '월세', amount: 550000, paid: false, snapshot: false }],
    items: [{ ...common, id: '20', name: '계약 관리비', tag: '관리비', amount: 50000, paid: true, paidAt: '2026-05-12T10:30:00+09:00', homeManaged: true }] } })
  const html = s.html()
  assert.ok(html.includes('600,000원'))
  assert.ok(html.includes('미납 · 납부 기한'))
  assert.ok(html.includes('납부 완료 · 납부 기한'))
  assert.ok(!html.includes('납부: '))
  assert.ok(html.includes('계약 관리비 수정'))
})

test('수동 관리비와 비활성 계약 관리비에는 계약 수정 진입점을 표시하지 않는다', () => {
  const s = setup()
  const fee = { id: '20', name: '관리비', tag: '관리비', amount: 50000, paid: false, snapshot: true, active: true }
  const data = { contractKind: 'monthly', timeZone: 'Asia/Seoul', housingItems: [], periodFrom: '2026-05-01T00:00:00+09:00',
    periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00' }
  s.result({ data: { ...data, items: [fee] } })
  assert.ok(!s.html().includes('계약 관리비 수정'))
  s.result({ data: { ...data, items: [{ ...fee, active: false, homeManaged: true }] } })
  assert.ok(!s.html().includes('계약 관리비 수정'))
})

test('계약 기간 밖이면 직접 등록을 제공하지 않고 납부 완료는 수정하지 않는다', () => {
  const s = setup()
  const data = { contractPeriod: { from: '2026-01', through: '2026-04', outside: true }, items: [], housingItems: [], timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00' }
  s.result({ data })
  assert.ok(s.html().includes('현재 날짜와 조회 월이 모두 계약 기간 안이어야'))
  s.result({ data: { ...data, contractPeriod: { ...data.contractPeriod, outside: false }, items: [{ id: 'paid', name: '납부통신', tag: '통신', amount: 30000, paid: true, paidAt: null, snapshot: true, active: true }] } })
  assert.ok(s.html().includes('납부 완료 · 수정 불가'))
})

test('조회 월이 계약 안이어도 현재 날짜가 계약 밖이면 등록과 수정을 차단한다', () => {
  const s = setup()
  s.result({ data: { contractPeriod: { from: '2026-01', through: '2026-04', outside: false, currentOutside: true },
    items: [{ id: 'unpaid', name: '전기', tag: '공과금', amount: 30000, paid: false, snapshot: true, active: true }], housingItems: [],
    timeZone: 'Asia/Seoul', periodFrom: '2026-04-01T00:00:00+09:00', periodThrough: '2026-04-30T23:59:59+09:00', queriedAt: '2026-05-18T00:00:00+09:00' } })
  assert.ok(s.html().includes('현재 날짜가 계약 기간 밖이므로 고정 지출을 직접 등록하거나 수정할 수 없어요'))
  assert.ok(s.html().includes('계약 기간 밖 · 수정 불가'))
})

test('행 설정 메뉴의 펼침 상태를 등록·수정과 해지 폼에 전달한다', () => {
  const s = setup()
  s.result({ data: { timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00',
    periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00',
    items: [{ id: '1', name: '전기', tag: '공과금', amount: 30000, snapshot: true, active: true }] } })
  const menu = s.rowMenu()
  const forms = menu.props.children[1].props.children.filter((item) => item?.props?.bill)
  for (const { props } of forms) {
    assert.equal(props.owner, s.options().queryKey[1])
    assert.equal(props.sessionKey, s.options().queryKey[2])
  }
  const scopes = () => s.rowMenu().props.children[1].props.children
    .filter((item) => item?.props?.bill)
    .map((item) => item.props.menuOpen)
  assert.deepEqual(Array.from(scopes()), [false, false])
  menu.props.onToggle({ currentTarget: { open: true } })
  assert.deepEqual(Array.from(scopes()), [true, true])
  menu.props.onToggle({ currentTarget: { open: false } })
  assert.deepEqual(Array.from(scopes()), [false, false])
})
