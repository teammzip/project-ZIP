import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

/* 메모 서버 동기화(features/memo/sync.ts)를 가짜 서버로 확인: 느리거나 실패해도 내 변경을 잃지 않고, 지운 메모가 되살아나지 않고,
 * 같은 메모 저장은 차례대로, 서버 연결 전 메모는 중간에 끊겨도 이어서 한 번씩만 올라감 */

const require = createRequire(import.meta.url)
const { create } = require('zustand')
const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const code = compile('../src/features/memo/sync.ts')
const foldersCode = compile('../src/features/memo/folders.ts')
const listSyncCode = compile('../src/lib/listSync.ts') // 메모 동기화가 쓰는 공통 엔진

const network = () => Object.assign(new Error('network'), {})
const http = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } })
const settle = async () => {
  for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r))
}
/** vm 안에서 만든 배열을 바깥 배열로 (deepEqual 이 다른 영역의 배열을 다르게 봐서) */
const plain = (value) => JSON.parse(JSON.stringify(value))
const memo = (id, body, extra = {}) => ({ id, title: '', body, color: '노랑', pinned: false, checklist: false, items: [], createdAt: 1, updatedAt: 1, ...extra })

function setup({ server: initial = [], local = [], synced = true, moved = [] } = {}) {
  const server = { memos: new Map(), next: 100, home: null, calls: [], pulls: [], failures: [], gates: [], posts: 0, failPosts: new Set(), losePatchResponse: false, sendTag: true }
  for (const m of initial) server.memos.set(m.id, { ...m })
  const toServer = (m) => ({ ...m, id: String(m.id), createdAt: '2026-11-19T00:00:00Z', updatedAt: '2026-11-19T00:00:00Z' })
  async function respond(method, url, body) {
    server.calls.push([method, url, body && structuredClone(body)])
    const gate = server.gates.findIndex((g) => g.method === method && (!g.url || g.url === url))
    if (gate >= 0) {
      const pending = server.gates.splice(gate, 1)[0]
      const snapshot = pending.snapshot
        ? url === '/memos' ? [...server.memos.values()].map(toServer) : { ids: server.home }
        : undefined
      await pending.promise
      if (snapshot) return snapshot
    }
    const fail = server.failures.findIndex((f) => f.method === method && (!f.url || url === f.url))
    if (fail >= 0) throw server.failures.splice(fail, 1)[0].error
    if (method === 'DELETE' && url.startsWith('/memo-folders/')) {
      const folderId = url.split('/')[2]
      for (const m of server.memos.values()) if (m.folderId === folderId) server.memos.set(m.id, { ...m, folderId: null })
      return null
    }
    const id = Number(url.split('/')[2])
    if (method === 'GET' && url === '/memos') return [...server.memos.values()].map(toServer)
    if (method === 'GET') return { ids: server.home }
    if (method === 'POST') {
      if (server.failPosts.has(++server.posts)) throw network()
      const m = { ...memo(server.next++, ''), ...body }
      server.memos.set(m.id, m)
      return toServer(m)
    }
    if (method === 'PUT') return (server.home = body.ids), { ids: server.home }
    if (!server.memos.has(id)) throw http(404)
    if (method === 'PATCH') {
      const { complete, ...fields } = body
      if (fields.folderId === '') fields.folderId = null
      const saved = { ...server.memos.get(id), ...fields, ...(complete ? { draft: false } : {}) }
      server.memos.set(id, saved)
      if (server.losePatchResponse) {
        server.losePatchResponse = false
        throw network()
      }
      return toServer(saved)
    }
    if (method === 'DELETE') return server.memos.delete(id), null
  }
  const api = {
    async get(url, options) {
      const data = await respond('GET', url)
      if (url !== '/memos') return { data }
      const body = JSON.stringify(data)
      const tag = server.sendTag ? 'W/"' + createHash('sha256').update(body).digest('hex') + '"' : undefined
      const sent = options?.headers?.['If-None-Match']
      const status = tag && sent === tag ? 304 : 200
      assert.equal(status === 304 ? options.validateStatus(304) : true, true)
      const payload = status === 304 ? '' : body
      server.pulls.push({ conditional: Boolean(sent), status, bytes: Buffer.byteLength(payload) })
      return { data: status === 304 ? '' : data, status, headers: { etag: tag } }
    },
    post: (url, body) => respond('POST', url, body).then((data) => ({ data })),
    patch: (url, body) => respond('PATCH', url, body).then((data) => ({ data })),
    put: (url, body) => respond('PUT', url, body).then((data) => ({ data })),
    delete: (url) => respond('DELETE', url).then((data) => ({ data })),
  }
  const store = create((set) => ({
    memos: local.map((m) => ({ ...m })),
    homeIds: null,
    folders: [],
    setFolders: (folders) => set({ folders }),
    update: (id, patch) => set((s) => ({ memos: s.memos.map((m) => m.id === id ? { ...m, ...patch } : m) })),
  }))
  const saved = new Map()
  if (synced) saved.set('zip-memos-synced:u1', '1')
  if (moved.length) saved.set('zip-memos-moved:u1', JSON.stringify(moved))
  const localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) }
  const timers = []
  const setTimer = (fn, delay) => (timers.push({ fn, delay }), timers.length)
  const clearTimer = (n) => timers[n - 1] && (timers[n - 1].fn = null)
  const exports = {}
  const window = new EventTarget()
  const useAuthStore = create(() => ({ user: { id: 'u1' }, sessionKey: 'session-1' }))
  const accountStorage = {}
  vm.runInNewContext(compile('../src/lib/accountStorage.ts'), { exports: accountStorage, localStorage, require: (name) =>
    name === '@/features/auth/store/authStore' ? { useAuthStore } : require(name) })
  const recovery = {}
  vm.runInNewContext(compile('../src/lib/saveRecovery.ts'), { exports: recovery, require: (name) =>
    name === './accountStorage' ? accountStorage : require(name) })
  const listSync = {}
  vm.runInNewContext(listSyncCode, { exports: listSync, localStorage, setTimeout, clearTimeout, console })
  vm.runInNewContext(code, {
    exports, localStorage, structuredClone, setTimeout, clearTimeout, console, window,
    require: (name) => {
      if (name === 'react') return { useEffect: () => {} }
      if (name === '@/lib/listSync') return listSync
      if (name === '@/lib/saveRecovery') return recovery
      if (name === '@/lib/apiClient') return { apiClient: api }
      if (name === '@/lib/apiMode') return { isMockApi: false }
      if (name === '@/features/auth/store/authStore') return { useAuthStore }
      if (name === './store') return { useMemoStore: store }
      return {}
    },
  })
  const folders = {}
  vm.runInNewContext(foldersCode, {
    exports: folders, window, Event,
    require: (name) => {
      if (name === '@tanstack/react-query') return { useQuery: () => ({}), useQueryClient: () => ({ invalidateQueries: async () => {} }) }
      if (name === '@/features/auth') return {
        useAuthStore: Object.assign((select) => select(useAuthStore.getState()), { getState: useAuthStore.getState }),
      }
      if (name === '@/lib/apiClient') return { apiClient: api }
      if (name === '@/lib/apiMode') return { isMockApi: false }
      if (name === './store') return { useMemoStore: Object.assign((select) => select(store.getState()), { getState: store.getState }) }
      if (name === './sync') return exports
      return {}
    },
  })
  /** 기다리는 타이머를 모두 돌림 (저장 0.5초 · 다시 시도) */
  const runTimers = async (rounds = 5) => {
    for (let r = 0; r < rounds; r++) {
      const due = timers.splice(0).filter((t) => t.fn)
      if (!due.length) break
      for (const t of due) t.fn()
      await settle()
    }
  }
  const gate = (method, snapshot = false, url) => {
    let open
    server.gates.push({ method, snapshot, url, promise: new Promise((r) => (open = r)) })
    return () => open()
  }
  const edit = (id, patch) => store.setState((s) => ({ memos: s.memos.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))
  const start = () => exports.startMemoSync('u1', setTimer, clearTimer)
  const switchAccount = () => useAuthStore.setState({ user: { id: 'u2' }, sessionKey: 'session-2' })
  const refresh = () => window.dispatchEvent(new Event('zip-memos-refresh'))
  return { server, store, saved, start, settle, runTimers, gate, edit, exports, timers, switchAccount, refresh, useMemoFolders: folders.useMemoFolders }
}

test('변경 없는 목록은 본문 없이 받고 홈 선택과 저장 대기 중인 편집은 유지한다', async () => {
  const t = setup({ server: [memo(1, '가'.repeat(4000)), memo(2, '서버 메모')] })
  t.start()
  await t.settle()
  const openSave = t.gate('PATCH')
  t.edit(2, { body: '저장 대기 중' })
  t.server.home = ['1']
  t.refresh()
  await t.runTimers()
  assert.ok(t.server.pulls[0].bytes > 12_000)
  assert.deepEqual(t.server.pulls[1], { conditional: true, status: 304, bytes: 0 })
  assert.deepEqual(plain(t.store.getState().homeIds), [1])
  assert.equal(t.store.getState().memos.find((m) => m.id === 2).body, '저장 대기 중')
  openSave()
  await t.settle()
  t.server.memos.delete(1)
  t.server.memos.set(2, memo(2, '다른 기기에서 수정'))
  t.server.home = []
  t.refresh()
  await t.runTimers()
  assert.equal(t.server.pulls.at(-1).status, 200)
  assert.deepEqual(plain(t.store.getState().memos.map((m) => [m.id, m.body])), [[2, '다른 기기에서 수정']])
  assert.deepEqual(plain(t.store.getState().homeIds), [])
  assert.equal(t.server.calls.filter(([method]) => method === 'POST').length, 0)
})

test('이전 체크리스트 항목을 표시할 때만 기본값을 사용하고 제목 수정 시 다시 저장하지 않는다', async () => {
  const storedItems = [
    { text: '영수증 확인', done: true, tag: '확인' },
    { text: '이전 항목' },
    { text: null, done: null },
    null,
  ]
  const t = setup({ server: [memo(1, '', { checklist: true, items: storedItems })] })
  const stop = t.start()
  await t.settle()
  assert.deepEqual(plain(t.store.getState().memos[0].items), [
    { text: '영수증 확인', done: true },
    { text: '이전 항목', done: false },
    { text: '', done: false },
    { text: '', done: false },
  ])
  t.edit(1, { title: '새 제목' })
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH'), [
    ['PATCH', '/memos/1', { title: '새 제목' }],
  ])
  assert.deepEqual(t.server.memos.get(1).items, storedItems)
  stop()
})

test('자동 저장 전 목록이 늦게 오면 적용하지 않고 저장 후 목록을 다시 받는다', async () => {
  const t = setup({ server: [memo(1, '원래')] })
  t.start()
  await t.settle()
  const openPull = t.gate('GET', true)
  t.refresh()
  await t.runTimers(1)
  t.edit(1, { body: '방금 저장한 내용' })
  await t.runTimers()
  assert.equal(t.server.memos.get(1).body, '방금 저장한 내용')
  t.refresh()
  await t.runTimers(1)
  openPull()
  await t.settle()
  assert.equal(t.store.getState().memos[0].body, '방금 저장한 내용')
  await t.runTimers()
  assert.deepEqual(t.server.pulls.map(({ status }) => status), [200, 304, 200])
})

test('홈 메모 저장 전에 시작한 조회가 늦게 와도 저장한 순서를 유지한다', async () => {
  const t = setup({ server: [memo(1, '첫 메모'), memo(2, '둘째 메모')] })
  t.start()
  await t.settle()
  const openGet = t.gate('GET', true, '/me/home-memos')
  t.refresh()
  await t.runTimers(1)
  t.store.setState({ homeIds: [2, 1] })
  await t.runTimers()
  assert.deepEqual(t.server.home, ['2', '1'])
  openGet()
  await t.settle()
  assert.deepEqual(plain(t.store.getState().homeIds), [2, 1])
})

test('서버에서 폴더를 삭제하면 목록을 갱신하고 메모 본문을 다시 저장하지 않는다', async () => {
  const t = setup({ server: [memo(1, '폴더가 있던 메모', { folderId: '7' }), memo(2, '폴더의 두 번째 메모', { folderId: '7' })] })
  t.start()
  await t.settle()
  t.edit(1, { body: '편집 중이던 내용' })
  await t.useMemoFolders().remove('7')
  await t.runTimers()
  assert.deepEqual(plain(t.store.getState().memos.map((m) => [m.body, m.folderId])), [
    ['편집 중이던 내용', null], ['폴더의 두 번째 메모', null],
  ])
  assert.deepEqual(t.server.calls.filter(([method]) => method !== 'GET').map(([method, path]) => [method, path]), [
    ['PATCH', '/memos/1'], ['DELETE', '/memo-folders/7'],
  ])
})

test('폴더 삭제 전에 일시 실패한 편집은 미분류 상태로 다시 저장한다', async () => {
  const t = setup({ server: [memo(1, '편집 전', { folderId: '7' }), memo(2, '다른 메모', { folderId: '7' })] })
  t.start()
  await t.settle()
  t.server.failures.push({ method: 'PATCH', url: '/memos/1', error: network() })
  t.edit(1, { body: '저장할 편집' })
  await t.useMemoFolders().remove('7')
  assert.deepEqual(plain(t.store.getState().memos.map((m) => m.folderId)), [null, null])
  await t.runTimers()
  const patches = t.server.calls.filter(([method]) => method === 'PATCH')
  assert.deepEqual(patches, [
    ['PATCH', '/memos/1', { body: '저장할 편집' }],
    ['PATCH', '/memos/1', { body: '저장할 편집' }],
  ])
  assert.equal(t.server.memos.get(1).body, '저장할 편집')
})

test('고정만 바꾸면 큰 본문과 체크리스트를 보내지 않고 다른 기기의 편집을 적용한다', async () => {
  const initial = memo(1, '가'.repeat(4000), { folderId: '7', items: [{ text: '원래 항목', done: false }] })
  const t = setup({ server: [initial] })
  t.start()
  await t.settle()
  t.server.memos.set(1, { ...initial, body: '다른 기기의 본문', items: [{ text: '다른 기기의 항목', done: true }] })
  t.edit(1, { pinned: true })
  await t.runTimers()
  const patches = t.server.calls.filter(([method]) => method === 'PATCH')
  assert.deepEqual(patches, [['PATCH', '/memos/1', { pinned: true }]])
  assert.equal(Buffer.byteLength(JSON.stringify(patches[0][2])), 15)
  const [saved] = t.store.getState().memos
  assert.equal(saved.body, '다른 기기의 본문')
  assert.deepEqual(plain(saved.items), [{ text: '다른 기기의 항목', done: true }])
  assert.equal(saved.pinned, true)
})

test('같은 값은 보내지 않고 본문·항목·폴더 비우기와 고정 해제를 전송한다', async () => {
  const item = { text: '항목', done: true }
  const t = setup({ server: [memo(1, '본문', { folderId: '7', pinned: true, items: [item] })] })
  t.start()
  await t.settle()
  t.edit(1, { body: '본문', items: [{ ...item }], updatedAt: 10 })
  await t.runTimers()
  assert.equal(t.server.calls.some(([method]) => method === 'PATCH'), false)
  t.edit(1, { body: '', pinned: false })
  t.edit(1, { items: [], folderId: null })
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH'), [
    ['PATCH', '/memos/1', { body: '', pinned: false, items: [], folderId: '' }],
  ])
})

test('방식 전환은 실제로 표시할 내용을 함께 보내고 숨겨진 내용은 보존한다', async () => {
  const items = [{ text: '본문', done: false }]
  const t = setup({ server: [memo(1, '본문', { items })] })
  t.start()
  await t.settle()
  t.server.memos.set(1, { ...t.server.memos.get(1), body: '다른 기기의 본문', items: [] })
  t.edit(1, { checklist: true, items })
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH'), [
    ['PATCH', '/memos/1', { checklist: true, items }],
  ])
  assert.equal(t.server.memos.get(1).body, '다른 기기의 본문')
})

test('응답이 유실되면 그사이 원래 값으로 되돌린 필드와 새 편집으로 재시도한다', async () => {
  const t = setup({ server: [memo(1, '원래')] })
  t.start()
  await t.settle()
  const open = t.gate('PATCH')
  t.server.losePatchResponse = true
  t.edit(1, { body: '첫 편집' })
  await t.runTimers(1)
  t.edit(1, { body: '원래', pinned: true })
  t.server.memos.set(1, { ...t.server.memos.get(1), color: '하늘' })
  open()
  await t.settle()
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH'), [
    ['PATCH', '/memos/1', { body: '첫 편집' }], ['PATCH', '/memos/1', { body: '원래', pinned: true }],
  ])
  assert.equal(t.server.memos.get(1).body, '원래')
  assert.equal(t.store.getState().memos[0].color, '하늘')
})

test('서버가 거절한 메모는 초안에서 다시 바꾼 필드와 함께 부분 저장한다', async () => {
  const t = setup({ server: [memo(1, '원래')] })
  t.start()
  await t.settle()
  t.server.failures.push({ method: 'PATCH', error: http(400) })
  t.edit(1, { title: '다시 저장할 제목' })
  await t.runTimers()
  const [draft] = t.exports.memoRecovery.useStore.getState().drafts
  const recovered = { ...draft.item, ...t.exports.editMemoRecovery(draft.item, { pinned: true }) }
  t.server.memos.set(1, { ...t.server.memos.get(1), body: '다른 기기의 본문' })
  await t.exports.retryMemoDraft(recovered, draft.target)
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH'), [
    ['PATCH', '/memos/1', { title: '다시 저장할 제목' }],
    ['PATCH', '/memos/1', { title: '다시 저장할 제목', pinned: true }],
  ])
  assert.equal(t.store.getState().memos[0].body, '다른 기기의 본문')
})

test('이전 서버의 태그 없는 목록과 재시작한 세션은 전체 목록을 받는다', async () => {
  const t = setup({ server: [memo(1, '기존 메모')] })
  const stop = t.start()
  await t.settle()
  t.server.sendTag = false
  t.refresh()
  await t.runTimers()
  t.server.sendTag = true
  t.refresh()
  await t.runTimers()
  stop()
  t.start()
  await t.settle()
  assert.deepEqual(t.server.pulls.map(({ conditional, status }) => [conditional, status]), [
    [false, 200], [true, 200], [false, 200], [false, 200],
  ])
})

test('메모 확정은 이전 자동 저장을 기다리고 성공 응답 후 한 번만 적용한다', async () => {
  const t = setup({ server: [memo(1, '초안', { draft: true, ledgerContext: '식비' })] })
  t.start()
  await t.settle()
  const openAutosave = t.gate('PATCH')
  t.edit(1, { body: '자동 저장할 내용' })
  await t.runTimers(1)
  t.edit(1, { body: '최종 내용' })
  const openCompletion = t.gate('PATCH')
  const completion = t.exports.completeLedgerMemo(1)
  const duplicate = t.exports.completeLedgerMemo(1)
  await t.settle()
  assert.equal(t.server.calls.filter(([method]) => method === 'PATCH').length, 1)
  openAutosave()
  await t.settle()
  assert.equal(t.store.getState().memos[0].draft, true)
  openCompletion()
  const [result, second] = await Promise.all([completion, duplicate])
  assert.equal(result.body, '최종 내용')
  assert.equal(second.draft, false)
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH').map(([, , payload]) => [payload.body, payload.complete]), [
    ['자동 저장할 내용', undefined], ['최종 내용', true],
  ])
  assert.equal(t.store.getState().memos[0].draft, false)
})

test('확정이 거절되거나 응답이 유실되어도 입력을 유지하고 같은 메모를 다시 확정한다', async () => {
  const t = setup({ server: [memo(1, '초안', { draft: true, ledgerContext: '식비' })] })
  t.start()
  await t.settle()
  t.edit(1, { body: '보존할 입력' })
  t.server.failures.push({ method: 'PATCH', error: http(400) })
  await assert.rejects(t.exports.completeLedgerMemo(1), /HTTP 400/)
  assert.equal(t.store.getState().memos[0].body, '보존할 입력')
  assert.equal(t.store.getState().memos[0].draft, true)
  t.server.losePatchResponse = true
  await assert.rejects(t.exports.completeLedgerMemo(1), /network/)
  assert.equal(t.server.memos.get(1).draft, false)
  assert.equal(t.store.getState().memos[0].draft, true)
  assert.equal((await t.exports.completeLedgerMemo(1)).draft, false)
  assert.equal(t.server.memos.size, 1)
  assert.equal(t.store.getState().memos[0].body, '보존할 입력')
})

test('확정 응답을 기다리는 중 계정이 바뀌면 새 계정 메모에 결과를 적용하지 않는다', async () => {
  const t = setup({ server: [memo(1, 'A 초안', { draft: true, ledgerContext: '식비' })] })
  t.start()
  await t.settle()
  const openCompletion = t.gate('PATCH')
  const completion = t.exports.completeLedgerMemo(1)
  const rejected = assert.rejects(completion, /로그인 상태가 변경/)
  await t.settle()
  t.switchAccount()
  t.store.setState({ memos: [memo(1, 'B 메모')] })
  openCompletion()
  await rejected
  assert.equal(t.store.getState().memos[0].body, 'B 메모')
})

test('확정 전 시작한 조회가 늦게 돌아와도 메모를 초안으로 되돌리지 않는다', async () => {
  const t = setup({ server: [memo(1, '초안', { draft: true, ledgerContext: '식비' })] })
  t.start()
  await t.settle()
  const openPull = t.gate('GET', true)
  t.refresh()
  await t.runTimers(1)
  t.server.memos.set(1, { ...t.server.memos.get(1), body: '다른 기기의 본문' })
  await t.exports.completeLedgerMemo(1)
  openPull()
  await t.settle()
  assert.equal(t.store.getState().memos[0].draft, false)
  await t.runTimers()
  assert.equal(t.store.getState().memos[0].draft, false)
  assert.equal(t.store.getState().memos[0].body, '다른 기기의 본문')
  assert.deepEqual(t.server.calls.filter(([method]) => method === 'PATCH'), [['PATCH', '/memos/1', { complete: true }]])
})

test('처음 불러오기 전에 고친 내용도 서버 값으로 덮이지 않고 저장된다', async () => {
  const t = setup({ server: [memo(1, '원래', { color: '하늘' })], local: [memo(1, '원래')] })
  const openGet = t.gate('GET')
  t.start()
  await t.settle()
  t.edit(1, { body: '불러오기 전에 고침' }) // 서버 응답이 아직 안 옴
  openGet()
  await t.settle()
  assert.equal(t.store.getState().memos[0].body, '불러오기 전에 고침')
  assert.equal(t.store.getState().memos[0].color, '하늘')
  await t.runTimers()
  assert.equal(t.server.memos.get(1).body, '불러오기 전에 고침')
})

test('처음 불러오기가 실패해도 다시 시도하고, 그동안 쓴 메모를 올린다', async () => {
  const t = setup({ server: [memo(1, '서버')], local: [memo(1, '서버')] })
  t.server.failures.push({ method: 'GET', error: network() })
  t.start()
  await t.settle()
  t.store.setState((s) => ({ memos: [...s.memos, memo(9_000, '오프라인에서 쓴 메모')] }))
  await t.runTimers()
  assert.deepEqual([...t.server.memos.values()].map((m) => m.body).sort(), ['서버', '오프라인에서 쓴 메모'])
  assert.equal(t.store.getState().memos.length, 2)
})

test('서버 연결 전 메모를 올리다 끊기면 다음에 이어서, 한 번씩만 올린다', async () => {
  const local = [memo(10, '하나'), memo(11, '둘'), memo(12, '셋')]
  const first = setup({ local, synced: false })
  first.server.failPosts = new Set([2, 3]) // 첫 번째(하나)만 올라가고 둘 · 셋은 네트워크 실패
  const stop = first.start()
  await first.settle()
  assert.deepEqual([...first.server.memos.values()].map((m) => m.body), ['하나'])
  stop() // 그 상태로 브라우저를 닫음
  // 다시 열기: 같은 브라우저 저장소 · 같은 서버
  const again = setup({ local: first.store.getState().memos, synced: false, moved: JSON.parse(first.saved.get('zip-memos-moved:u1') ?? '[]') })
  again.server.memos = first.server.memos
  again.server.next = first.server.next
  again.start()
  await again.settle()
  await again.runTimers()
  assert.deepEqual([...again.server.memos.values()].map((m) => m.body).sort(), ['둘', '셋', '하나'], '빠짐 · 중복 없음')
  assert.equal(again.saved.get('zip-memos-synced:u1'), '1')
  assert.equal(again.store.getState().memos.length, 3)
})

test('한 번 맞춘 브라우저의 옛 사본은 다시 올리지 않는다 (다른 기기에서 지운 메모가 안 되살아남)', async () => {
  const t = setup({ server: [], local: [memo(5, '다른 기기에서 지움')], synced: true })
  t.start()
  await t.settle()
  await t.runTimers()
  assert.equal(t.store.getState().memos.length, 0)
  assert.equal(t.server.calls.filter(([m]) => m === 'POST').length, 0)
})

test('같은 메모 저장은 차례대로 가서 늦게 도착한 옛 내용이 덮어쓰지 않는다', async () => {
  const t = setup({ server: [memo(1, '0')], local: [memo(1, '0')] })
  t.start()
  await t.settle()
  const openFirstPatch = t.gate('PATCH')
  t.edit(1, { body: '첫째' })
  await t.runTimers(1) // 첫째 PATCH 가 느린 채로 걸려 있음
  t.edit(1, { body: '둘째' })
  await t.runTimers(1) // 둘째는 첫째가 끝날 때까지 기다림
  openFirstPatch()
  await t.settle()
  await t.runTimers()
  assert.equal(t.server.memos.get(1).body, '둘째')
  assert.deepEqual(t.server.calls.filter(([m]) => m === 'PATCH').map(([, , b]) => b.body), ['첫째', '둘째'])
})

test('새 메모는 전체 내용으로 생성하고 등록 요청 뒤에 바꾼 필드만 서버 ID로 보낸다', async () => {
  const t = setup()
  t.start()
  await t.settle()
  const open = t.gate('POST')
  t.store.setState({ memos: [memo(9, '초기 본문', { title: '초기 제목' })] })
  await t.settle()
  t.edit(9, { pinned: true })
  open()
  await t.settle()
  await t.runTimers()
  assert.deepEqual(t.server.calls.filter(([method]) => method !== 'GET'), [
    ['POST', '/memos', { title: '초기 제목', body: '초기 본문', color: '노랑', pinned: false, checklist: false, items: [], folderId: '' }],
    ['PATCH', '/memos/100', { pinned: true }],
  ])
  assert.equal(t.store.getState().memos[0].id, 9)
  assert.equal(t.server.memos.get(100).body, '초기 본문')
})

test('한 메모 저장이 실패해도 다른 메모의 기다리던 변경은 잃지 않는다', async () => {
  const t = setup({ server: [memo(1, 'A'), memo(2, 'B')], local: [memo(1, 'A'), memo(2, 'B')] })
  t.start()
  await t.settle()
  t.server.memos.delete(1) // 다른 기기에서 1번을 지움
  t.edit(1, { body: 'A 고침' })
  t.edit(2, { body: 'B 고침' })
  await t.runTimers()
  assert.equal(t.server.memos.get(2).body, 'B 고침')
  assert.deepEqual(plain(t.store.getState().memos.map((m) => m.body)), ['B 고침'], '지워진 1번은 서버를 따라 사라지고 2번 변경은 남음')
})

test('서버가 거절한 메모는 계속 다시 보내지 않는다', async () => {
  const t = setup({ local: [memo(10, '너무 긴 메모')], synced: false })
  t.server.failures.push({ method: 'POST', error: http(400) })
  t.start()
  await t.settle()
  await t.runTimers(8)
  assert.equal(t.server.calls.filter(([m]) => m === 'POST').length, 1)
  assert.equal(t.saved.get('zip-memos-synced:u1'), '1')
  const [draft] = t.exports.memoRecovery.useStore.getState().drafts
  assert.equal(draft.item.body, '너무 긴 메모')
  assert.equal(draft.target, null)
})

test('이전 계정의 늦은 거절 응답을 새 계정 초안에 넣지 않는다', async () => {
  const t = setup({ server: [memo(1, '원본')] })
  t.start()
  await t.settle()
  const release = t.gate('PATCH')
  t.server.failures.push({ method: 'PATCH', error: http(400) })
  t.edit(1, { body: '첫 번째 회원의 입력' })
  await t.runTimers(1)
  t.switchAccount()
  release()
  await t.settle()
  assert.equal(t.exports.memoRecovery.useStore.getState().drafts.length, 0)
  assert.equal(t.saved.has('zip-memo-save-drafts:user:u2'), false)
})

test('새 메모가 거절된 뒤 서버 목록을 기다리는 동안의 편집도 같은 초안에 넣는다', async () => {
  const t = setup()
  t.start()
  await t.settle()
  const release = t.gate('POST')
  t.server.failures.push({ method: 'POST', error: http(400) })
  t.store.setState({ memos: [memo(92, '처음 입력')] })
  await t.settle()
  t.edit(92, { body: '생성 응답 전 편집' })
  release()
  await t.settle()
  const openPull = t.gate('GET')
  await t.runTimers(1)
  t.edit(92, { body: '목록 응답 전 편집' })
  openPull()
  await t.settle()
  await t.runTimers()
  const [draft] = t.exports.memoRecovery.useStore.getState().drafts
  assert.equal(draft.item.body, '목록 응답 전 편집')
  assert.equal(draft.target, null)
  assert.deepEqual(t.server.calls.filter(([method]) => method !== 'GET').map(([method]) => method), ['POST'])
})

test('새 메모를 만들자마자 고치고 지워도 서버에 남지 않는다', async () => {
  const t = setup({ server: [], local: [] })
  t.start()
  await t.settle()
  const openPost = t.gate('POST')
  t.store.setState({ memos: [memo(7_000, '')] })
  await t.settle()
  t.edit(7_000, { body: '바로 고침' })
  t.store.setState({ memos: [] })
  openPost()
  await t.settle()
  await t.runTimers()
  assert.equal(t.server.memos.size, 0)
})

test('홈 메모 순서는 새 메모가 서버 번호를 받은 뒤 서버 번호로 저장된다', async () => {
  const t = setup({ server: [memo(1, '있던 메모')], local: [memo(1, '있던 메모')] })
  t.start()
  await t.settle()
  t.store.setState((s) => ({ memos: [...s.memos, memo(8_000, '새 메모')], homeIds: [8_000, 1] }))
  await t.settle()
  await t.runTimers()
  const created = [...t.server.memos.values()].find((m) => m.body === '새 메모')
  assert.ok(created)
  assert.deepEqual(t.server.home, [String(created.id), '1'])
})

test('홈 메모 동기화에서 자동 표시와 선택 없음이 구분된다', async () => {
  const t = setup({ server: [memo(1, '있던 메모')] })
  t.start()
  await t.settle()
  assert.equal(t.store.getState().homeIds, null)

  t.store.setState({ homeIds: [] })
  await t.runTimers()
  assert.deepEqual(t.server.home, [])
  t.refresh()
  await t.runTimers()
  assert.deepEqual(plain(t.store.getState().homeIds), [])

  t.store.setState({ homeIds: null })
  await t.runTimers()
  assert.equal(t.server.home, null)
  t.refresh()
  await t.runTimers()
  assert.equal(t.store.getState().homeIds, null)
})

test('이 기기 기록 초기화는 서버 메모를 지우지 않고 다시 받아 온다', async () => {
  const t = setup({ server: [memo(1, '서버 메모')], local: [memo(1, '서버 메모')] })
  t.start()
  await t.settle()
  t.exports.withoutMemoSync(() => t.store.setState({ memos: [], homeIds: null }))
  await t.settle()
  await t.runTimers()
  assert.equal(t.server.calls.filter(([m]) => m === 'DELETE').length, 0)
  assert.deepEqual(plain(t.store.getState().memos.map((m) => m.body)), ['서버 메모'])
})
