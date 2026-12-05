import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { QueryClient, QueryObserver, queryOptions } from '@tanstack/react-query'

const require = createRequire(import.meta.url)
const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const period = {}
vm.runInNewContext(compile('../src/features/life/monthlyPeriod.ts'), { exports: period, Date, Intl })
const ledgerQueries = {}
vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), {
  exports: ledgerQueries, require: (name) => name === '@tanstack/react-query' ? { queryOptions } : {},
})

function editor(bill, { fail = false, confirm = true, resume, client } = {}) {
  const values = [], calls = [], events = [], confirmations = [], toasts = [], exports = {}
  let index = 0, invalidations = 0, menuOpen = true, now = Date.parse('2026-12-04T12:00:00Z')
  const save = (kind) => async (...args) => {
    calls.push({ kind, args })
    if (fail) throw new Error('저장 실패')
    return { name: '전기', amount: 45000, dueDate: '2026-12-05' }
  }
  vm.runInNewContext(compile('../src/features/life/components/MonthlyBillEditor.tsx'), { exports, Date: { now: () => now }, Event,
    window: { confirm: (message) => { confirmations.push(message); return confirm }, dispatchEvent: (event) => events.push(event.type) }, require: (name) => {
    if (name === 'react') return { useEffect() {}, useRef(initial) { const slot = index++; if (!(slot in values)) values[slot] = { current: initial }; return values[slot] }, useState(initial) {
      const slot = index++
      if (!(slot in values)) values[slot] = typeof initial === 'function' ? initial() : initial
      return [values[slot], (value) => { values[slot] = value }]
    } }
    if (name === '@tanstack/react-query') return { useQueryClient: () => ({ invalidateQueries: async (filters) => {
      invalidations++
      await client?.invalidateQueries(filters)
    } }) }
    if (name === '../ledgerQueries') return ledgerQueries
    if (name === '../monthlyPeriod') return period
    if (name === '../useBillFormToday') return { useBillFormToday: (zone, active) => active ? period.dateInZone(now, zone) : undefined }
    if (name === '../billsApi') return { registerMonthlyBill: save('create'), updateMonthlyBill: save('update'), deleteMonthlyBill: save('delete') }
    if (name === '../ledgerMemoNavigation') return { returnedMemoDraft: () => resume, clearMemoDraft() {}, rememberLedgerValues() {}, openLedgerMemo: (...args) => calls.push({ kind: 'memo', args }) }
    if (name === '../ledgerCategories') return { useLedgerCategorySettings: () => ({ categories: [{ name: '공과금' }, { name: '통신' }], loading: false, failed: false }) }
    if (name === './LedgerCategoryDialog') return { LedgerCategoryDialog: () => null }
    // 2026-12-05 가계부 리디자인: 분류 아이콘 · 저장 알림
    if (name === './LedgerIcons') return { CategoryIcon: () => null, LedgerIcon: () => null }
    if (name === '../ledgerToast') return { showLedgerToast: (text, tone) => toasts.push({ text, tone }) }
    if (name === '@/lib/apiClient') return { getErrorMessage: (error) => error.message }
    if (name === '@/lib/cx') return { cx: (...values) => values.filter(Boolean).join(' ') }
    if (name === '@/components/ui') return { Button: 'button', AmountInput: 'amount-input' }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  const nodes = () => {
    index = 0
    const out = []
    const walk = (node) => { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) return node.forEach(walk); out.push(node); walk(node.props?.children) }
    walk(exports.MonthlyBillEditor({ owner: '1', sessionKey: 's1', month: '2026-11', timeZone: 'America/New_York', bill, menuOpen }))
    return out
  }
  return { nodes, calls, events, confirmations, invalidations: () => invalidations,
    setMenuOpen: (open) => { menuOpen = open }, advance: (date) => { now = Date.parse(date) },
    // 카테고리 관리는 톱니 아이콘 버튼이라 글자 대신 aria-label 로 찾음
    button: (text) => nodes().find((n) => n.type === 'button' && (n.props.children === text || n.props['aria-label'] === text)),
    toasts,
    input: (type) => nodes().find((n) => n.type === 'input' && n.props.type === type),
    submit: async () => { nodes().find((n) => n.type === 'form').props.onSubmit({ preventDefault() {} }); await new Promise(setImmediate) },
  }
}
const bill = { id: '42', name: '전기', tag: '공과금', amount: 40000, dueDate: '2026-11-30', snapshot: true }
test('등록된 월 기록만 수정하고 선택 월·시간대로 저장한 뒤 목록을 갱신한다', async () => {
  const ui = editor(bill)
  assert.ok(ui.button('수정'))
  ui.button('수정').props.onClick()
  ui.input('number').props.onChange({ target: { value: '45000' } })
  ui.input('date').props.onChange({ target: { value: '2026-12-05' } })
  await ui.submit()
  assert.equal(ui.calls[0].kind, 'update')
  // 저장 결과를 화면 아래 알림으로도 알려 줌
  assert.deepEqual({ ...ui.toasts.at(-1) }, { text: '전기 45,000원 저장했어요', tone: undefined })
  assert.deepEqual(Array.from(ui.calls[0].args.slice(0, 3)), ['42', '2026-11', 'America/New_York'])
  assert.equal(ui.calls[0].args[3].amount, 45000)
  assert.equal(ui.calls[0].args[3].dueDate, '2026-12-05')
  assert.equal(ui.invalidations(), 1)
})
test('미등록 예정액에는 수정 대신 등록을 표시하고 기존 항목명으로 등록한다', async () => {
  const ui = editor({ ...bill, snapshot: false, dueDate: null })
  assert.equal(ui.button('수정'), undefined)
  ui.button('등록').props.onClick()
  ui.input('date').props.onChange({ target: { value: '2026-12-05' } })
  await ui.submit()
  assert.equal(ui.calls[0].kind, 'create')
  assert.equal(ui.calls[0].args[2].name, '전기')
})
test('취소·유효하지 않은 금액은 전송하지 않고 실패 시 입력을 보존한다', async () => {
  const ui = editor(bill, { fail: true })
  ui.button('수정').props.onClick()
  ui.button('취소').props.onClick()
  assert.equal(ui.calls.length, 0)
  ui.button('수정').props.onClick()
  ui.input('number').props.onChange({ target: { value: '-1' } })
  await ui.submit()
  assert.equal(ui.calls.length, 0)
  ui.input('number').props.onChange({ target: { value: '45000' } })
  await ui.submit()
  assert.equal(ui.input('number').props.value, '45000')
  assert.ok(ui.nodes().some((n) => n.props?.role === 'alert' && n.props.children === '저장 실패'))
  assert.equal(ui.invalidations(), 0)
})
test('고정 지출 입력 폼은 바로 보이고 사진 업로드를 제공하지 않는다', async () => {
  const ui = editor()
  assert.ok(ui.button('기록하기'))
  assert.ok(ui.button('카테고리 관리'))
  const memoButton = ui.nodes().find((node) => node.props?.['aria-label'] === '메모 작성')
  assert.ok(memoButton)
  assert.equal(memoButton.props.target, undefined)
  assert.equal(ui.nodes().some((node) => node.type === 'input' && node.props.maxLength === 200), false)
  assert.equal(ui.nodes().some((node) => node.type === 'input' && node.props.type === 'file'), false)
  ui.nodes().find((node) => node.type === 'amount-input').props.onValueChange('42000')
  assert.equal(ui.nodes().some((node) => node.props?.children === '항목 이름'), false)
  ui.input('date').props.onChange({ target: { value: '2026-12-05' } })
  await ui.submit()
  assert.equal(ui.calls[0].kind, 'create')
  assert.equal(ui.calls[0].args[2].amount, 42000)
  assert.equal('name' in ui.calls[0].args[2], false)
  assert.equal(ui.invalidations(), 1)
})
test('신규 등록은 해당 시간대의 오늘 이전 납부 기한을 전송하지 않는다', async () => {
  const ui = editor()
  const today = ui.input('date').props.min
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/)
  const yesterday = new Date(`${today}T00:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  ui.nodes().find((node) => node.type === 'amount-input').props.onValueChange('42000')
  ui.input('date').props.onChange({ target: { value: yesterday.toISOString().slice(0, 10) } })
  await ui.submit()
  assert.equal(ui.calls.length, 0)
  assert.ok(ui.nodes().some((node) => node.props?.role === 'alert' && node.props.children.includes('오늘 이후')))
  ui.input('date').props.onChange({ target: { value: today } })
  await ui.submit()
  assert.equal(ui.calls.length, 1)
})


test('행의 수정 폼을 접으면 날짜 갱신을 멈추고 다시 열면 입력과 현재 납부 기한 제약을 복원한다', async () => {
  const ui = editor(bill)
  ui.button('수정').props.onClick()
  assert.equal(ui.input('date').props.min, undefined) // 이미 저장된 납부 기한 유지
  ui.input('date').props.onChange({ target: { value: '2026-12-04' } })
  assert.equal(ui.input('date').props.min, '2026-12-04')
  ui.setMenuOpen(false)
  assert.equal(ui.input('date').props.min, undefined)
  ui.advance('2026-12-05T05:00:00Z')
  ui.setMenuOpen(true)
  assert.equal(ui.input('date').props.value, '2026-12-04')
  assert.equal(ui.input('date').props.min, '2026-12-05')
  await ui.submit()
  assert.equal(ui.calls.length, 0)

  ui.input('date').props.onChange({ target: { value: bill.dueDate } })
  await ui.submit()
  assert.equal(ui.calls[0].args[3].dueDate, bill.dueDate)
})

test('선택 월 기록 삭제 후 고정 지출·신고서 목록과 해당 고지서 상세만 갱신한다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, staleTime: Infinity } } })
  const fixed = (month, zone = 'Asia/Seoul', session = 's1', owner = '1') =>
    ledgerQueries.monthlyBillsOptions(owner, session, zone, month, true).queryKey
  const reports = (month, zone = 'Asia/Seoul', session = 's1', owner = '1') =>
    [...ledgerQueries.reportBillOptionsKey(owner, session), zone, month]
  const memo = (month, id = bill.id, session = 's1', version = 0) =>
    [...ledgerQueries.reportBillMemoKey(session, month, id), version]
  const month = '2026-11', otherMonth = '2026-12'
  const affected = [fixed(month), fixed(month, 'America/New_York'), reports(month), memo(month)]
  const inactive = [fixed(month, 'UTC'), reports(month, 'UTC'), memo(month, bill.id, 's1', 1)]
  const unaffected = [fixed(otherMonth), fixed(month, 'UTC', 's2'), fixed(month, 'UTC', 's1', '2'),
    reports(otherMonth), reports(month, 'UTC', 's2'), reports(month, 'UTC', 's1', '2'),
    memo(otherMonth), memo(month, '99'), memo(month, bill.id, 's2')]
  const requests = [], subscriptions = []
  try {
    for (const queryKey of [...affected, ...inactive, ...unaffected]) client.setQueryData(queryKey, 'cached')
    for (const queryKey of [...affected, ...unaffected]) {
      const observer = new QueryObserver(client, {
        queryKey, queryFn: async () => { requests.push(queryKey); return 'refreshed' },
      })
      subscriptions.push(observer.subscribe(() => {}))
    }

    const ui = editor(bill, { client })
    ui.button('이번 달 기록 삭제').props.onClick()
    await new Promise(setImmediate)
    assert.match(ui.confirmations[0], /연결된 메모도 함께 삭제/)
    assert.deepEqual(ui.events, ['zip-memos-refresh'])
    assert.equal(ui.calls[0].kind, 'delete')
    assert.deepEqual(Array.from(ui.calls[0].args), [bill.id, month, 'America/New_York'])
    assert.equal(requests.length, affected.length)
    for (const queryKey of affected) assert.equal(client.getQueryData(queryKey), 'refreshed')
    for (const queryKey of inactive) assert.equal(client.getQueryState(queryKey).isInvalidated, true)
    for (const queryKey of unaffected) {
      assert.equal(client.getQueryData(queryKey), 'cached')
      assert.equal(client.getQueryState(queryKey).isInvalidated, false)
    }
  } finally {
    subscriptions.forEach((unsubscribe) => unsubscribe())
    client.clear()
  }
})
test('삭제 취소 및 미등록 기록은 삭제 요청을 보내지 않는다', () => {
  const ui = editor(bill, { confirm: false })
  ui.button('이번 달 기록 삭제').props.onClick()
  assert.equal(ui.calls.length, 0)
  assert.equal(ui.invalidations(), 0)
  assert.deepEqual(ui.events, [])
  assert.equal(editor({ ...bill, snapshot: false }).button('이번 달 기록 삭제'), undefined)
  assert.equal(editor({ ...bill, paid: true }).button('이번 달 기록 삭제'), undefined)
})
test('삭제 실패는 오류를 표시하고 목록을 유지한다', async () => {
  const ui = editor(bill, { fail: true })
  ui.button('이번 달 기록 삭제').props.onClick()
  await new Promise(setImmediate)
  assert.equal(ui.invalidations(), 0)
  assert.ok(ui.nodes().some(n => n.props?.role === 'alert'))
  assert.ok(ui.button('이번 달 기록 삭제'))
})

test('삭제 연속 클릭은 요청을 한 번만 보낸다', async () => {
  const ui = editor(bill)
  const click = ui.button('이번 달 기록 삭제').props.onClick
  click(); click()
  await new Promise(setImmediate)
  assert.equal(ui.calls.length, 1)
})

test('메모 페이지로 입력을 전달하고 복귀 시 제목과 금액·날짜를 복원한다', async () => {
  const ui = editor()
  ui.nodes().find((node) => node.type === 'amount-input').props.onValueChange('42000')
  ui.input('date').props.onChange({ target: { value: '2099-12-05' } })
  ui.nodes().find((node) => node.props?.['aria-label'] === '메모 작성').props.onClick()
  assert.equal(ui.calls[0].kind, 'memo')
  assert.equal(ui.calls[0].args[0].values.amount, '42000')
  const returned = editor(undefined, { resume: { kind: 'bill', month: '2026-11', memoId: '9', memoTitle: '전기요금 확인', values: { amount: '42000', dueDate: '2099-12-05', tag: '공과금' } } })
  assert.ok(returned.nodes().some((node) => node.props?.children === '전기요금 확인'))
  assert.equal(returned.input('date').props.value, '2099-12-05')
  await returned.submit()
  assert.equal(returned.calls[0].args[2].memoId, '9')
})
