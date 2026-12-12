import { apiClient } from '@/lib/apiClient'
import { PHOTO_TYPES } from './attachments'
import type { NeighborRow, RegionRow } from './neighborExplorer'
import type { PostSort } from './postSearch'
import type { Attachment, Comment, Post, PostDraft } from './types'

/* 커뮤니티 서버 API (frontend/API.md 7장 · backend community). VITE_USE_MOCK=false 일 때만 씀.
 * 서버 모양 → 화면 모양(Post · Comment)으로 바꾸고, 첨부는 먼저 POST /api/files 로 올린 뒤 id 로 붙여요. */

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
  body: string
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

export type ServerPostDetail = ServerPostSummary & {
  attachments: ServerAttachment[]
  /** 서버 상세 응답에는 항상 있지만, 댓글이 없는 응답(이전 서버 · 테스트 응답)도 빈 목록으로 다룸 */
  comments?: ServerComment[]
}

type PostLikeResponse = Pick<ServerPostSummary, 'liked' | 'likes'>
type SearchTermInput = { term: string }
type PopularSearchTermsResponse = { terms: string[] }

export const toComment = (c: ServerComment): Comment => ({ id: c.id, author: c.author.nickname, text: c.body, ownerId: c.author.id, reported: c.reported, staff: !!c.staff, parentId: c.parentId ?? undefined })

export const toAttachment = (a: ServerAttachment): Attachment => ({ id: a.id, name: a.name, type: a.type, size: a.size, data: a.url })

export const toPostSummary = (p: ServerPostSummary): Post => ({
  id: Number(p.id),
  region: p.region.name,
  cat: categoryName(p.category),
  title: p.title,
  body: p.body,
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

const toPostDetail = (p: ServerPostDetail): Post => ({
  ...toPostSummary(p),
  comments: (p.comments ?? []).map(toComment),
  attachments: p.attachments.map(toAttachment),
})

export type Scope = 'here' | 'near' | 'all'
type PostList<T> = { items: T[]; hasNext: boolean; suggestedQuery?: string }
export type PostPage = PostList<Post>
/** "주변 동네" 탭 안내용 동네 이름 (sido: 시 · 도 이름, 시 · 도 자체면 null) */
export type NeighborRegion = { id: string; name: string; sido: string | null }
/** GET /api/posts/neighbors: 내 동네(주거 설문 · 내 정보 주소 기준)와 이웃 동네. 동네가 없으면 region = null */
export type Neighbors = { region: NeighborRegion | null; neighbors: NeighborRegion[] }

/** 새로 붙인 첨부(data URL)는 서버에 올리고(동시에, 순서는 그대로), 이미 올린 첨부는 id 그대로 → attachmentIds.
 * 서버 첨부는 JPEG · PNG 사진만 (서버가 다시 저장하며 사진 속 정보를 지움) */
const attachmentIds = (files: Attachment[]) =>
  Promise.all(
    files.map(async (f) => {
      if (f.id) return f.id
      if (!PHOTO_TYPES.includes(f.type)) throw new Error(`사진(JPEG · PNG)만 붙일 수 있어요: ${f.name}`)
      const blob = await (await fetch(f.data)).blob()
      const form = new FormData()
      form.append('file', new File([blob], f.name, { type: f.type }))
      return (await apiClient.post<{ id: string }>('/files', form)).data.id
    }),
  )

const postBody = async (draft: PostDraft) => ({
  category: CATEGORY_CODE[draft.cat] ?? draft.cat,
  title: draft.title,
  body: draft.body,
  attachmentIds: await attachmentIds(draft.attachments),
})

function postFilters(scope: Scope, cat: string, q: string, regionId?: string) {
  return {
    scope,
    category: cat === '전체' ? undefined : (CATEGORY_CODE[cat] ?? cat),
    q: q.trim() || undefined,
    regionId: regionId || undefined,
  }
}

export const communityApi = {
  /** regionId: 다른 동네 둘러보기 — 내 동네 대신 그 동네를 기준으로 거름 */
  posts: async (scope: Scope, cat: string, q: string, sort: PostSort, page: number, signal: AbortSignal, regionId?: string): Promise<PostPage> => {
    const params = { ...postFilters(scope, cat, q, regionId), sort, page }
    const { items, ...pageInfo } = (await apiClient.get<PostList<ServerPostSummary>>('/posts', { params, signal })).data
    return { ...pageInfo, items: items.map(toPostSummary) }
  },
  myPostCount: async (signal: AbortSignal) => (await apiClient.get<{ count: number }>('/posts/my-count', { signal })).data.count,
  /** 내가 쓴 글 (공개 글, 최신순, 20개씩) */
  myPosts: async (page: number, signal: AbortSignal): Promise<PostPage> => {
    const { items, ...pageInfo } = (await apiClient.get<PostList<ServerPostSummary>>('/posts/mine', { params: { page }, signal })).data
    return { ...pageInfo, items: items.map(toPostSummary) }
  },
  /** 인기 검색어 (최근 7일 많이 검색한 순, 최대 8개) */
  searchTerms: async (signal: AbortSignal) => (await apiClient.get<PopularSearchTermsResponse>('/posts/search-terms', { signal })).data.terms,
  /** 확정한 검색어 한 번 세기 */
  recordSearchTerm: (term: string) => {
    const body: SearchTermInput = { term }
    return apiClient.post<void>('/posts/search-terms', body)
  },
  post: async (id: number) => toPostDetail((await apiClient.get<ServerPostDetail>(`/posts/${id}`)).data),
  recordView: (id: number) => apiClient.post(`/posts/${id}/views`),
  popularPosts: async () => (await apiClient.get<ServerPostSummary[]>('/posts/popular')).data.map(toPostSummary),
  trendingPosts: async (scope: Scope, cat: string, q: string, signal: AbortSignal, regionId?: string) =>
    (await apiClient.get<ServerPostSummary[]>('/posts/trending', { params: postFilters(scope, cat, q, regionId), signal })).data.map(toPostSummary),
  neighbors: async () => (await apiClient.get<Neighbors>('/posts/neighbors')).data,
  /** 전체 지역 (시 · 도 → 시 · 군 · 구). "다른 동네 주변 보기"의 선택 메뉴용 */
  regions: async () => (await apiClient.get<RegionRow[]>('/regions')).data,
  /** 고른 시 · 군 · 구와 맞닿은 지역 (주소 · 글 범위와 상관없이 둘러보기) */
  regionNeighbors: async (regionId: string) => (await apiClient.get<NeighborRow[]>(`/regions/${encodeURIComponent(regionId)}/neighbors`)).data,
  create: async (draft: PostDraft) => toPostDetail((await apiClient.post<ServerPostDetail>('/posts', await postBody(draft))).data),
  update: async (id: number, draft: PostDraft) => toPostDetail((await apiClient.patch<ServerPostDetail>(`/posts/${id}`, await postBody(draft))).data),
  remove: (id: number) => apiClient.delete(`/posts/${id}`),
  like: async (id: number, on: boolean) => (await (on ? apiClient.put : apiClient.delete)<PostLikeResponse>(`/posts/${id}/like`)).data,
  /** parentId: 답글이면 단 댓글 번호 */
  addComment: (postId: number, body: string, parentId?: string) => apiClient.post(`/posts/${postId}/comments`, parentId ? { body, parentId } : { body }),
  updateComment: (commentId: string, body: string) => apiClient.patch(`/comments/${commentId}`, { body }),
  removeComment: (commentId: string) => apiClient.delete(`/comments/${commentId}`),
  report: (targetType: 'POST' | 'COMMENT', targetId: string, reason: string, detail: string) =>
    apiClient.post('/reports', { targetType, targetId, reason, detail }),
}
