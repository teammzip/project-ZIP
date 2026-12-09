import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import { QueryClient, QueryObserver, queryOptions } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const code = compile('../src/features/documents/BillDocumentImport.tsx')
const queries = {}
vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), {
  exports: queries, require: (name) => name === '@tanstack/react-query' ? { queryOptions } : {},
})
const month = '2026-12', savedMonth = '2026-11', owner = 'u1', session = 's1'

function setup(client, registerBillPhoto) {
  const exports = {}, state = [], reads = [], registrations = [], saved = []
  const auth = { user: { id: owner }, sessionKey: session }
  let slot = 0
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name === 'react') return { useState(initial) {
      const index = slot++
      if (!(index in state)) state[index] = initial
      return [state[index], (value) => { state[index] = value }]
    } }
    if (name === '@tanstack/react-query') return { useQueryClient: () => client }
    if (name === '@/features/auth') return { useAuthStore: { getState: () => auth } }
    if (name === '@/features/life/ledgerQueries') return queries
    if (name === '@/lib/apiClient') return { getErrorMessage: (error) => error.message }
    if (name === '@/components/ui') return { Button: 'button' }
    if (name === './DocumentPhotoInput') return { DocumentPhotoInput: 'photo-input' }
    if (name === './BillReportPrompt') return { BillReportPrompt: 'bill-report-prompt' }
    if (name === './api') return {
      BILL_NAMES: { WATER: '수도요금' },
      readBillPhoto: async (photo) => {
        reads.push(photo)
        return { draftId: `draft-${reads.length}`, kind: 'WATER', amount: 42000, dueDate: '2026-12-06' }
      },
      registerBillPhoto: async (draft, input) => {
        registrations.push([draft, input.month])
        return registerBillPhoto(registrations.length, input)
      },
    }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  function find(predicate) {
    slot = 0
    function visit(node) {
      if (Array.isArray(node)) return node.map(visit).find(Boolean)
      if (!node?.props) return undefined
      return predicate(node) ? node : visit(node.props.children)
    }
    return visit(exports.BillDocumentImport({ month, currentMonth: month, timeZone: 'Asia/Seoul', canImport: true, onRegistered: (value) => saved.push(value) }))
  }
  const submit = async () => {
    find((node) => node.type === 'form').props.onSubmit({ preventDefault() {} })
    await new Promise(setImmediate)
  }
  const photo = new File(['bill'], 'bill.png', { type: 'image/png' })
  find((node) => node.type === 'button').props.onClick()
  find((node) => node.type === 'photo-input').props.onChange(photo)
  return { auth, find, photo, reads, registrations, saved, submit }
}

test('가계부 고지서 재시도 후 저장 월의 고정 지출과 신고서 목록만 다시 읽는다', async (t) => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, staleTime: Infinity } } })
  const fixed = (period, zone = 'Asia/Seoul', user = owner, key = session) =>
    queries.monthlyBillsOptions(user, key, zone, period, true).queryKey
  const reports = (period, zone = 'Asia/Seoul', user = owner, key = session) =>
    [...queries.reportBillOptionsKey(user, key), zone, period]
  const affected = [fixed(savedMonth), reports(savedMonth, 'America/New_York')]
  const inactive = [fixed(savedMonth, 'UTC'), reports(savedMonth, 'UTC')]
  const unaffected = [fixed(month), reports(month), fixed(savedMonth, 'Asia/Seoul', 'u2'),
    reports(savedMonth, 'Asia/Seoul', owner, 's2'), queries.reportBillMemoKey(session, savedMonth, '42')]
  const requests = [], subscriptions = []
  t.after(() => { subscriptions.forEach((unsubscribe) => unsubscribe()); client.clear() })
  for (const key of [...affected, ...inactive, ...unaffected]) client.setQueryData(key, 'cached')
  for (const key of [...affected, ...unaffected]) {
    const watcher = new QueryObserver(client, { queryKey: key, queryFn: async () => { requests.push(key); return 'refreshed' } })
    subscriptions.push(watcher.subscribe(() => {}))
  }
  const ui = setup(client, async (attempt, input) => {
    if (attempt === 1) throw new Error('연결 실패')
    if (attempt === 2) throw new AxiosError('만료', undefined, undefined, undefined, { status: 410 })
    return { id: '42', month: input.month }
  })
  const chooseSavedMonth = () => ui.find((node) => node.props.type === 'month').props.onChange({ target: { value: savedMonth } })
  await ui.submit()
  chooseSavedMonth()
  await ui.submit()
  assert.equal(ui.find((node) => node.props.role === 'alert').props.children, '연결 실패')
  await ui.submit()
  assert.deepEqual(ui.registrations, [['draft-1', savedMonth], ['draft-1', savedMonth]])
  assert.equal(ui.find((node) => node.type === 'photo-input').props.photo, ui.photo)
  assert.deepEqual(requests, [])
  await ui.submit()
  chooseSavedMonth()
  await ui.submit()
  assert.deepEqual(ui.reads, [ui.photo, ui.photo])
  assert.deepEqual(ui.registrations.at(-1), ['draft-2', savedMonth])
  assert.deepEqual(ui.saved, [savedMonth])
  assert.deepEqual(requests, affected)
  for (const key of inactive) assert.equal(client.getQueryState(key).isInvalidated, true)
  for (const key of unaffected) assert.equal(client.getQueryState(key).isInvalidated, false)
})

test('가계부 고지서 등록이 진행되는 동안 세션이 바뀌면 캐시와 조회 월을 바꾸지 않는다', async () => {
  const client = new QueryClient()
  const invalidations = []
  client.invalidateQueries = async (filters) => { invalidations.push(filters) }
  const ui = setup(client, async () => {
    ui.auth.sessionKey = 's2'
    return { id: '42', month: savedMonth }
  })
  await ui.submit()
  await ui.submit()
  assert.equal(ui.registrations.length, 1)
  assert.deepEqual(ui.saved, [])
  assert.deepEqual(invalidations, [])
})
