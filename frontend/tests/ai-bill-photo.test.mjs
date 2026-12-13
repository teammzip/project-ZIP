import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import { QueryClient, queryOptions } from '@tanstack/react-query'
import ts from 'typescript'
import { AxiosError } from 'axios'

const require = createRequire(import.meta.url)
const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const queries = {}
vm.runInNewContext(compile('../src/features/life/ledgerQueries.ts'), {
  exports: queries, require: (name) => name === '@tanstack/react-query' ? { queryOptions } : {},
})
const code = compile('../src/features/ai/components/BillPhotoQuestion.tsx')
const apiCode = compile('../src/features/ai/api.ts')
const fixed = (month, owner = 'owner', session = 'session', zone = 'Asia/Seoul') => queries.monthlyBillsOptions(owner, session, zone, month, true).queryKey

function setup(fail = false, shrinkPhoto = async (file) => file, decisionError, registeredBill = { id: '42', month: '2026-11' }) {
  const exports = {}, values = [], calls = [], exchanges = []
  let index = 0, invalidations = 0
  const auth = { user: { id: 'owner' }, sessionKey: 'session' }
  const clock = { timeZone: 'Asia/Seoul', currentMonth: '2026-11' }
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  const invalidate = client.invalidateQueries.bind(client)
  client.invalidateQueries = (filters) => { invalidations++; return invalidate(filters) }
  const useAuthStore = (selector) => selector(auth)
  useAuthStore.getState = () => auth
  const apiClient = { post: async (...args) => {
    calls.push(args)
    if (fail) throw new Error('사진 인식 실패')
    if (!args[0].endsWith('/decision')) return { data: { draftId: 'draft-1', reply: { text: '전기 42000원, 납부 기한 2026-12-05를 가계부에 등록할까요?' } } }
    if (decisionError) { const error = decisionError; decisionError = undefined; throw error }
    const reply = args[1].register ? {
      text: '등록했어요.',
      card: { type: 'LINK', data: { to: '/my/budget/expense', bill: registeredBill } },
    } : { text: '등록하지 않았어요.' }
    return { data: { registered: args[1].register, reply } }
  } }
  const aiApi = {}
  vm.runInNewContext(apiCode, { exports: aiApi, FormData, require: (name) => {
    if (name === '@/lib/apiClient') return { apiClient }
    if (name === '@/features/auth/api') return { isMockApi: false }
    return require(name)
  } })
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name === 'react') return {
      useState(initial) { const slot = index++; if (!(slot in values)) values[slot] = initial; return [values[slot], (value) => { values[slot] = value }] },
      useRef: (current) => ({ current }),
      useEffect() {},
    }
    if (name === '@tanstack/react-query') return { useQueryClient: () => client }
    if (name === '@/features/auth') return { useAuthStore }
    if (name === '@/features/life/ledgerQueries') return queries
    if (name === '@/features/life/useBillingTimeZone') return { useBillingTimeZone: () => ({ choice: { source: 'address', timeZone: 'Asia/Seoul' }, resolving: false }) }
    if (name === '@/features/life/useLocalMonth') return { useLocalMonth: () => clock }
    if (name === '@/features/life/monthlyPeriod') return require('../src/features/life/monthlyPeriod.ts')
    if (name === '@/components/ui') return { Button: 'button' }
    if (name === '../api') return { ...aiApi, createConversation: async () => '9' }
    if (name === '@/lib/apiClient') return { getErrorMessage: (e) => e.message, apiClient }
    if (name === '@/lib/shrinkPhoto') return { shrinkPhoto }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  const nodes = () => {
    index = 0
    const all = []
    const walk = (node) => { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) return node.forEach(walk); all.push(node); walk(node.props?.children) }
    walk(exports.BillPhotoQuestion({ entryPoint: 'AI_PAGE', onExchange: (...args) => exchanges.push(args) }))
    return all
  }
  const open = () => nodes().find((n) => n.type === 'button').props.onClick()
  const pick = (file) => nodes().find((n) => n.props?.type === 'file').props.onChange({ target: { files: [file] } })
  const submit = async () => { nodes().find((n) => n.type === 'form').props.onSubmit({ preventDefault() {} }); await new Promise(setImmediate) }
  return { auth, clock, client, nodes, open, pick, submit, calls, exchanges, invalidations: () => invalidations }
}
test('압축한 고지서와 질문을 전송하고 성공 응답의 저장 월만 갱신한다', async () => {
  const savedMonth = '2026-10'
  const ui = setup(false, async (file, options) => {
    assert.ok(file.size > 2 * 1024 * 1024)
    assert.equal(options.maxSide, 2400)
    return new File(['compressed bill'], 'bill.jpg', { type: 'image/jpeg' })
  }, undefined, { id: '42', month: savedMonth })
  const affected = [fixed(savedMonth), fixed(savedMonth, 'owner', 'session', 'UTC')]
  const unaffected = [fixed('2026-11'), fixed(savedMonth, 'other'), fixed(savedMonth, 'owner', 'other-session')]
  for (const key of [...affected, ...unaffected]) ui.client.setQueryData(key, 'cached')
  ui.open()
  ui.pick(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'bill.png', { type: 'image/png' }))
  ui.nodes().find((n) => n.type === 'input' && n.props.maxLength === 2000)
    .props.onChange({ target: { value: '  고지서를 확인해 주세요.  ' } })
  await ui.submit()
  assert.equal(ui.calls[0][0], '/ai/conversations/9/bill-photo')
  assert.equal(ui.calls[0][1].get('photo').name, 'bill.jpg')
  assert.equal(ui.calls[0][1].get('question'), '고지서를 확인해 주세요.')
  assert.equal(ui.calls[0][1].has('month'), false)
  assert.equal(ui.calls[0][1].has('timeZone'), false)
  assert.equal(ui.calls[0][2].timeout, 45_000)
  assert.equal(ui.calls[0][2].params.month, '2026-11')
  assert.equal(ui.calls[0][2].params.timeZone, 'Asia/Seoul')
  assert.ok(ui.exchanges[0][1].includes('42000원'))
  assert.equal(ui.invalidations(), 0)
  assert.equal(ui.exchanges[0][2].registered, false)
  assert.equal(ui.exchanges[0][2].conversationId, '9')
  assert.equal(ui.exchanges[0][2].bill, undefined)
  ui.nodes().find((n) => n.type === 'button' && n.props.children === '가계부에 등록').props.onClick()
  await new Promise(setImmediate)
  assert.equal(ui.calls[1][0], '/ai/conversations/9/bill-photo/draft-1/decision')
  assert.deepEqual(JSON.parse(JSON.stringify(ui.calls[1][1])), { register: true })
  assert.equal(ui.exchanges[1][2].registered, true)
  assert.equal(ui.invalidations(), 1)
  assert.deepEqual(JSON.parse(JSON.stringify(ui.exchanges[1][2].bill)), { id: '42', month: savedMonth })
  for (const key of affected) assert.equal(ui.client.getQueryState(key).isInvalidated, true)
  for (const key of unaffected) assert.equal(ui.client.getQueryState(key).isInvalidated, false)
})
test('이전 등록 결과에 월이 없으면 확인 시점의 현재 월 대신 초안의 월을 갱신한다', async () => {
  const ui = setup(false, undefined, undefined, { id: '42' })
  const draftMonth = ui.clock.currentMonth
  const nextMonth = '2026-12'
  const affected = [fixed(draftMonth)]
  const unaffected = [fixed(nextMonth)]
  for (const key of [...affected, ...unaffected]) ui.client.setQueryData(key, 'cached')
  ui.open()
  ui.pick(new File(['bill'], 'bill.jpg', { type: 'image/jpeg' }))
  ui.nodes().find((n) => n.type === 'input' && n.props.maxLength === 2000)
    .props.onChange({ target: { value: '고지서를 확인해 주세요.' } })
  await ui.submit()
  assert.equal(ui.calls[0][2].params.month, draftMonth)
  ui.clock.currentMonth = nextMonth
  ui.nodes().find((n) => n.type === 'button' && n.props.children === '가계부에 등록').props.onClick()
  await new Promise(setImmediate)
  assert.equal(ui.exchanges[1][2].registered, true)
  assert.equal(ui.exchanges[1][2].bill, undefined)
  for (const key of affected) assert.equal(ui.client.getQueryState(key).isInvalidated, true)
  for (const key of unaffected) assert.equal(ui.client.getQueryState(key).isInvalidated, false)
})

test('인식 실패 시 등록 성공 답변을 만들지 않고 다시 시도할 수 있다', async () => {
  const ui = setup(true); ui.open(); ui.pick(new File(['bill'], 'bill.png', { type: 'image/png' }))
  await ui.submit()
  assert.equal(ui.exchanges.length, 0)
  assert.equal(ui.invalidations(), 0)
  assert.ok(ui.nodes().some((n) => n.props?.role === 'alert' && n.props.children === '사진 인식 실패'))
})
test('고지서가 아닌 파일은 AI 서버로 보내지 않는다', async () => {
  const ui = setup(); ui.open(); ui.pick(new File(['file'], 'file.txt', { type: 'text/plain' })); await ui.submit()
  assert.equal(ui.calls.length, 0)
})

test('사진을 골라도 질문을 지우면 고지서 읽기를 실행할 수 없다', async () => {
  const ui = setup(); ui.open()
  ui.pick(new File(['bill'], 'bill.png', { type: 'image/png' }))
  ui.nodes().find((n) => n.type === 'input' && n.props.maxLength === 2000)
    .props.onChange({ target: { value: '   ' } })
  assert.equal(ui.nodes().find((n) => n.props?.type === 'submit').props.disabled, true)
  await ui.submit()
  assert.equal(ui.calls.length, 0)
  assert.equal(ui.exchanges.length, 0)
})

test('등록 안 함은 취소 API를 호출하고 가계부를 갱신하지 않는다', async () => {
  const ui = setup(); ui.open(); ui.pick(new File(['bill'], 'bill.png', { type: 'image/png' })); await ui.submit()
  ui.nodes().find((n) => n.type === 'button' && n.props.children === '등록 안 함').props.onClick()
  await new Promise(setImmediate)
  assert.equal(ui.calls[1][1].register, false)
  assert.equal(ui.invalidations(), 0)
  assert.equal(ui.exchanges[1][2].bill, undefined)
})

test('등록 응답이 끊기면 동일한 확인 요청을 다시 보낸다', async () => {
  const ui = setup(false, undefined, new Error('연결 실패'))
  ui.open(); ui.pick(new File(['bill'], 'bill.png', { type: 'image/png' })); await ui.submit()
  const register = () => ui.nodes().find((n) => n.type === 'button' && n.props.children === '가계부에 등록').props.onClick()
  register()
  await new Promise(setImmediate)
  assert.equal(ui.invalidations(), 0)
  register()
  await new Promise(setImmediate)
  assert.equal(ui.calls[2][0], ui.calls[1][0])
  assert.deepEqual(JSON.parse(JSON.stringify(ui.calls[2][1])), { register: true })
  assert.equal(ui.invalidations(), 1)
})

test('AI 등록 응답을 받기 전에 세션이 바뀌면 캐시와 대화를 바꾸지 않는다', async () => {
  const ui = setup(); ui.open(); ui.pick(new File(['bill'], 'bill.png', { type: 'image/png' })); await ui.submit()
  ui.nodes().find((n) => n.type === 'button' && n.props.children === '가계부에 등록').props.onClick()
  ui.auth.sessionKey = 'other-session'
  await new Promise(setImmediate)
  assert.equal(ui.calls.at(-1)[1].register, true)
  assert.equal(ui.exchanges.length, 1)
  assert.equal(ui.invalidations(), 0)
})

test('초안이 만료되면 사진 선택 없이 같은 사진으로 다시 읽을 수 있다', async () => {
  const ui = setup(false, undefined, new AxiosError('만료', undefined, undefined, undefined, { status: 410 }))
  ui.open(); ui.pick(new File(['bill'], 'bill.png', { type: 'image/png' })); await ui.submit()
  ui.nodes().find((n) => n.type === 'button' && n.props.children === '가계부에 등록').props.onClick()
  await new Promise(setImmediate)
  assert.equal(ui.invalidations(), 0)
  assert.equal(ui.nodes().find((n) => n.props?.type === 'submit').props.disabled, false)
  await ui.submit()
  assert.equal(ui.calls[2][0], ui.calls[0][0])
  assert.equal(ui.calls[2][1].get('photo').name, 'bill.png')
})

test('모바일 후면 카메라 촬영 입력과 저장된 사진 선택을 함께 제공한다', () => {
  const ui = setup(); ui.open()
  const inputs = ui.nodes().filter((n) => n.props?.type === 'file')
  assert.equal(inputs.length, 2)
  assert.equal(inputs[1].props.capture, 'environment')
  assert.equal(inputs[1].props.accept, 'image/jpeg,image/png')
})
