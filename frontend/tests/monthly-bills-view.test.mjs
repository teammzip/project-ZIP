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

const summary = {}
vm.runInNewContext(compile('../src/features/life/ledgerSummary.ts'), { exports: summary, Date })

// 2026-12-05 가계부 리디자인: 고른 달 · 시간대 · 조회 가능 여부는 가계부 머리(LedgerShell)가 내려 줌.
// 여기서는 그 값을 직접 바꿔 가며 고정 지출 화면이 따르는지 확인 (월 고르기 규칙 자체는 ledger-summary.test.mjs)
function setup() {
  const clock = { month: '2026-05', currentMonth: '2026-05', timeZone: 'Asia/Seoul', ready: true, choice: { timeZone: 'Asia/Seoul', source: 'address' }, chosen: [] }
  let queryOptions
  let result = { data: undefined, isPending: true }, menuOpen = false
  let auth = { user: { id: 'a' }, sessionKey: 'test-session' }
  const exports = {}
  const card = ({ title, actions, children }) => React.createElement('section', null, React.createElement('h2', null, title), actions, children)
  const real = {
    '../billNavigation': '../src/features/life/billNavigation.ts',
    '../breakdown': '../src/features/life/breakdown.ts',
    './CategoryBreakdown': '../src/features/life/components/CategoryBreakdown.tsx',
    './LedgerLayout': '../src/features/life/components/LedgerLayout.tsx',
  }
  const load = (name) => {
    if (name === 'react') return { useEffect() {}, useState: (initial) => initial === false ? [menuOpen, (value) => { menuOpen = value }] : [typeof initial === 'function' ? initial() : initial, () => {}] }
    if (name === 'react-router-dom') return { useLocation: () => ({ hash: '', search: '' }) }
    if (name === '@tanstack/react-query') return { useQuery: (options) => { queryOptions = options; return { ...result, refetch: () => {} } } }
    if (name === '@/features/auth') return { useAuthStore: (selector) => selector(auth) }
    if (name === '@/features/documents/BillDocumentImport') return { BillDocumentImport: ({ canImport, onRegistered }) => canImport ? React.createElement('button', { onClick: () => onRegistered('2026-03') }, '고지서 가져오기') : null }
    if (name === '@/features/documents/ReportDocumentImport') return { BillReportEditor: () => null }
    if (name === '@/features/loan') return { LoanInterestCard: () => React.createElement('p', null, '전세 대출 이자 설정') }
    if (name === '../ledgerMonth') return { useLedgerMonth: () => ({ ...clock, choose: (month) => clock.chosen.push(month) }) }
    if (name === '../ledgerSummary') return summary
    if (name === '../monthlyPeriod') return period
    if (name === '../ledgerMemoNavigation') return { returnedMemoDraft: () => undefined }
    if (name === '../ledgerQueries') return ledgerQueries
    if (name === './MonthlyBillEditor') return { MonthlyBillEditor: ({ bill }) => bill ? null : React.createElement('form', { 'aria-label': '고정 지출 직접 등록' }) }
    if (name === './MonthlyBillActions') return { MonthlyBillActions: () => null }
    if (name === './MyInfo') return { LifeInfoForm: () => null }
    if (name === './LedgerIcons') return { CategoryIcon: () => null, LedgerIcon: () => null }
    if (name === '@/components/ui') return { Card: card, Modal: () => null, Button: ({ children, ...props }) => React.createElement('button', props, children) }
    if (name === '@/lib/apiClient') return { getErrorMessage: () => '조회 실패' }
    if (name === '@/lib/date') return { won: (amount) => amount.toLocaleString('ko-KR') + '원' }
    if (name === '@/lib/useMediaQuery') return { useMediaQuery: () => false }
    if (name === '@/lib/cx') return { cx: (...values) => values.filter(Boolean).join(' ') }
    if (name.endsWith('.css')) return { default: {} }
    if (name in real) {
      const mod = {}
      vm.runInNewContext(compile(real[name]), { exports: mod, Date, require: load })
      return mod
    }
    return require(name)
  }
  vm.runInNewContext(compile('../src/features/life/components/MonthlyFixedExpense.tsx'), { exports, URLSearchParams, require: load })
  const tree = () => exports.MonthlyFixedExpense()
  // LedgerSplit 의 분석 · 폼 · 목록 칸(props)까지 훑어서 행 설정 메뉴를 찾음
  const find = (node, match) => {
    if (Array.isArray(node)) return node.map((item) => find(item, match)).find(Boolean)
    if (!node?.props) return undefined
    if (match(node)) return node
    return [node.props.children, node.props.analysis, node.props.form, node.props.before].map((item) => find(item, match)).find(Boolean)
  }
  const rowMenu = () => {
    const menu = find(tree(), (node) => node.type?.name === 'MonthlyBillMenu')
    return menu.type(menu.props)
  }
  return { tree, rowMenu, find, clock, options: () => { tree(); return queryOptions },
    result: (value) => { result = value }, signOut: () => { auth = { user: null, sessionKey: null } }, html: () => renderToStaticMarkup(tree()) }
}
test('조회는 회원·세션·시간대·고른 달로 구분하고 이번 달만 1분마다 갱신한다', () => {
  const s = setup(), key = s.options().queryKey
  assert.equal(key.at(-2), 'Asia/Seoul')
  assert.equal(key.at(-1), '2026-05')
  assert.equal(s.options().refetchInterval, 60000)
  assert.equal(s.options().enabled, true)
  s.clock.month = '2026-03'
  assert.equal(s.options().queryKey.at(-1), '2026-03')
  assert.equal(s.options().refetchInterval, false)
})
test('고지서를 다른 달로 등록하면 머리의 월 선택을 그 달로 옮긴다', () => {
  const s = setup()
  s.result({ data: { timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00', items: [], housingItems: [] } })
  const importer = s.find(s.tree(), (node) => node.type?.name === 'BillDocumentImport')
  importer.props.onRegistered('2026-03')
  assert.deepEqual(s.clock.chosen, ['2026-03'])
})
test('고정 지출은 요약 목록과 기록 폼으로 나뉘고 월별 조회라는 화면명을 쓰지 않는다', () => {
  const html = setup().html()
  assert.ok(html.includes('5월 고정 지출'))
  assert.ok(html.includes('고정 지출 기록'))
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
  s.clock.ready = false
  assert.equal(s.options().enabled, false)
  assert.ok(s.html().includes('등록 주소와 현재 위치의 시간대를 확인'))
  s.clock.ready = true
  assert.equal(s.options().enabled, true)
  assert.ok(s.html().includes('선택한 월을 불러오는 중'))
})

test('계약 제한 안내와 등록 기능은 조회 상태에 맞춰 표시한다', () => {
  const s = setup()
  const contractNote = '현재 날짜와 조회 월이 모두 계약 기간 안이어야'
  const registration = /고지서 가져오기|고정 지출 직접 등록/
  const checkUnavailable = (message) => {
    const html = s.html()
    assert.ok(html.includes(message))
    assert.ok(!html.includes(contractNote))
    assert.doesNotMatch(html, registration)
  }
  checkUnavailable('선택한 월을 불러오는 중')
  s.clock.ready = false
  checkUnavailable('등록 주소와 현재 위치의 시간대를 확인')
  s.clock.ready = true
  s.result({ isError: true, error: new Error() })
  checkUnavailable('다시 조회')

  const data = { contractPeriod: { from: '2026-01', through: '2026-04', outside: true }, items: [],
    timeZone: 'Asia/Seoul', periodFrom: '2026-05-01T00:00:00+09:00', periodThrough: '2026-05-18T00:00:00+09:00', queriedAt: '2026-05-18T00:00:00+09:00' }
  s.result({ data, isError: true, error: new Error() })
  checkUnavailable('조회 실패')
  s.result({ data })
  assert.ok(s.html().includes(contractNote))
  assert.doesNotMatch(s.html(), registration)
  s.result({ data: { ...data, contractPeriod: { ...data.contractPeriod, outside: false } } })
  assert.ok(!s.html().includes(contractNote))
  assert.ok(s.html().includes('고지서 가져오기'))
  assert.ok(s.html().includes('고정 지출 직접 등록'))
  s.signOut()
  s.result({ isPending: true })
  checkUnavailable('로그인 후 조회해 주세요')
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
  const controls = (node) => {
    if (Array.isArray(node)) return node.flatMap(controls)
    if (!node?.props) return []
    return node.props.bill ? [node.props] : controls(node.props.children)
  }
  const forms = controls(menu)
  for (const props of forms) {
    assert.equal(props.owner, s.options().queryKey[1])
    assert.equal(props.sessionKey, s.options().queryKey[2])
  }
  const scopes = () => controls(s.rowMenu()).map((props) => props.menuOpen)
  assert.deepEqual(Array.from(scopes()), [false, false])
  menu.props.onToggle({ currentTarget: { open: true } })
  assert.deepEqual(Array.from(scopes()), [true, true])
  menu.props.onToggle({ currentTarget: { open: false } })
  assert.deepEqual(Array.from(scopes()), [false, false])
})
