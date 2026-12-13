/* 메모 모양 (서버 모드는 DB memos 표 — frontend/API.md 12번, features/memo/sync.ts) */
export type MemoItem = { text: string; done: boolean }
/** 기존 저장 항목은 추가 속성이나 빠진 필드가 포함된 JSON 그대로 받을 수 있다. */
export type MemoItemResponse = MemoItem | Record<string, unknown> | null
export type MemoFolder = { id: string; name: string }

export type Memo = {
  id: number
  title: string
  ledgerContext?: string | null
  draft?: boolean
  trashedAt?: number
  folderId?: string | null
  /** 글 메모 내용 (checklist 가 false 일 때) */
  body: string
  /** MEMO_COLORS 의 이름 */
  color: string
  /** 맨 위에 고정 */
  pinned: boolean
  /** true 면 items(줄마다 체크)를 씀 */
  checklist: boolean
  items: MemoItem[]
  createdAt: number
  updatedAt: number
}

export type MemoChanges = Partial<Pick<Memo, 'title' | 'body' | 'color' | 'pinned' | 'checklist' | 'items' | 'folderId'>>

export type MemoCreateRequest = {
  title?: string | null
  body?: string | null
  color?: string | null
  pinned?: boolean | null
  checklist?: boolean | null
  items?: { text: string; done?: boolean | null }[] | null
  folderId?: string | null
}

export type MemoUpdateRequest = MemoCreateRequest & {
  complete?: boolean | null
  trashed?: boolean | null
}
