import { useState } from 'react'
import { Button } from '@/components/ui'
import { isPending, reasonLabel, reportTargetKey, type Post, type Report, type ReportFilter, type useAdminCommunity, useAdminPostDetail } from '@/features/community'
import { isActive, type BanRecord } from '@/features/moderation'
import { getErrorMessage } from '@/lib/apiClient'
import { cx } from '@/lib/cx'
import { relTime } from '@/lib/date'
import styles from './Admin.module.css'

/** 같은 대상(글 하나 · 댓글 하나)에 들어온 신고 묶음 */
type Group = {
  key: string
  type: Report['targetType']
  postId: string | null
  /** 가짜 API 모드의 현재 게시글 */
  post?: Post
  /** 댓글이면 지금 그 글에서 몇 번째인지 (삭제됐으면 -1) */
  commentIndex: number
  author: string
  text: string
  reports: Report[]
  pending: boolean
  gone: boolean
  /** 운영자가 지운 사유 (있으면) */
  deleteReason?: string
  latest: number
}

type Props = {
  posts: Post[]
  loadPost: ReturnType<typeof useAdminCommunity>['loadPost']
  /** 신고 기록 (가짜 API 모드는 브라우저, 서버 모드는 /api/admin/reports) */
  reports: Report[]
  /** 고른 신고들을 처리: HIDDEN(삭제함) · DISMISSED(문제없음) */
  resolve: (match: (r: Report) => boolean, status: 'HIDDEN' | 'DISMISSED') => void
  records: Record<string, BanRecord>
  /** 삭제 창 (경고도 줄지 고르기) */
  onDelete: (title: string, msg: string, author: string, doDelete: (reason?: string) => Promise<unknown>, staff?: boolean, ownerId?: string) => void
  removePost: (id: string, reason?: string) => Promise<unknown>
  removeComment: (id: string, index: number, commentId?: string, reason?: string) => Promise<unknown>
  /** 보기 칸 (서버 status 로 바뀜) */
  filter: ReportFilter
  onFilterChange: (filter: ReportFilter) => void
  /** 서버 전체 개수 (처리 대기 · 처리 완료 대상 수). 없으면 이 쪽 목록으로 셈 */
  counts: { pending: number; done: number } | null
  /** 다음 쪽이 있는지, 더 보기 */
  hasNext: boolean
  loadingMore: boolean
  onLoadMore: () => void
}

/** 신고 관리: 대상별로 묶어서 신고 수 · 사유 · 내용 미리보기 · 작성자 이력을 한눈에, 바로 삭제(+경고) · 문제없음 처리 */
export function AdminReports({ posts, loadPost, reports, resolve, records, onDelete, removePost, removeComment, filter, onFilterChange, counts, hasNext, loadingMore, onLoadMore }: Props) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [loadingTarget, setLoadingTarget] = useState(false)
  const [targetError, setTargetError] = useState<{ key: string; message: string } | null>(null)

  // 서버는 대상 번호로, 가짜 API는 기존 신고 스냅샷으로 묶음
  const map = new Map<string, Group>()
  for (const r of reports) {
    const key = reportTargetKey(r)
    let g = map.get(key)
    if (!g) {
      const post = r.targetId ? undefined : posts.find((p) => p.id === r.postId)
      const commentIndex = r.targetType === 'COMMENT' && post
        ? post.comments.findIndex((c) => c.author === r.targetAuthor && c.text === r.targetText)
        : -1
      const gone = r.gone ?? (!post || (r.targetType === 'COMMENT' && commentIndex < 0))
      g = { key, type: r.targetType, postId: r.postId === null ? null : String(r.postId), post, commentIndex,
        author: r.targetAuthor, text: r.targetText, reports: [], pending: false, gone, latest: 0 }
      map.set(key, g)
    }
    g.reports.push(r)
    g.pending ||= isPending(r)
    g.deleteReason ||= r.deleteReason
    g.latest = Math.max(g.latest, r.at)
  }
  const groups = [...map.values()]
  const pendingCount = groups.filter((g) => g.pending).length
  const list = groups
    .filter((g) => (filter === 'pending' ? g.pending : filter === 'done' ? !g.pending : true))
    .sort((a, b) => Number(b.pending) - Number(a.pending) || b.reports.length - a.reports.length || b.latest - a.latest)
  const openGroup = openKey === null ? undefined : list.find((group) => group.key === openKey)
  const detail = useAdminPostDetail(openGroup && (!openGroup.gone || openGroup.type === 'COMMENT') ? openGroup.postId : null)

  const sameTarget = (g: Group) => (r: Report) => reportTargetKey(r) === g.key
  const remove = async (g: Group) => {
    const id = g.postId
    if (!id || loadingTarget) return
    setLoadingTarget(true)
    setTargetError(null)
    try {
      const post = g.post ?? await loadPost(id)
      if (!post) throw new Error('게시글을 찾지 못했어요.')
      if (g.type === 'POST') {
        onDelete('글 삭제', `"${post.title}" 글을 삭제할까요? 댓글도 함께 사라지고 되돌릴 수 없어요.`, post.author, (reason) => removePost(id, reason), undefined, post.ownerId)
      } else {
        const targetId = g.reports[0].targetId
        const index = targetId ? post.comments.findIndex((comment) => comment.id === targetId) : g.commentIndex
        const comment = post.comments[index]
        if (!comment) throw new Error('댓글을 찾지 못했어요.')
        onDelete('댓글 삭제', `"${comment.text}" 댓글을 삭제할까요? 되돌릴 수 없어요.`, comment.author,
          (reason) => removeComment(id, index, comment.id, reason), comment.staff, comment.ownerId)
      }
    } catch (error) {
      setTargetError({ key: g.key, message: getErrorMessage(error) })
    } finally {
      setLoadingTarget(false)
    }
  }

  return (
    <main className={styles.pane}>
      <div className={styles.tools}>
        <div className={styles.seg} role="tablist" aria-label="신고 보기">
          {(
            [
              ['pending', `처리 대기 ${counts ? counts.pending : pendingCount}`],
              ['done', `처리 완료 ${counts ? counts.done : groups.length - pendingCount}`],
              ['all', `전체 ${counts ? counts.pending + counts.done : groups.length}`],
            ] as const
          ).map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={filter === v} className={cx(filter === v && styles.on)} onClick={() => onFilterChange(v)}>
              {label}
            </button>
          ))}
        </div>
        <span className={styles.sub}>같은 글 · 댓글에 들어온 신고는 하나로 묶여요. 신고가 많은 것부터 보여요.</span>
      </div>

      <div className={styles.reportList}>
        {list.map((g) => {
          const rec = records[g.author]
          const reasons = Object.entries(
            g.reports.reduce<Record<string, number>>((acc, r) => {
              acc[r.reason] = (acc[r.reason] ?? 0) + 1
              return acc
            }, {}),
          ).sort((a, b) => b[1] - a[1])
          const status = g.pending ? null : g.reports.some((r) => r.status === 'HIDDEN') ? '삭제함' : '문제없음'
          const open = openKey === g.key
          const post = (open ? detail.data : undefined) ?? g.post
          return (
            <article key={g.key} className={cx(styles.reportCard, !g.pending && styles.reportDone)}>
              <div className={styles.reportHead}>
                <span className={styles.badge}>{g.type === 'POST' ? '글' : '댓글'}</span>
                <b className={styles.reportCount}>🚨 신고 {g.reports.length}건</b>
                {reasons.map(([code, n]) => (
                  <span key={code} className={cx(styles.badge, styles.ban)}>
                    {reasonLabel(code as Report['reason'])} {n > 1 && `×${n}`}
                  </span>
                ))}
                <span className={styles.reportTime}>{relTime(g.latest)}</span>
                {status && <span className={cx(styles.badge, styles.ok)}>{status}</span>}
              </div>

              <div className={styles.reportTarget}>
                {g.type === 'POST' ? (
                  <>
                    <b>{post?.title ?? g.text}</b>
                    {post && <p>{post.body}</p>}
                  </>
                ) : (
                  <>
                    <b>&ldquo;{g.text}&rdquo;</b>
                    {post && <p>글: {post.title}</p>}
                  </>
                )}
                {g.gone && g.pending && <p className={styles.hot}>이미 삭제된 내용이에요.</p>}
                {g.gone && g.deleteReason && (
                  <p className={styles.sub}>삭제 사유: {g.deleteReason}</p>
                )}
                {open && detail.loading && <p role="status">원글을 불러오고 있어요…</p>}
                {open && !g.gone && detail.error && (
                  <div role="alert">원글을 불러오지 못했어요. <Button variant="line" onClick={() => void detail.retry()}>다시 시도</Button></div>
                )}
                {targetError?.key === g.key && <p role="alert">{targetError.message}</p>}
              </div>

              <div className={styles.reportMeta}>
                작성자 <b>{g.author}</b> · 경고 {rec?.warns ?? 0}회 · 정지 {rec?.count ?? 0}회 {isActive(rec) && <span className={cx(styles.badge, styles.ban)}>정지 중</span>}
                <button type="button" className={styles.linkBtn} onClick={() => setOpenKey(open ? null : g.key)} aria-expanded={open}>
                  신고 내용 {open ? '접기' : '보기'}
                </button>
              </div>

              {open && (
                <ul className={styles.reporters}>
                  {g.reports.map((r) => (
                    <li key={r.id}>
                      <b>{r.reporter}</b> · {reasonLabel(r.reason)}
                      {r.detail && <span> — {r.detail}</span>}
                      <small> · {relTime(r.at)}</small>
                    </li>
                  ))}
                </ul>
              )}

              {g.pending && (
                <div className={styles.reportActions}>
                  {g.gone ? (
                    <Button variant="line" onClick={() => resolve(sameTarget(g), 'HIDDEN')}>
                      처리 완료로
                    </Button>
                  ) : (
                    <>
                      <Button variant="line" onClick={() => resolve(sameTarget(g), 'DISMISSED')}>
                        문제없음
                      </Button>
                      <Button variant="danger" disabled={loadingTarget} onClick={() => void remove(g)}>
                        {g.type === 'POST' ? '글 삭제' : '댓글 삭제'}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </article>
          )
        })}
        {!list.length && <p className={styles.empty}>{filter === 'pending' ? '처리할 신고가 없어요 👍' : '신고 내역이 없어요.'}</p>}
        {hasNext && (
          <Button type="button" onClick={onLoadMore} disabled={loadingMore}>{loadingMore ? '불러오는 중…' : '더 보기'}</Button>
        )}
      </div>
    </main>
  )
}
