import { useEffect } from 'react'
import { useAuthStore } from '@/features/auth/store/authStore'
import { apiClient } from '@/lib/apiClient'
import { isMockApi } from '@/lib/apiMode'
import { RETRY_DELAYS, SAVE_DELAY, startListSync, type SyncId } from '@/lib/listSync'
import { createSaveRecovery } from '@/lib/saveRecovery'
import { useMemoStore } from './store'
import type { Memo, MemoChanges, MemoCreateRequest, MemoItemResponse, MemoUpdateRequest } from './types'

/* 서버 모드 메모 동기화 (frontend/API.md 12장). 화면은 지금처럼 useMemoStore 를 쓰고, 메모 목록은 공통 엔진(lib/listSync)이 서버와 맞춰요.
 * 여기서는 메모만의 것: 서버 모양 ↔ 화면 모양, 홈 메모 순서(새 메모가 서버 번호를 받은 뒤 서버 번호로 저장). */

type ServerMemo = Omit<Memo, 'id' | 'items' | 'createdAt' | 'updatedAt' | 'trashedAt'> & {
  id: string
  items: MemoItemResponse[]
  createdAt: string
  updatedAt: string
  trashedAt?: string
}

type HomeMemosResponse = { ids: string[] | null }
type MemoSyncExtra = { home: HomeMemosResponse; homeWriteVersion: number }

const toMemo = (m: ServerMemo): Memo => ({
  id: Number(m.id),
  title: m.title,
  ledgerContext: m.ledgerContext,
  draft: m.draft,
  trashedAt: m.trashedAt ? Date.parse(m.trashedAt) : undefined,
  folderId: m.folderId,
  body: m.body,
  color: m.color,
  pinned: m.pinned,
  checklist: m.checklist,
  items: m.items.map((item) => ({
    text: typeof item?.text === 'string' ? item.text : '',
    done: item?.done === true,
  })),
  createdAt: Date.parse(m.createdAt),
  updatedAt: Date.parse(m.updatedAt),
})

const fields = (m: Memo) => ({
  title: m.title, body: m.body, color: m.color, pinned: m.pinned, checklist: m.checklist, items: m.items, folderId: m.folderId ?? '',
} satisfies MemoCreateRequest)

const patchMemo = (id: SyncId, body: MemoUpdateRequest) => apiClient.patch<ServerMemo>(`/memos/${id}`, body)

function memoChanges(before: Memo, after: Memo): MemoChanges {
  const changes: MemoChanges = {}
  const changedMode = before.checklist !== after.checklist
  if (before.title !== after.title) changes.title = after.title
  if (before.body !== after.body || (changedMode && !after.checklist)) changes.body = after.body
  if (before.color !== after.color) changes.color = after.color
  if (before.pinned !== after.pinned) changes.pinned = after.pinned
  if (changedMode) changes.checklist = after.checklist
  if ((before.folderId ?? null) !== (after.folderId ?? null)) changes.folderId = after.folderId ?? null
  if ((changedMode && after.checklist) || (before.items !== after.items && (
    before.items.length !== after.items.length || after.items.some((item, index) =>
      item.text !== before.items[index].text || item.done !== before.items[index].done)
  ))) changes.items = after.items
  return changes
}

type RecoveryMemo = Memo & { changedFields?: (keyof MemoChanges)[] }

export function editMemoRecovery(memo: RecoveryMemo, patch: MemoChanges): Partial<RecoveryMemo> {
  if (!memo.changedFields) return patch
  const edited = Object.keys(memoChanges(memo, { ...memo, ...patch })) as (keyof MemoChanges)[]
  return { ...patch, changedFields: [...new Set([...memo.changedFields, ...edited])] }
}

/** 화면에서 "이 기기 기록 초기화"처럼 서버에 보내면 안 되는 변경: 보내지 않고, 끝나면 서버 값을 다시 받음 */
let externalChange: { mute: boolean; after: (() => void) | null } = { mute: false, after: null }
let settleWrites: (() => Promise<void>) | null = null
let removeMemoFolder: ((id: string) => void) | null = null
let saveLedgerMemo: ((id: number) => Promise<Memo>) | null = null
let retryMemoSave: ((item: Memo, target: SyncId | null) => Promise<void>) | null = null
export type MemoTrashAction = 'trash' | 'restore' | 'purge'
let saveTrashAction: ((id: number, action: MemoTrashAction) => Promise<void>) | null = null
export const memoRecovery = createSaveRecovery<RecoveryMemo>('zip-memo-save-drafts')
const missingMemo = '저장할 메모를 찾을 수 없어요. 메모를 다시 열어 주세요.'

export async function retryMemoDraft(item: Memo, target: SyncId | null) {
  if (!retryMemoSave) throw new Error('메모를 불러오는 중이에요. 잠시 뒤 다시 저장해 주세요.')
  await retryMemoSave(item, target)
}

export async function changeMemoTrash(id: number, action: MemoTrashAction) {
  if (!isMockApi) {
    if (!saveTrashAction) throw new Error('메모를 불러오는 중이에요. 잠시 뒤 다시 시도해 주세요.')
    return saveTrashAction(id, action)
  }
  if (action === 'purge') useMemoStore.getState().remove(id)
  else useMemoStore.setState(({ memos }) => ({
    memos: memos.map((memo) => memo.id === id ? { ...memo, trashedAt: action === 'trash' ? Date.now() : undefined } : memo),
  }))
}

export async function completeLedgerMemo(id: number): Promise<Memo> {
  if (!isMockApi) {
    if (!saveLedgerMemo) throw new Error('메모 동기화가 준비되면 다시 저장해 주세요.')
    return saveLedgerMemo(id)
  }
  const memo = useMemoStore.getState().memos.find((entry) => entry.id === id)
  if (!memo) throw new Error(missingMemo)
  const saved = { ...memo, draft: false, updatedAt: Date.now() }
  useMemoStore.setState((state) => ({ memos: state.memos.map((entry) => entry.id === id ? saved : entry) }))
  return saved
}

export async function settleMemoWrites() { await settleWrites?.() }
export function applyDeletedMemoFolder(id: string) { removeMemoFolder?.(id) }
export function withoutMemoSync(apply: () => void) {
  externalChange.mute = true
  try {
    apply()
  } finally {
    externalChange.mute = false
  }
  if (!isMockApi) memoRecovery.clear()
  externalChange.after?.()
}

/** 동기화 시작 → 멈추는 함수. useMemoServerSync 가 부르고, 테스트도 직접 불러요 */
export function startMemoSync(userId: string, setTimer: typeof setTimeout = setTimeout, clearTimer: typeof clearTimeout = clearTimeout): () => void {
  const { sessionKey } = useAuthStore.getState()
  const isCurrentSession = () => {
    const auth = useAuthStore.getState()
    return auth.user?.id === userId && auth.sessionKey === sessionKey
  }
  let homeDirty = false
  let homeWriteVersion = 0
  let homeTimer: ReturnType<typeof setTimeout> | null = null
  let writing = false
  const deletedFolders = new Set<string>()
  const withoutDeletedFolder = (memo: Memo): Memo => memo.folderId && deletedFolders.has(memo.folderId) ? { ...memo, folderId: null } : memo
  const payload = ({ folderId, ...changes }: MemoChanges) => folderId === undefined || (folderId && deletedFolders.has(folderId))
    ? changes : { ...changes, folderId: folderId ?? '' }
  const applySaved = (saved: Memo) => {
    const next = withoutDeletedFolder(saved)
    const { memos } = useMemoStore.getState()
    const current = memos.find((memo) => memo.id === saved.id)
    if (!current || (current.draft === next.draft && current.ledgerContext === next.ledgerContext && current.trashedAt === next.trashedAt
      && !Object.keys(memoChanges(current, next)).length)) return
    useMemoStore.setState({ memos: memos.map((memo) => memo === current ? next : memo) })
  }
  // Store the last server response in this login's sync instance, separate from optimistic edits.
  let snapshot: { tag: string; items: Memo[] } | undefined
  const memos = startListSync<Memo, MemoSyncExtra>({
    name: 'zip-memos',
    userId,
    read: () => useMemoStore.getState().memos,
    write: (list, extra, localOf) => {
      writing = true
      try {
        const homeIds = homeDirty || extra.homeWriteVersion !== homeWriteVersion
          ? useMemoStore.getState().homeIds
          : extra.home.ids?.map((id) => Number(localOf(Number(id)))) ?? null
        useMemoStore.setState({ memos: list.map(withoutDeletedFolder), homeIds })
      } finally {
        writing = false
      }
      if (homeDirty) saveHomeLater()
    },
    subscribe: (listener) => useMemoStore.subscribe((now, before) => now.memos !== before.memos && listener(now.memos, before.memos)),
    fetch: async () => {
      const previous = snapshot
      const version = homeWriteVersion
      const [list, home] = await Promise.all([
        apiClient.get<ServerMemo[]>('/memos', {
          params: { includeTrash: true },
          ...(previous && {
            headers: { 'If-None-Match': previous.tag },
            validateStatus: (status) => status === 200 || status === 304,
          }),
        }),
        apiClient.get<HomeMemosResponse>('/me/home-memos'),
      ])
      const extra = { home: home.data, homeWriteVersion: version }
      if (list.status === 304 && previous) return { items: previous.items, extra }
      const items = list.data.map(toMemo)
      const tag = list.headers.etag
      snapshot = typeof tag === 'string' && tag ? { tag, items } : undefined
      return { items, extra }
    },
    create: async (m) => Number((await apiClient.post<ServerMemo>('/memos', fields(m))).data.id),
    update: async (sid, m: RecoveryMemo) => {
      const changes = m.changedFields ? Object.fromEntries(m.changedFields.map((key) => [key, m[key]])) : fields(m)
      const body = payload(changes)
      if (Object.keys(body).length) await patchMemo(sid, body)
    },
    partialUpdate: {
      changes: memoChanges,
      save: async (sid, changes) => {
        const body = payload(changes)
        if (Object.keys(body).length) return toMemo((await patchMemo(sid, body)).data)
      },
      apply: applySaved,
    },
    keepRejectedUpdate: (memo) => !!memo.ledgerContext,
    onRejectedSave: (memo, target, error, changes) => memoRecovery.record({
      ...memo, changedFields: changes && Object.keys(changes) as (keyof MemoChanges)[],
    }, target, error),
    remove: (sid) => apiClient.delete(`/memos/${sid}`),
    // 다른 회원으로 바뀌는 중에 저장소가 그 회원 사본으로 바뀌어도 보내지 않음
    isMuted: () => externalChange.mute || !isCurrentSession(),
    isCurrentSession,
    setTimer,
    clearTimer,
  })
  retryMemoSave = memos.retrySave

  const updateTrash = async (id: number, action: MemoTrashAction) => {
    try {
      await memos.saveNow(id, async (serverId, item, changes) => {
        if (action === 'purge') {
          await apiClient.delete(`/memos/trash/${serverId}`)
          return item
        }
        const { data } = await patchMemo(serverId, { ...payload(changes ?? {}), trashed: action === 'trash' })
        const saved = toMemo(data)
        if ((saved.trashedAt != null) !== (action === 'trash')) throw new Error('휴지통 상태를 확인하지 못했어요. 다시 시도해 주세요.')
        return { ...saved, id }
      }, (saved) => {
        if (action === 'purge') useMemoStore.setState(({ memos }) => ({ memos: memos.filter((memo) => memo.id !== id) }))
        else applySaved(saved)
      }, '메모가 아직 저장되지 않았거나 다른 곳에서 변경됐어요. 잠시 뒤 다시 시도해 주세요.')
    } finally {
      memos.schedulePull(0)
    }
  }
  saveTrashAction = updateTrash

  const completions = new Map<number, Promise<Memo>>()
  const complete = (id: number): Promise<Memo> => {
    const pending = completions.get(id)
    if (pending) return pending
    const { sessionKey } = useAuthStore.getState()
    const checkSession = () => {
      const auth = useAuthStore.getState()
      if (!sessionKey || auth.sessionKey !== sessionKey || auth.user?.id !== userId) throw new Error('로그인 상태가 변경됐어요. 메모를 다시 열어 주세요.')
    }
    const request = memos.saveNow(id, async (serverId, _memo, changes) => {
      checkSession()
      const { data } = await patchMemo(serverId, { ...payload(changes ?? {}), complete: true })
      checkSession()
      if (data.draft !== false) throw new Error('메모 확정을 확인하지 못했어요. 다시 저장해 주세요.')
      return { ...toMemo(data), id }
    }, applySaved, missingMemo).finally(() => completions.delete(id))
    completions.set(id, request)
    return request
  }
  saveLedgerMemo = complete

  const settle = async () => {
    memos.flush()
    await Promise.all(useMemoStore.getState().memos.map((memo) => memos.settled(memo.id)))
  }
  settleWrites = settle

  const unlinkFolder = (id: string) => {
    deletedFolders.add(id)
    memos.applyServerChange(() => {
      useMemoStore.setState(({ memos }) => ({
        memos: memos.map(withoutDeletedFolder),
      }))
    })
    memos.schedulePull(0)
  }
  removeMemoFolder = unlinkFolder

  const saveHome = async () => {
    homeTimer = null
    const ids = useMemoStore.getState().homeIds
    await Promise.all((ids ?? []).map((id) => memos.settled(id)))
    if (!isCurrentSession()) return
    if (ids?.some((id) => memos.isNew(id))) return memos.schedulePull(RETRY_DELAYS[0]) // 아직 서버에 없는 메모가 있으면 나중에
    try {
      await apiClient.put<HomeMemosResponse>('/me/home-memos', { ids: ids?.map((id) => String(memos.serverId(id))) ?? null })
      if (!isCurrentSession()) return
      homeWriteVersion++
      if (useMemoStore.getState().homeIds === ids) homeDirty = false
    } catch (error) {
      memos.failed(error, () => (homeDirty = false))
    }
  }
  function saveHomeLater() {
    if (homeTimer) clearTimer(homeTimer)
    homeTimer = setTimer(() => void saveHome(), SAVE_DELAY)
  }
  const unsubscribeHome = useMemoStore.subscribe((now, before) => {
    if (writing || externalChange.mute || now.homeIds === before.homeIds || !isCurrentSession()) return
    homeDirty = true
    if (memos.ready()) saveHomeLater()
  })

  const flush = () => {
    memos.flush()
    if (homeTimer && memos.ready()) {
      clearTimer(homeTimer)
      void saveHome()
    }
  }
  const onHide = () => document.visibilityState === 'hidden' && flush()
  const onRefresh = () => memos.schedulePull(0)
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', onRefresh)
    window.addEventListener('zip-memos-refresh', onRefresh)
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onHide)
  externalChange.after = () => {
    // 이 기기 기록만 지운 것: 남은 일을 잊고 서버 값을 다시 받음
    memos.forgetPending()
    homeDirty = false
    memos.schedulePull(0)
  }

  return () => {
    flush()
    memos.stop()
    if (settleWrites === settle) settleWrites = null
    if (removeMemoFolder === unlinkFolder) removeMemoFolder = null
    if (saveLedgerMemo === complete) saveLedgerMemo = null
    if (retryMemoSave === memos.retrySave) retryMemoSave = null
    if (saveTrashAction === updateTrash) saveTrashAction = null
    unsubscribeHome()
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onHide)
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', onRefresh)
      window.removeEventListener('zip-memos-refresh', onRefresh)
    }
    if (externalChange.after) externalChange = { mute: false, after: null }
  }
}

/** 서버 모드일 때 메모를 서버와 맞춤. 앱 화면 틀(AppLayout) 한 곳에서만 부르세요 */
export function useMemoServerSync() {
  const userId = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  useEffect(() => {
    if (isMockApi || !userId || !sessionKey) return
    return startMemoSync(userId)
  }, [userId, sessionKey])
}
