import { queryOptions, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { isMockApi, useAuthStore } from '@/features/auth'
import { apiClient } from '@/lib/apiClient'
import { isPending, reportTargetKey, useReportStore, type Report, type ReportReason } from './reports'
import { CATEGORY_CODE, categoryName, toAttachment, toComment, type PostList, type ServerAttachment, type ServerComment } from './serverResponses'
import type { CommentCreateRequest } from './server'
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

/** 신고 탭 칸: 처리 대기 · 처리 완료 · 전체 (서버 status 로 바뀜) */
export type ReportFilter = 'pending' | 'done' | 'all'
const REPORT_STATUS: Record<ReportFilter, string | undefined> = { pending: 'RECEIVED', done: 'DONE', all: undefined }
/** 신고 목록은 대상(글 · 댓글) 묶음 단위로 이 개수씩 받아요 */
const REPORT_PAGE_SIZE = 20

type ServerReportPage = { items: ServerReport[]; hasNext: boolean }
type ServerReportCounts = { pending: number; done: number }

/** GET /admin/posts 한 줄 */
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

/** 게시글 관리에서 펼친 글의 신고 (글 + 그 글의 댓글, 모든 처리 상태). 목 API 는 이 브라우저의 신고 전체 */
export function useAdminPostReports(postId: string | null) {
  const session = useAuthStore((s) => s.sessionKey)
  const localReports = useReportStore((s) => s.reports)
  const query = useQuery({
    queryKey: [...KEY, session, 'post-reports', postId],
    queryFn: async ({ signal }) => {
      const items: ServerReport[] = []
      for (let page = 0; ; page += 1) {
        const { data } = await apiClient.get<ServerReportPage>('/admin/reports', { params: { postId, page, size: 50 }, signal })
        items.push(...data.items)
        if (!data.hasNext) return items
      }
    },
    enabled: !isMockApi && !!session && !!postId,
  })
  return { reports: isMockApi ? localReports : (query.data ?? []).map(toReport), loading: query.isLoading, error: query.isError, retry: query.refetch }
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

export function useAdminCommunity(me: string, reportFilter: ReportFilter = 'pending', reportsActive = true) {
  const client = useQueryClient()
  const session = useAuthStore((s) => s.sessionKey)
  const local = useCommunityStore()
  const localReports = useReportStore((s) => s.reports)
  const resolveLocal = useReportStore((s) => s.resolve)

  const serverReports = useInfiniteQuery({
    queryKey: [...KEY, session, 'reports', reportFilter],
    queryFn: async ({ pageParam, signal }) => (await apiClient.get<ServerReportPage>('/admin/reports', {
      params: { status: REPORT_STATUS[reportFilter], page: pageParam, size: REPORT_PAGE_SIZE }, signal,
    })).data,
    initialPageParam: 0,
    getNextPageParam: (last, _pages, lastPage) => (last.hasNext ? lastPage + 1 : undefined),
    // 목록은 신고 탭을 열 때만 받음 (배지는 아래 건수 조회)
    enabled: !isMockApi && !!session && reportsActive,
  })
  const serverCounts = useQuery({
    queryKey: [...KEY, session, 'report-counts'],
    queryFn: async ({ signal }) => (await apiClient.get<ServerReportCounts>('/admin/reports/counts', { signal })).data,
    enabled: !isMockApi && !!session,
  })
  // 관리자 목록과 회원 화면 목록을 같이 새로
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: KEY }), client.invalidateQueries({ queryKey: ['community'] })])

  const posts = isMockApi ? local.posts : []
  const reports = isMockApi ? localReports : (serverReports.data?.pages ?? []).flatMap((page) => page.items).map(toReport)
  /** 탭 배지 · 탭 개수: 처리 대기 대상 수 · 처리 완료 대상 수 (서버는 전체 기준으로 셈) */
  const reportCounts = isMockApi ? null : (serverCounts.data ?? null)
  const pendingTargets = isMockApi ? new Set(localReports.filter(isPending).map(reportTargetKey)).size : (serverCounts.data?.pending ?? 0)

  return {
    posts,
    reports,
    /** 신고 목록 조회 상태 (건수 조회 실패도 오류로 알림: 배지 0 으로 보이지 않게) */
    loading: serverReports.isLoading,
    error: serverReports.isError || serverCounts.isError,
    reportCounts,
    pendingTargets,
    reportsHasNext: serverReports.hasNextPage,
    reportsLoadingMore: serverReports.isFetchingNextPage,
    /** 신고 목록 다음 쪽 */
    loadMoreReports: () => serverReports.fetchNextPage(),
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
      const request: CommentCreateRequest = { body: text }
      await apiClient.post<ServerComment>(`/admin/posts/${id}/comments`, request)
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
