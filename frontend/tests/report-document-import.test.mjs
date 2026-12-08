import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import { QueryClient, QueryObserver, queryOptions } from '@tanstack/react-query'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const { AxiosError } = require('axios')
const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const queries = {}
vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), {
  exports: queries, require: (name) => name === '@tanstack/react-query' ? { queryOptions } : {},
})
const editorCode = compile('../src/features/documents/ReportDocumentImport.tsx')
const reportItems = {}
vm.runInNewContext(compile('../src/features/documents/reportItems.ts'), { exports: reportItems })
const month = '2026-11', billId = '42', owner = '1', session = 's1'
const initial = { memoId: '7', title: '기존 제목', body: '기존 내용', checklist: false, revision: 'r1' }

function editor(client, saveBillReport) {
  const exports = {}, events = [], values = []
  const auth = { user: { id: owner }, sessionKey: session }
  let cursor = 0
  vm.runInNewContext(editorCode, { exports, Event, window: { dispatchEvent: (event) => events.push(event.type) }, require: (name) => {
    if (name === 'react') return {
      useRef(initial) {
        const slot = cursor++
        return values[slot] ??= { current: initial }
      },
      useState(initial) {
        const slot = cursor++
        if (!(slot in values)) values[slot] = initial
        return [values[slot], (value) => { values[slot] = value }]
      },
    }
    if (name === '@tanstack/react-query') return { useQueryClient: () => client, useQuery: () => ({ data: initial }) }
    if (name === '@/features/auth') return { useAuthStore: Object.assign((select) => select(auth), { getState: () => auth }) }
    if (name === '@/features/life/ledgerQueries') return queries
    if (name === '@/lib/apiClient') return { getErrorMessage: (error) => error.message }
    if (name === '@/components/ui') return { Button: 'button' }
    if (name === 'react-router-dom') return { Link: 'a' }
    if (name === './api') return { saveBillReport }
    if (name === './reportItems') return reportItems
    if (name === 'react/jsx-runtime' || name === 'axios') return require(name)
    return { default: {} }
  } })
  const form = exports.BillReportEditor({ month, billId })
  values.length = 0
  const nodes = () => {
    cursor = 0
    const all = []
    const visit = (node) => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) { node.forEach(visit); return }
      all.push(node)
      visit(node.props?.children)
    }
    visit(form.type(form.props))
    return all
  }
  return { auth, events, nodes, title: () => nodes().find((node) => node.type === 'input'), async submit() {
    nodes()[0].props.onSubmit({ preventDefault() {} })
    await new Promise(setImmediate)
  } }
}

test('신고서를 저장한 회원·세션·월의 목록만 갱신하고 다음 저장은 응답의 리비전을 쓴다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, staleTime: Infinity } } })
  const fixed = (period, zone = 'Asia/Seoul', user = owner, key = session) =>
    queries.monthlyBillsOptions(user, key, zone, period, true).queryKey
  const reports = (period, zone = 'Asia/Seoul', user = owner, key = session) =>
    [...queries.reportBillOptionsKey(user, key), zone, period]
  const affected = [fixed(month), fixed(month, 'America/New_York'), reports(month), reports(month, 'America/New_York')]
  const inactive = [fixed(month, 'UTC'), reports(month, 'UTC')]
  const unaffected = [fixed('2026-12'), reports('2026-12'), fixed(month, 'Asia/Seoul', '2'), reports(month, 'Asia/Seoul', '2'),
    fixed(month, 'Asia/Seoul', owner, 's2'), reports(month, 'Asia/Seoul', owner, 's2'),
    [...queries.reportBillMemoKey(session, month, billId), 0], [...queries.reportBillMemoKey(session, month, '43'), 0]]
  const requests = [], writes = [], subscriptions = []
  const ui = editor(client, async (id, period, input) => {
    writes.push({ id, period, ...input })
    return { ...initial, title: input.title, revision: `r${writes.length + 1}` }
  })
  try {
    for (const key of [...affected, ...inactive, ...unaffected]) client.setQueryData(key, 'cached')
    for (const key of [...affected, ...unaffected]) {
      const observer = new QueryObserver(client, { queryKey: key, queryFn: async () => { requests.push(key); return 'refreshed' } })
      subscriptions.push(observer.subscribe(() => {}))
    }

    ui.title().props.onChange({ target: { value: '수정한 제목' } })
    await ui.submit()
    assert.deepEqual(writes[0], { id: billId, period: month, title: '수정한 제목', body: initial.body, revision: 'r1' })
    assert.deepEqual(ui.events, ['zip-memos-refresh'])
    assert.equal(requests.length, affected.length)
    for (const key of affected) assert.equal(client.getQueryData(key), 'refreshed')
    for (const key of inactive) assert.equal(client.getQueryState(key).isInvalidated, true)
    for (const key of unaffected) {
      assert.equal(client.getQueryData(key), 'cached')
      assert.equal(client.getQueryState(key).isInvalidated, false)
    }

    await ui.submit()
    assert.equal(writes[1].revision, 'r2')
  } finally {
    subscriptions.forEach((unsubscribe) => unsubscribe())
    client.clear()
  }
})

test('편집 충돌과 로그인 변경 시 목록과 메모 동기화를 건드리지 않는다', async () => {
  const client = new QueryClient()
  const calls = []
  client.invalidateQueries = async (filters) => { calls.push(filters) }
  const conflict = editor(client, async () => {
    throw Object.assign(new AxiosError('메모가 바뀌었어요.'), { response: { data: { code: 'REPORT_MEMO_CHANGED' } } })
  })
  conflict.title().props.onChange({ target: { value: '내가 쓰던 제목' } })
  await conflict.submit()
  assert.equal(conflict.title().props.value, '내가 쓰던 제목')
  assert.ok(conflict.nodes().some((node) => node.props?.children === '최신 메모 다시 열기'))

  const switched = editor(client, async () => {
    switched.auth.sessionKey = 's2'
    return { ...initial, revision: 'r2' }
  })
  await switched.submit()
  assert.deepEqual(conflict.events, [])
  assert.deepEqual(switched.events, [])
  assert.deepEqual(calls, [])
})
