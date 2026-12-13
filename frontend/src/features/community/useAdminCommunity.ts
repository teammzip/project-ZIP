import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { isMockApi, useAuthStore } from '@/features/auth'
import { apiClient } from '@/lib/apiClient'
import { useReportStore, type Report, type ReportReason } from './reports'
import { CATEGORY_CODE, categoryName, toAttachment, toComment, type PostList, type ServerAttachment, type ServerComment } from './serverResponses'
import { useCommunityStore } from './store'
import type { Post } from './types'
import { useRegionList } from './useCommunity'

/* 관리자 화면(게시글 관리 · 신고 관리)의 커뮤니티 데이터 · 동작.
 * 가짜 API 모드는 이 브라우저(useCommunityStore · useReportStore), 서버 모드는 /api/admin/** (role = ADMIN). */

type ServerReport = {
  id: string
  targetType: 'POST' | 'COMMENT'
  targetId: string
  postId: string | null
  target: { title?: string; text?: string; author: string; deleted: boolean; deleteReason?: string | null }
  reason: ReportReason
  detail: string
  reporter: { id: string; nickname: string }
  status: 'RECEIVED' | 'HIDDEN' | 'DISMISSED'
  createdAt: string
}

const toReport = (r: ServerReport): Report => ({
  id: r.id,
  targetType: r.targetType,
  postId: r.postId,
  targetId: r.targetId,
  gone: r.target.deleted,
  deleteReason: r.target.deleteReason ?? undefined,
  targetAuthor: r.target.author,
  targetText: r.target.title ?? r.target.text ?? '',
  reason: r.reason,
  detail: r.detail,
  reporter: r.reporter.nickname,
  at: Date.parse(r.createdAt),
  status: r.status,
})

const KEY = ['admin', 'community'] as const

/** GET /admin/posts 한 줄 (일반 목록과 달리 신고 수가 있고 본문 · 공감 여부는 없음) */
type AdminPostSummaryResponse = {
  id: string
  region: { id: string; name: string }
  category: string
  title: string
  author: { id: string; nickname: string }
  createdAt: string
  likes: number
  commentCount: number
  reportCount: number
}

/** GET /admin/posts/{id} */
type AdminPostDetailResponse = Pick<AdminPostSummaryResponse, 'id' | 'title' | 'author'> & {
  body: string
  comments: ServerComment[]
  attachments: ServerAttachment[]
}

export type AdminPostRow = Pick<Post, 'region' | 'cat' | 'title' | 'author' | 'ownerId' | 'ts' | 'likes'> & {
  id: string
  commentCount: number
  reportCount: number
}
type AdminPostDetail = Pick<Post, 'title' | 'author' | 'ownerId' | 'body' | 'comments' | 'attachments'>
export type AdminPostFilters = { category: string; regionId: string; q: string; reportedOnly: boolean; page: number }

const detailOptions = (session: string | null, id: string | null) => queryOptions({
  queryKey: [...KEY, session, 'post', id],
  queryFn: async ({ signal }): Promise<AdminPostDetail> => {
    const data = (await apiClient.get<AdminPostDetailResponse>(`/admin/posts/${id}`, { signal })).data
    return { title: data.title, author: data.author.nickname, ownerId: data.author.id, body: data.body,
      comments: data.comments.map(toComment), attachments: data.attachments.map(toAttachment) }
  },
  retry: false,
})

export function useAdminPostDetail(id: string | null) {
  const session = useAuthStore((s) => s.sessionKey)
  const localPost = useCommunityStore((s) => isMockApi && id ? s.posts.find((post) => String(post.id) === id) : undefined)
  const query = useQuery({ ...detailOptions(session, id), enabled: !isMockApi && !!session && !!id })
  return { data: isMockApi ? localPost : query.data, loading: !isMockApi && !!id && query.isPending,
    error: query.isError, retry: query.refetch }
}

export function useAdminPosts(filters: AdminPostFilters, active: boolean) {
  const session = useAuthStore((s) => s.sessionKey)
  const params = {
    category: CATEGORY_CODE[filters.category] || undefined,
    regionId: filters.regionId || undefined,
    q: filters.q || undefined,
    reportedOnly: filters.reportedOnly || undefined,
    page: filters.page,
  }
  const enabled = !isMockApi && !!session && active
  const query = useQuery({
    queryKey: [...KEY, session, 'posts', params],
    queryFn: async ({ signal }) => (await apiClient.get<PostList<AdminPostSummaryResponse>>('/admin/posts', { params, signal })).data,
    enabled,
  })
  const regions = useRegionList(enabled)
  const regionNames = new Map(regions.data?.map((r) => [r.id, r.name]))
  const regionOptions = (regions.data ?? []).map((r) => ({ id: r.id, name: r.parentId && regionNames.has(r.parentId)
    ? `${regionNames.get(r.parentId)} ${r.name}` : r.name })).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  const rows: AdminPostRow[] = (query.data?.items ?? []).map((p) => ({
    id: p.id, region: p.region.name, cat: categoryName(p.category), title: p.title, author: p.author.nickname,
    ownerId: p.author.id, ts: Date.parse(p.createdAt), likes: p.likes, commentCount: p.commentCount, reportCount: p.reportCount,
  }))
  return { rows, regionOptions, regionError: regions.isError, retryRegions: regions.refetch, categories: Object.keys(CATEGORY_CODE),
    hasNext: !!query.data?.hasNext,
    emptyLaterPage: enabled && params.page > 0 && query.isSuccess && query.fetchStatus === 'idle' && query.data.items.length === 0,
    loading: query.isPending, error: query.isError, retry: query.refetch }
}

export function useAdminCommunity(me: string) {
  const client = useQueryClient()
  const session = useAuthStore((s) => s.sessionKey)
  const local = useCommunityStore()
  const localReports = useReportStore((s) => s.reports)
  const resolveLocal = useReportStore((s) => s.resolve)

  const serverReports = useQuery({
    queryKey: [...KEY, session, 'reports'],
    queryFn: async ({ signal }) => (await apiClient.get<ServerReport[]>('/admin/reports', { signal })).data,
    enabled: !isMockApi && !!session,
  })
  // 관리자 목록과 회원 화면 목록을 같이 새로
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: KEY }), client.invalidateQueries({ queryKey: ['community'] })])

  const posts = isMockApi ? local.posts : []
  const reports = isMockApi ? localReports : (serverReports.data ?? []).map(toReport)

  return {
    posts,
    reports,
    /** 신고 목록 조회 상태 */
    loading: serverReports.isLoading,
    error: serverReports.isError,
    loadPost: (id: string) => isMockApi ? Promise.resolve(local.posts.find((p) => String(p.id) === id))
      : client.fetchQuery(detailOptions(session, id)),
    /** 글 삭제 (관련 신고는 '삭제함'). reason = 삭제 사유 (서버에 남음) */
    removePost: async (id: string, reason?: string) => {
      if (isMockApi) {
        local.removePost(Number(id))
        resolveLocal((r) => r.postId === Number(id), 'HIDDEN')
        return
      }
      await apiClient.delete(`/admin/posts/${id}`, { params: reason ? { reason } : undefined })
      await refresh()
    },
    /** 댓글 삭제 (관련 신고는 '삭제함') */
    removeComment: async (id: string, index: number, commentId?: string, reason?: string) => {
      if (isMockApi) {
        const postId = Number(id)
        const c = local.posts.find((p) => p.id === postId)?.comments[index]
        local.removeComment(postId, index)
        if (c) resolveLocal((r) => r.targetType === 'COMMENT' && r.postId === postId && r.targetAuthor === c.author && r.targetText === c.text, 'HIDDEN')
        return
      }
      if (!commentId) throw new Error('댓글 번호를 찾지 못했어요.')
      await apiClient.delete(`/admin/comments/${commentId}`, { params: reason ? { reason } : undefined })
      await refresh()
    },
    /** 운영자로 댓글 쓰기 */
    addStaffComment: async (id: string, text: string) => {
      if (isMockApi) {
        local.addComment(Number(id), me, text, true)
        return
      }
      await apiClient.post(`/admin/posts/${id}/comments`, { body: text })
      await refresh()
    },
    /** 신고 처리: 고른 신고들의 대상(글 · 댓글)별로 한꺼번에 HIDDEN(숨김) · DISMISSED(문제없음) */
    resolve: async (match: (r: Report) => boolean, status: 'HIDDEN' | 'DISMISSED') => {
      if (isMockApi) return resolveLocal(match, status)
      const targets = new Map<string, { targetType: string; targetId: string }>()
      for (const r of reports.filter(match)) {
        const targetId = r.targetId
        if (targetId) targets.set(`${r.targetType}:${targetId}`, { targetType: r.targetType, targetId })
      }
      await Promise.all([...targets.values()].map((t) => apiClient.patch('/admin/reports', { status }, { params: t })))
      await refresh()
    },
  }
}
