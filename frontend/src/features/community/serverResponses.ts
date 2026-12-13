import type { Attachment, Comment, Post } from './types'

/* 커뮤니티 서버 응답 모양(backend community · frontend/API.md 7장)과 화면 모양(Post · Comment)으로 바꾸는 함수.
 * 요청을 보내는 쪽은 server.ts(일반) · useAdminCommunity.ts(관리자)이고, 둘 다 여기 변환을 같이 써요. */

/** 화면 주제 이름 ↔ 서버 분류 코드 */
export const CATEGORY_CODE: Record<string, string> = { 자유: 'FREE', 꿀팁: 'TIP', 질문: 'QUESTION', 동네: 'TOWN' }
const CATEGORY_NAME: Record<string, string> = Object.fromEntries(Object.entries(CATEGORY_CODE).map(([name, code]) => [code, name]))
export const categoryName = (code: string) => CATEGORY_NAME[code] ?? code

type ServerPerson = { id: string; nickname: string }
export type ServerComment = { id: string; author: ServerPerson; body: string; mine: boolean; reported: boolean; staff?: boolean; parentId?: string | null; createdAt: string }
export type ServerAttachment = { id: string; name: string; type: string; size: number; url: string }
export type ServerPostSummary = {
  id: string
  region: { id: string; name: string }
  category: string
  title: string
  /** 목록은 본문 전체 대신 사진·서식을 뺀 앞 120자를 받는다. */
  preview: string
  author: ServerPerson
  mine: boolean
  createdAt: string
  updatedAt: string
  views: number
  likes: number
  liked: boolean
  reported: boolean
  homeTip: boolean
  commentCount: number
  /** 첫 사진 주소 (목록 요약 · 상세 모두, 사진이 없으면 null) */
  thumbnail: string | null
}

export type ServerPostDetail = Omit<ServerPostSummary, 'preview'> & {
  body: string
  attachments: ServerAttachment[]
  /** 서버 상세 응답에는 항상 있지만, 댓글이 없는 응답(이전 서버 · 테스트 응답)도 빈 목록으로 다룸 */
  comments?: ServerComment[]
}

/** 글 목록 한 쪽 (일반 목록 · 내 글 · 관리자 목록). suggestedQuery 는 검색어 오타 교정 후보 */
export type PostList<T> = { items: T[]; hasNext: boolean; suggestedQuery?: string }
/** PUT · DELETE /posts/{id}/like (backend PostLikeResponse) */
export type PostLikeResponse = Pick<ServerPostSummary, 'liked' | 'likes'>
/** GET /posts/my-count (backend PostCountResponse) */
export type PostCountResponse = { count: number }
/** POST /posts/search-terms 요청 */
export type SearchTermInput = { term: string }
/** GET /posts/search-terms (backend PopularSearchTermsResponse) */
export type PopularSearchTermsResponse = { terms: string[] }

export const toComment = (c: ServerComment): Comment => ({ id: c.id, author: c.author.nickname, text: c.body, ownerId: c.author.id, reported: c.reported, staff: !!c.staff, parentId: c.parentId ?? undefined })

export const toAttachment = (a: ServerAttachment): Attachment => ({ id: a.id, name: a.name, type: a.type, size: a.size, data: a.url })

export const toPostSummary = (p: ServerPostSummary): Post => ({
  id: Number(p.id),
  region: p.region.name,
  cat: categoryName(p.category),
  title: p.title,
  body: p.preview,
  author: p.author.nickname,
  ownerId: p.author.id,
  ts: Date.parse(p.createdAt),
  views: p.views,
  likes: p.likes,
  liked: p.liked,
  reported: p.reported,
  homeTip: !!p.homeTip,
  commentCount: p.commentCount,
  comments: [],
  attachments: [],
  thumbnail: p.thumbnail ?? undefined,
})

export const toPostDetail = (p: ServerPostDetail): Post => ({
  ...toPostSummary({ ...p, preview: p.body }),
  body: p.body,
  comments: (p.comments ?? []).map(toComment),
  attachments: p.attachments.map(toAttachment),
})

/** 목록 응답을 화면 목록으로 (쪽 정보는 그대로) */
export const toPostPage = ({ items, ...pageInfo }: PostList<ServerPostSummary>): PostList<Post> => ({ ...pageInfo, items: items.map(toPostSummary) })
