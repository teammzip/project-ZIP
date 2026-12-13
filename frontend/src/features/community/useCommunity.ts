import { useCallback } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { isMockApi, useAuthStore } from '@/features/auth'
import { getErrorMessage } from '@/lib/apiClient'
import { STORAGE_FULL } from './attachments'
import type { PostSort } from './postSearch'
import { useReportStore, type ReportReason } from './reports'
import { communityApi, type PostPage, type Scope } from './server'
import { useCommunityStore } from './store'
import { isMine, type Post, type PostDraft } from './types'

/* 커뮤니티 데이터 · 동작을 한 곳에서: 가짜 API 모드는 이 브라우저(useCommunityStore), 서버 모드는 서버 API.
 * 화면(CommunityBoard · PostDetail)은 어느 모드인지 몰라도 돼요. */

const KEY = ['community'] as const

export function useMyPostCount() {
  const userId = useAuthStore((state) => state.user?.id)
  const sessionKey = useAuthStore((state) => state.sessionKey)
  const localCount = useCommunityStore((state) => isMockApi && sessionKey ? state.posts.filter((post) => isMine(post, userId)).length : undefined)
  const { data, isError } = useQuery({
    queryKey: [...KEY, 'my-post-count', userId, sessionKey],
    queryFn: ({ signal }) => communityApi.myPostCount(signal),
    enabled: !isMockApi && !!userId && !!sessionKey,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
  return { count: isMockApi ? localCount : data, isError: !isMockApi && isError }
}

/** "다른 동네 주변 보기": 전체 지역 목록 (패널을 열 때만, 거의 바뀌지 않아 오래 보관) */
export function useRegionList(enabled: boolean) {
  return useQuery({ queryKey: ['regions'], queryFn: communityApi.regions, enabled: !isMockApi && enabled, staleTime: 60 * 60_000 })
}

/** "다른 동네 주변 보기": 고른 시 · 군 · 구의 이웃 */
export function useRegionNeighbors(regionId: string | null) {
  return useQuery({
    queryKey: ['regions', regionId, 'neighbors'],
    queryFn: () => communityApi.regionNeighbors(regionId!),
    enabled: !isMockApi && !!regionId,
    staleTime: 60 * 60_000,
  })
}

/** 서버 모드 "주변 동네" 탭 안내: 내 동네와 이웃 동네 이름 (주거 설문 · 내 정보 주소로 정해진 동네 기준 — 글 목록 near 와 같은 기준) */
export function useServerNeighbors(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'neighbors'],
    queryFn: communityApi.neighbors,
    enabled: !isMockApi && enabled,
    staleTime: 60_000,
  })
}

/** 서버 모드 글 목록 (동네 범위 · 주제 · 검색은 서버가 걸러 줌, 20개씩 더 보기) */
/** regionId: 다른 동네 둘러보기 (그 동네 글만 · scope 는 here 로) */
export function useServerPosts(scope: Scope, cat: string, q: string, sort: PostSort, regionId?: string) {
  return useInfiniteQuery({
    queryKey: [...KEY, 'posts', sort, scope, cat, q, regionId ?? null],
    queryFn: ({ pageParam, signal }) => communityApi.posts(regionId ? 'here' : scope, cat, q, sort, pageParam, signal, regionId),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasNext ? pages.length : undefined),
    enabled: !isMockApi,
    staleTime: 30_000,
  })
}

/** 내가 쓴 글 (공개 글, 최신순). 서버 모드는 20개씩 더 보기, 가짜 API 모드는 이 브라우저에 쓴 내 글.
 * 글을 쓰거나 고치거나 지우면 KEY 전체를 다시 받아서 이 목록도 같이 바뀜 */
export function useMyPosts() {
  const userId = useAuthStore((state) => state.user?.id)
  const sessionKey = useAuthStore((state) => state.sessionKey)
  const localPosts = useCommunityStore((state) => state.posts)
  const server = useInfiniteQuery({
    queryKey: [...KEY, 'my-posts', userId, sessionKey],
    queryFn: ({ pageParam, signal }) => communityApi.myPosts(pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasNext ? pages.length : undefined),
    enabled: !isMockApi && !!userId && !!sessionKey,
    staleTime: 0,
  })
  if (isMockApi) {
    const mine = localPosts.filter((post) => isMine(post, userId)).sort((a, b) => b.ts - a.ts)
    return { posts: mine, isLoading: false, isError: false, hasMore: false, loadMore: () => {}, loadingMore: false }
  }
  const posts = [...new Map(server.data?.pages.flatMap((page) => page.items.map((post) => [post.id, post] as const))).values()]
  return {
    posts,
    isLoading: server.isLoading,
    isError: server.isError,
    hasMore: !!server.hasNextPage,
    loadMore: () => void server.fetchNextPage(),
    loadingMore: server.isFetchingNextPage,
  }
}

/** 서버 모드 글 하나 (댓글 · 첨부 포함) */
export function useServerPost(id: number | null) {
  return useQuery({
    queryKey: [...KEY, 'post', id],
    queryFn: () => communityApi.post(id!),
    enabled: !isMockApi && !!id,
  })
}

export function usePopularPosts(userId: string | undefined, region: string) {
  return useQuery({
    queryKey: [...KEY, 'popular-posts', userId, region],
    queryFn: communityApi.popularPosts,
    enabled: !isMockApi && !!userId,
  })
}

export function useTrendingPosts(month: string, scope: Scope, cat: string, q: string, enabled: boolean, regionId?: string) {
  const sessionKey = useAuthStore((state) => state.sessionKey)
  const homeRegionId = useAuthStore((state) => state.user?.region?.id)
  const range = regionId ? 'here' : scope
  return useQuery({
    queryKey: [...KEY, 'trending-posts', sessionKey, month, range, cat, q, regionId ?? null, homeRegionId ?? null],
    queryFn: ({ signal }) => communityApi.trendingPosts(range, cat, q, signal, regionId),
    enabled: enabled && !isMockApi && !!sessionKey,
  })
}

/** 결과: 성공이면 null, 실패면 화면에 보일 문구 */
type Result = Promise<string | null>

/** 글 · 댓글 · 공감 · 신고 동작. 서버 모드는 저장 뒤 목록 · 글을 다시 받아요 (공감은 받은 숫자로 바로 고침) */
export function useCommunityActions() {
  const client = useQueryClient()
  const local = useCommunityStore()
  const recordLocalView = local.recordView
  const recordView = useCallback((id: number) => {
    if (isMockApi) {
      recordLocalView(id)
      return
    }
    void communityApi.recordView(id)
      // 오늘 이미 본 글 · 내 글은 서버가 세지 않아 목록을 다시 받지 않아요
      .then((result) => (result.counted ? client.invalidateQueries({ queryKey: [...KEY, 'posts', 'views'] }) : undefined))
      .catch(() => undefined)
  }, [client, recordLocalView])
  const addLocalReport = useReportStore((s) => s.add)
  const refresh = () => client.invalidateQueries({ queryKey: KEY })
  /** onConflict: 409 일 때 돌려줄 값 (그때도 목록은 새로 받음) */
  const run = async (work: () => Promise<unknown>, onConflict?: string): Result => {
    try {
      await work()
      await refresh()
      return null
    } catch (error) {
      if (onConflict && (error as { response?: { status?: number } }).response?.status === 409) {
        await refresh()
        return onConflict
      }
      return getErrorMessage(error)
    }
  }
  /** 공감 결과를 열린 글 · 목록 캐시에 바로 넣음 (목록 전체를 다시 받지 않음) */
  const setLike = (id: number, liked: boolean, likes: number) => {
    const patch = (p: Post) => (p.id === id ? { ...p, liked, likes } : p)
    client.setQueryData<Post>([...KEY, 'post', id], (p) => p && patch(p))
    client.setQueriesData<InfiniteData<PostPage>>({ queryKey: [...KEY, 'posts'] }, (data) =>
      data && { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(patch) })) },
    )
  }

  return {
    recordView,
    /** 새 글: 성공이면 null, 실패면 화면에 보일 문구 (가짜 API 모드에서 저장 공간이 부족하면 STORAGE_FULL 문구) */
    addPost: (draft: PostDraft, region: string, author: string): Result =>
      isMockApi ? Promise.resolve(local.addPost({ ...draft, region, author }) ? null : STORAGE_FULL) : run(() => communityApi.create(draft)),
    updatePost: (post: Post, draft: PostDraft): Result =>
      isMockApi ? Promise.resolve(local.updatePost(post.id, draft) ? null : STORAGE_FULL) : run(() => communityApi.update(post.id, draft)),
    removePost: (post: Post): Result => (isMockApi ? (local.removePost(post.id), Promise.resolve(null)) : run(() => communityApi.remove(post.id))),
    toggleLike: async (post: Post): Result => {
      if (isMockApi) return (local.toggleLike(post.id), null)
      try {
        const result = await communityApi.like(post.id, !post.liked)
        setLike(post.id, result.liked, result.likes)
        void client.invalidateQueries({ queryKey: [...KEY, 'posts', 'popular'] })
        void client.invalidateQueries({ queryKey: [...KEY, 'trending-posts'] })
        return null
      } catch (error) {
        return getErrorMessage(error)
      }
    },
    /** replyTo: 답글이면 단 댓글의 순서 */
    addComment: (post: Post, author: string, text: string, replyTo?: number): Result =>
      isMockApi
        ? (local.addComment(post.id, author, text, false, replyTo), Promise.resolve(null))
        : run(() => communityApi.addComment(post.id, text, replyTo !== undefined ? post.comments[replyTo]?.id : undefined)),
    updateComment: (post: Post, index: number, text: string): Result => {
      const comment = post.comments[index]
      if (isMockApi || !comment?.id) return (local.updateComment(post.id, index, text), Promise.resolve(null))
      return run(() => communityApi.updateComment(comment.id!, text))
    },
    removeComment: (post: Post, index: number): Result => {
      const comment = post.comments[index]
      if (isMockApi || !comment?.id) return (local.removeComment(post.id, index), Promise.resolve(null))
      return run(() => communityApi.removeComment(comment.id!))
    },
    /** 신고: 성공이면 null, 이미 신고했으면 'DUPLICATE', 그 밖은 오류 문구 */
    report: async (post: Post, commentIndex: number | undefined, reason: ReportReason, detail: string, reporter: string): Result => {
      const comment = commentIndex !== undefined ? post.comments[commentIndex] : undefined
      if (isMockApi) {
        const ok = addLocalReport({
          targetType: comment ? 'COMMENT' : 'POST', postId: post.id, commentIndex,
          targetAuthor: comment ? comment.author : post.author, targetText: comment ? comment.text : post.title,
          reason, detail, reporter,
        })
        return ok ? null : 'DUPLICATE'
      }
      return run(() => communityApi.report(comment ? 'COMMENT' : 'POST', comment ? comment.id! : String(post.id), reason, detail), 'DUPLICATE')
    },
  }
}
