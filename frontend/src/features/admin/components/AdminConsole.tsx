import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Button, Modal } from '@/components/ui'
import { plainBody, reasonLabel, type AdminPostFilters, type AdminPostRow, type Report, type ReportFilter, useAdminCommunity, useAdminPostDetail, useAdminPostReports, useAdminPosts } from '@/features/community'
import { reviewApi, reviewKeys } from '@/features/map'
import { AdminNotices } from '@/features/notice'
import { AdminInquiries } from '@/features/support'
import { banLabel, fmtAt, isActive, useAdminModeration, type AdminMemberFilters, type BanRecord } from '@/features/moderation'
import { isMockApi } from '@/lib/apiMode'
import { getErrorMessage } from '@/lib/apiClient'
import { cx } from '@/lib/cx'
import { relTime } from '@/lib/date'
import { AdminReports } from './AdminReports'
import { AdminReviewReports } from './AdminReviewReports'
import styles from './Admin.module.css'

/* 관리자 화면
 * - 회원 관리: 경고 · 기간/영구 정지 · 해제, 정지/경고 횟수 기록 · 검색 · 정렬, 여러 명 한꺼번에 정지, 조치 이력
 * - 게시글 관리: 분류 · 동네 · 검색어로 거르기, 내용·댓글 펼쳐 보기, 글·댓글 삭제 + 작성자 경고/정지
 * 가짜 API 모드에서는 회원 목록 대신 글 · 댓글 작성자와 브라우저에 저장된 제재 기록을 보여 줘요. */

type Tab = 'members' | 'reports' | 'reviews' | 'posts' | 'inquiries' | 'notices'
/** 고른 조치: null = 조치 안 함, 'warn' = 경고, 0 = 영구 정지, 그 밖 = 정지 일수 */
type Action = null | 'warn' | number
type DialogState = {
  title: string
  msg: string
  okText: string
  /** 경고만 (기간 고르기 없음) */
  warnOnly?: boolean
  /** 글 · 댓글 삭제 창: 삭제가 중심이고, 작성자에게는 '경고도 주기' 체크만 (정지는 회원 관리에서) */
  deleteFor?: { author: string; banned: boolean; staff?: boolean }
  initial: string
  /** reason = 경고 · 정지 사유, deleteReason = 삭제 창에서 적은 삭제 사유 */
  onOk: (action: Action, reason: string, deleteReason?: string) => void
}

/** 아이디가 없는 소셜 가입 회원에게 보여 줄 가입 방식 이름 */
const PROVIDER_LABEL: Record<string, string> = { KAKAO: '카카오 로그인', GOOGLE: '구글 로그인', NAVER: '네이버 로그인' }

type Member = { id?: string; nick: string; uid: string; provider?: string; posts: number; cmts: number; count: number; warns: number; rec: BanRecord | null; active: boolean; joined?: string }
const DEFAULT_FILTERS: AdminMemberFilters = { q: '', status: '', minBans: '', minWarns: '', sort: 'activity' }
const DEFAULT_POST_FILTERS: AdminPostFilters = { category: '', regionId: '', q: '', reportedOnly: false, page: 0 }
const MAX_PAGE = 10_000
const minimumInput = (value: string) => value === '' ? '' : String(Math.min(1000, Math.max(0, Math.trunc(Number(value)))))

/** 시안이라 가입 기록이 없어서 닉네임으로 정한 예시 가입일 (실제로는 users.created_at) */
function joinedAt(nick: string) {
  let h = 0
  for (const ch of nick) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const d = new Date(new Date(2026, 9, 1).getTime() - (20 + (h % 380)) * 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const actionText = (e: { warn?: boolean; days: number | null }) => (e.warn ? '경고' : e.days ? `${e.days}일 정지` : '영구 정지')

export function AdminConsole({ me, onLogout, logoutPending }: { me: string; onLogout: () => void; logoutPending?: boolean }) {
  const [reportFilter, setReportFilter] = useState<ReportFilter>('pending')
  const [tab, setTab] = useState<Tab>('members')
  const admin = useAdminCommunity(me, reportFilter, tab === 'reports')
  const { posts, reports } = admin
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [postFilters, setPostFilters] = useState(DEFAULT_POST_FILTERS)
  const [postSearch, setPostSearch] = useState('')
  const [openPost, setOpenPost] = useState<string | null>(null)
  const postKeyword = postFilters.q.trim()
  const postSearchPending = !isMockApi && postKeyword !== postSearch
  useEffect(() => {
    if (!postSearchPending) return
    const timer = window.setTimeout(() => setPostSearch(postKeyword), 300)
    return () => window.clearTimeout(timer)
  }, [postKeyword, postSearchPending])
  const postList = useAdminPosts({ ...postFilters, q: postSearch }, tab === 'posts' && !postSearchPending)
  if (postFilters.page > 0 && postList.emptyLaterPage) {
    setPostFilters({ ...postFilters, page: 0 })
    setOpenPost(null)
  }
  const postDetail = useAdminPostDetail(tab === 'posts' ? openPost : null)
  const postReports = useAdminPostReports(tab === 'posts' ? openPost : null)
  const keyword = filters.q.trim()
  const searchPending = !isMockApi && keyword !== search
  useEffect(() => {
    if (isMockApi || !searchPending) return
    const timer = window.setTimeout(() => setSearch(keyword), 300)
    return () => window.clearTimeout(timer)
  }, [keyword, searchPending])
  const authorNames = tab === 'posts'
    ? [...postList.rows.map((post) => post.author), ...(postDetail.data?.comments.map((comment) => comment.author) ?? [])]
    : tab === 'reports' ? reports.map((report) => report.targetAuthor) : []
  const moderation = useAdminModeration({ ...filters, q: search }, page, tab === 'members' && !searchPending, authorNames)
  const { records, ban, warn, unban, server } = moderation
  // 처리 대기 신고 = 신고가 들어온 대상(글 · 댓글 · 장소 리뷰) 중 아직 처리 안 한 것. 탭 배지는 그 탭의 대상만 셈
  const pendingTargets = admin.pendingTargets
  const reviewCounts = useQuery({ queryKey: reviewKeys.adminCounts, queryFn: reviewApi.adminReportCounts, staleTime: 10_000 })
  const pendingReviews = reviewCounts.data?.pending
  /** 글 · 댓글을 지우면 거기 들어온 신고도 '삭제함'으로 처리 */
  const deletePost = (id: string, reason?: string) => admin.removePost(id, reason).then(moderation.refresh)
  const deleteComment = (id: string, index: number, commentId?: string, reason?: string) => admin.removeComment(id, index, commentId, reason).then(moderation.refresh)
  /** staff = 운영자 댓글 (경고 고르기 없이 삭제만) */
  const confirmDelete = (title: string, msg: string, author: string, doDelete: (reason?: string) => Promise<unknown>, staff?: boolean, ownerId?: string) =>
    setDialog({
      title,
      msg,
      okText: '삭제',
      deleteFor: { author, banned: isActive(records[author]), staff },
      initial: 'none',
      onOk: (a, reason, deleteReason) => {
        void doDelete(deleteReason || undefined).then(() => act(author, a, reason, ownerId))
          .catch((error) => window.alert(getErrorMessage(error)))
      },
    })

  // 가짜 API의 회원 목록 = 글·댓글 작성자 + 브라우저에 제재 기록이 있는 회원
  const map = new Map<string, Member>()
  const get = (nick: string) => {
    if (!map.has(nick)) map.set(nick, { nick, uid: '', posts: 0, cmts: 0, count: 0, warns: 0, rec: null, active: false })
    return map.get(nick)!
  }
  if (!server) {
    for (const p of posts) {
      get(p.author).posts++
      for (const c of p.comments) get(c.author).cmts++
    }
    Object.keys(records).forEach(get)
    map.delete(me)
  }
  const members = server?.members ?? [...map.values()].map((m) => {
    const rec = records[m.nick] ?? null
    return { ...m, rec, uid: rec?.uid ?? '', provider: rec?.provider, count: rec?.count ?? 0, warns: rec?.warns ?? 0, active: isActive(rec) }
  })

  /** 조치 적용 */
  const act = (nick: string, a: Action, reason: string, id?: string) => {
    if (a === null) return
    if (a === 'warn') warn(nick, reason, id)
    else ban(nick, a, reason, id)
  }

  const comments = posts.reduce((t, p) => t + p.comments.length, 0)
  const s = server?.stats
  const stats: Array<[number | string, string]> = [
    [server ? s?.members ?? '—' : members.length, '전체 회원'],
    [server ? s?.suspended ?? '—' : members.filter((m) => m.active).length, '지금 정지 중'],
    [server ? s?.totalBans ?? '—' : members.reduce((t, m) => t + m.count, 0), '누적 정지 횟수'],
    [server ? s?.totalWarns ?? '—' : members.reduce((t, m) => t + m.warns, 0), '누적 경고'],
    // 리뷰 신고 건수를 아직 모르면 일부만 더한 값을 보여 주지 않음
    [pendingReviews === undefined ? '—' : pendingTargets + pendingReviews, '처리 대기 신고'],
    [server ? s?.posts ?? '—' : posts.length, '게시글'],
    [server ? s?.comments ?? '—' : comments, '댓글'],
  ]

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <h1>ZIP 관리자</h1>
        <nav className={styles.tabs} aria-label="관리 메뉴">
          {(['members', 'reports', 'reviews', 'posts', 'inquiries', 'notices'] as const).map((t) => (
            <button key={t} type="button" className={cx(tab === t && styles.on)} aria-pressed={tab === t} onClick={() => { setTab(t); if (t !== 'posts') setOpenPost(null) }}>
              {t === 'members' ? '회원 관리' : t === 'reports' ? '신고 관리' : t === 'reviews' ? '리뷰 신고' : t === 'posts' ? '게시글 관리' : t === 'inquiries' ? '문의 관리' : '공지 관리'}
              {t === 'reports' && pendingTargets > 0 && <span className={styles.tabBadge}>{pendingTargets}</span>}
              {t === 'reviews' && !!pendingReviews && <span className={styles.tabBadge}>{pendingReviews}</span>}
            </button>
          ))}
        </nav>
        <span className={styles.note}>관리자(ADMIN) 계정으로만 들어올 수 있어요.</span>
        <span className={styles.me}>{me} 님</span>
        <Button variant="line" onClick={onLogout} loading={logoutPending}>
          로그아웃
        </Button>
      </header>

      <section className={styles.stats}>
        {stats.map(([n, label]) => (
          <div key={label} className={styles.stat}>
            <b>{n}</b>
            <span>{label}</span>
          </div>
        ))}
      </section>

      {/* 서버 모드: 공용 관리자 데이터 조회 상태 */}
      {(admin.loading || admin.error || moderation.error) && (
        <p className={cx(styles.hint, (admin.error || moderation.error) && styles.hot)} role={admin.error || moderation.error ? 'alert' : 'status'}>
          {admin.error || moderation.error ? '관리자 데이터를 불러오지 못했어요. 관리자 계정인지 확인하고 새로고침해 주세요.' : '신고를 불러오고 있어요…'}
        </p>
      )}

      {tab === 'members' ? (
        <Members
          members={members} filters={filters}
          changeFilters={(next) => { setFilters((current) => ({ ...current, ...next })); setPage(0) }}
          pagination={server ? { page, hasNext: server.hasNext && page < MAX_PAGE, changePage: setPage, loading: searchPending || server.loading, error: !searchPending && server.error, retry: server.retry } : null}
          openDialog={setDialog} act={act} unban={unban} loadHistory={moderation.loadHistory}
        />
      ) : tab === 'reports' ? (
        <AdminReports posts={posts} reports={reports} loadPost={admin.loadPost}
          filter={reportFilter} onFilterChange={setReportFilter} counts={admin.reportCounts}
          hasNext={admin.reportsHasNext} loadingMore={admin.reportsLoadingMore} onLoadMore={() => void admin.loadMoreReports()}
          resolve={(match, status) => void admin.resolve(match, status).catch((error) => window.alert(getErrorMessage(error)))}
          records={records} onDelete={confirmDelete} removePost={deletePost} removeComment={deleteComment} />
      ) : tab === 'reviews' ? (
        <AdminReviewReports />
      ) : tab === 'inquiries' ? (
        <main className={styles.pane}><AdminInquiries /></main>
      ) : tab === 'notices' ? (
        <main className={styles.pane}><AdminNotices /></main>
      ) : (
        <Posts
          filters={postFilters}
          changeFilters={(next) => {
            setPostFilters((current) => ({ ...current, page: 0, ...next }))
            if (next.q !== undefined && !next.q.trim()) setPostSearch('')
            setOpenPost(null)
          }}
          posts={posts}
          server={isMockApi ? null : postList}
          searching={postSearchPending}
          openId={openPost}
          onToggle={(id) => setOpenPost(openPost === id ? null : id)}
          detail={{ ...postDetail, loading: postDetail.loading || postReports.loading, error: postDetail.error || postReports.error,
            retry: () => { void postReports.retry(); return postDetail.retry() } }}
          isBanned={(nick) => isActive(records[nick])}
          onDelete={confirmDelete}
          removePost={deletePost}
          removeComment={deleteComment}
          onAddComment={async (id, body) => { await admin.addStaffComment(id, body); await moderation.refresh() }}
          reports={postReports.reports}
        />
      )}

      {dialog && <ActionDialog state={dialog} onClose={() => setDialog(null)} />}
    </div>
  )
}

type MembersProps = {
  members: Member[]
  filters: AdminMemberFilters
  changeFilters: (filters: Partial<AdminMemberFilters>) => void
  pagination: { page: number; hasNext: boolean; changePage: (page: number) => void; loading: boolean; error: boolean; retry: () => void } | null
  openDialog: (d: DialogState) => void
  act: (nick: string, a: Action, reason: string, id?: string) => void
  unban: (nick: string, id?: string) => void
  loadHistory: (id: string) => Promise<void>
}

const memberKey = (member: Member) => member.id ?? member.nick

function Members({ members, filters, changeFilters, pagination, openDialog, act, unban, loadHistory }: MembersProps) {
  const { q, status, minBans, minWarns, sort } = filters
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [openHist, setOpenHist] = useState<string | null>(null)
  const resetSelection = () => {
    setSelected(new Set())
    setOpenHist(null)
  }
  const updateFilters = (next: Partial<AdminMemberFilters>) => {
    if (pagination) resetSelection()
    changeFilters(next)
  }

  const keyword = q.trim().toLowerCase()
  const list = pagination ? (pagination.loading || pagination.error ? [] : members) : members
    .filter((m) => {
      if (status === 'ACTIVE' && m.active) return false
      if (status === 'SUSPENDED' && !m.active) return false
      if (status === 'TEMPORARY' && !(m.active && !m.rec?.perm)) return false
      if (status === 'PERMANENT' && !(m.active && m.rec?.perm)) return false
      if (m.count < (Number(minBans) || 0) || m.warns < (Number(minWarns) || 0)) return false
      return !keyword || m.nick.toLowerCase().includes(keyword) || m.uid.toLowerCase().includes(keyword)
    })
    .sort((a, b) =>
      sort === 'bans' ? b.count - a.count || b.warns - a.warns : sort === 'warns' ? b.warns - a.warns || b.count - a.count : b.posts + b.cmts - (a.posts + a.cmts),
    )
  const picked = (pagination ? list : members).filter((m) => selected.has(memberKey(m)))
  const allOn = list.length > 0 && list.every((m) => selected.has(memberKey(m)))
  const selectMembers = (targets: Member[], checked: boolean) => setSelected((previous) => {
    const next = new Set(previous)
    for (const target of targets) {
      if (checked) next.add(memberKey(target))
      else next.delete(memberKey(target))
    }
    return next
  })

  const bulkBan = () => {
    const targets = picked.filter((m) => !(m.active && m.rec?.perm))
    if (!targets.length) return
    openDialog({
      title: `선택한 ${targets.length}명 정지`,
      msg: '선택한 회원 모두에게 같은 기간으로 정지를 걸어요. 각자 정지 횟수가 1회씩 늘어나요. (이미 영구 정지 중인 사람은 건너뛰어요)',
      okText: '일괄 정지',
      initial: 'perm',
      onOk: (a, reason) => {
        targets.forEach((m) => act(m.nick, a, reason, m.id))
        setSelected(new Set())
      },
    })
  }

  return (
    <main className={styles.pane}>
      <div className={styles.tools}>
        <input type="search" value={q} maxLength={pagination ? 30 : undefined} onChange={(e) => updateFilters({ q: e.target.value })} placeholder="닉네임 · 아이디 검색" aria-label="회원 검색" />
        <select value={status} onChange={(e) => updateFilters({ status: e.target.value })} aria-label="상태">
          <option value="">상태 전체</option>
          <option value="ACTIVE">정상</option>
          <option value="SUSPENDED">정지 중 (전체)</option>
          <option value="TEMPORARY">정지 중 (기간)</option>
          <option value="PERMANENT">정지 중 (영구)</option>
        </select>
        <label className={styles.num}>
          정지 <input type="number" min={0} max={pagination ? 1000 : undefined} value={minBans} onChange={(e) => updateFilters({ minBans: pagination ? minimumInput(e.target.value) : e.target.value })} placeholder="0" /> 회 이상
        </label>
        <label className={styles.num}>
          경고 <input type="number" min={0} max={pagination ? 1000 : undefined} value={minWarns} onChange={(e) => updateFilters({ minWarns: pagination ? minimumInput(e.target.value) : e.target.value })} placeholder="0" /> 회 이상
        </label>
        <select value={sort} onChange={(e) => updateFilters({ sort: e.target.value })} aria-label="정렬">
          <option value="activity">기본 정렬 (활동 많은 순)</option>
          <option value="bans">정지 횟수 많은 순</option>
          <option value="warns">경고 많은 순</option>
          {pagination && <option value="joined">최근 가입 순</option>}
        </select>
      </div>

      {picked.length > 0 && (
        <div className={styles.bulk}>
          <b>선택 {picked.length}명</b>
          <Button variant="danger" onClick={bulkBan}>
            선택한 회원 정지…
          </Button>
          <Button
            variant="line"
            onClick={() => {
              picked.forEach((m) => unban(m.nick, m.id))
              setSelected(new Set())
            }}
          >
            선택한 회원 정지 해제
          </Button>
          <Button variant="ghost" onClick={() => setSelected(new Set())}>
            선택 취소
          </Button>
        </div>
      )}

      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  checked={allOn}
                  aria-label={pagination ? '현재 페이지 전체 선택' : '검색 결과 전체 선택'}
                  disabled={!list.length}
                  onChange={(e) => selectMembers(list, e.target.checked)}
                />
              </th>
              <th>닉네임</th>
              <th>아이디</th>
              <th>가입일</th>
              <th>쓴 글</th>
              <th>쓴 댓글</th>
              <th>경고</th>
              <th>정지 횟수</th>
              <th>상태</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {!list.length && (
              <tr>
                <td colSpan={10} className={styles.empty}>
                  {pagination?.loading ? <span role="status">회원 목록을 불러오는 중이에요.</span>
                    : pagination?.error ? <div role="alert">회원 목록을 불러오지 못했어요. <Button variant="line" onClick={pagination.retry}>다시 조회</Button></div>
                    : '해당하는 회원이 없어요.'}
                </td>
              </tr>
            )}
            {list.map((m) => (
              <MemberRow
                key={memberKey(m)}
                m={m}
                checked={selected.has(memberKey(m))}
                onCheck={(v) => selectMembers([m], v)}
                histOpen={openHist === memberKey(m)}
                onHist={() => {
                  const opening = openHist !== memberKey(m)
                  setOpenHist(opening ? memberKey(m) : null)
                  if (opening && m.id) void loadHistory(m.id)
                }}
                onWarn={() =>
                  openDialog({
                    title: `"${m.nick}" 회원 경고`,
                    msg: '정지는 걸지 않고 경고만 남겨요. 경고 횟수가 1회 늘어나요.',
                    okText: '경고하기',
                    warnOnly: true,
                    initial: 'warn',
                    onOk: (_a, reason) => act(m.nick, 'warn', reason, m.id),
                  })
                }
                onBan={() =>
                  m.active
                    ? unban(m.nick, m.id)
                    : openDialog({
                        title: `"${m.nick}" 회원 정지`,
                        msg: '정지 기간과 사유를 정해 주세요. 정지 횟수가 1회 늘어나요. (경고만 고르면 정지 없이 경고 횟수만 늘어나요)',
                        okText: '확인',
                        initial: '1',
                        onOk: (a, reason) => act(m.nick, a, reason, m.id),
                      })
                }
              />
            ))}
          </tbody>
        </table>
      </div>
      {pagination && (
        <nav className={styles.pagination} aria-label="회원 목록 페이지">
          <Button variant="line" disabled={pagination.page === 0} onClick={() => { resetSelection(); pagination.changePage(pagination.page - 1) }}>이전 페이지</Button>
          <span aria-live="polite">{pagination.page + 1}페이지</span>
          <Button variant="line" disabled={pagination.loading || pagination.error || !pagination.hasNext} onClick={() => { resetSelection(); pagination.changePage(pagination.page + 1) }}>다음 페이지</Button>
        </nav>
      )}
      <p className={styles.hint}>
        {pagination ? '일괄 조치는 현재 페이지에서 선택한 회원에게 적용돼요. ' : '가짜 API 모드에서는 커뮤니티 글 · 댓글 작성자와 브라우저에 저장된 제재 기록을 보여 줘요. 가입일은 예시 값이에요. '}
        정지 중인 회원은 앱에서 로그인 · 글쓰기 · 댓글 ·
        좋아요 · 재가입이 막혀요. 기간이 끝나 풀리거나 해제해도 정지 횟수는 남아요.
      </p>
    </main>
  )
}

type RowProps = { m: Member; checked: boolean; onCheck: (v: boolean) => void; histOpen: boolean; onHist: () => void; onWarn: () => void; onBan: () => void }

function MemberRow({ m, checked, onCheck, histOpen, onHist, onWarn, onBan }: RowProps) {
  const hist = m.rec?.history ?? []
  return (
    <>
      <tr>
        <td>
          <input type="checkbox" checked={checked} onChange={(e) => onCheck(e.target.checked)} aria-label={`${m.nick} 선택`} />
        </td>
        <td>{m.nick}</td>
        <td>{m.uid || (m.provider && PROVIDER_LABEL[m.provider]) || '-'}</td>
        <td>{m.joined ?? joinedAt(m.nick)}</td>
        <td>{m.posts}</td>
        <td>{m.cmts}</td>
        <td className={cx(m.warns >= 3 && styles.hot)}>{m.warns}회</td>
        <td className={cx(m.count >= 3 && styles.hot)}>{m.count}회</td>
        <td>
          <span className={cx(styles.badge, m.active ? (m.rec?.perm ? styles.ban : styles.temp) : styles.ok)}>{m.active ? banLabel(m.rec) : '정상'}</span>
          {m.active && !m.rec?.perm && <div className={styles.sub}>{fmtAt(m.rec!.until!)} 해제</div>}
        </td>
        <td className={styles.btns}>
          <Button variant="line" onClick={onWarn}>
            경고
          </Button>
          <Button variant={m.active ? 'line' : 'danger'} onClick={onBan}>
            {m.active ? '정지 해제' : '정지'}
          </Button>
          <Button variant="ghost" onClick={onHist} aria-expanded={histOpen}>
            {histOpen ? '기록 닫기' : '기록'}
          </Button>
        </td>
      </tr>
      {histOpen && (
        <tr className={styles.detail}>
          <td colSpan={10}>
            {!hist.length && <div className={styles.sub}>조치 기록이 없어요.</div>}
            {[...hist].reverse().map((e, i) => (
              <div key={e.at + i} className={styles.hist}>
                {hist.length - i}번째 · {fmtAt(e.at)} · {actionText(e)}
                {e.reason && ` · 사유: ${e.reason}`}
              </div>
            ))}
          </td>
        </tr>
      )}
    </>
  )
}

type PostsProps = {
  posts: ReturnType<typeof useAdminCommunity>['posts']
  filters: AdminPostFilters
  changeFilters: (next: Partial<AdminPostFilters>) => void
  server: ReturnType<typeof useAdminPosts> | null
  searching: boolean
  openId: string | null
  onToggle: (id: string) => void
  detail: ReturnType<typeof useAdminPostDetail>
  reports: Report[]
  isBanned: (nick: string) => boolean
  onDelete: (title: string, msg: string, author: string, doDelete: (reason?: string) => Promise<unknown>, staff?: boolean, ownerId?: string) => void
  /** 운영자로 댓글 쓰기 */
  onAddComment: (id: string, text: string) => Promise<void>
  removePost: (id: string, reason?: string) => Promise<unknown>
  removeComment: (id: string, index: number, commentId?: string, reason?: string) => Promise<unknown>
}

function Posts({ posts, filters, changeFilters, server, searching, openId, onToggle, detail, reports, isBanned, onDelete, removePost, removeComment, onAddComment }: PostsProps) {
  const { q, category, regionId, reportedOnly, page } = filters
  const keyword = q.trim().toLowerCase()
  const filtered = !!(keyword || category || regionId || reportedOnly)
  const reportsByPost = new Map<string, Report[]>()
  for (const report of reports) {
    if (report.postId === null) continue
    const id = String(report.postId)
    const group = reportsByPost.get(id)
    if (group) group.push(report)
    else reportsByPost.set(id, [report])
  }
  const cats = server?.categories ?? [...new Set(posts.map((p) => p.cat))]
  const regions = server?.regionOptions ?? [...new Set(posts.map((p) => p.region).filter(Boolean))].map((name) => ({ id: name, name }))
  const loading = !!server && (searching || server.loading)
  const error = !!server && !searching && server.error
  const list: AdminPostRow[] = server ? (loading || error ? [] : server.rows) : posts
    .filter((p) => (!category || p.cat === category) && (!regionId || p.region === regionId) && (!keyword || `${p.title} ${p.body} ${p.author}`.toLowerCase().includes(keyword)))
    .map((p) => ({ ...p, id: String(p.id), commentCount: p.comments.length, reportCount: reportsByPost.get(String(p.id))?.length ?? 0 }))
    .filter((p) => !reportedOnly || p.reportCount > 0)
    .sort((a, b) => (reportedOnly ? b.reportCount - a.reportCount : 0) || b.ts - a.ts)

  return (
    <main className={styles.pane}>
      <div className={styles.tools}>
        <input type="search" value={q} onChange={(e) => changeFilters({ q: e.target.value })} maxLength={40} placeholder="제목 · 내용 · 작성자 검색" aria-label="게시글 검색" />
        <select value={category} onChange={(e) => changeFilters({ category: e.target.value })} aria-label="분류">
          <option value="">분류 전체</option>
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={regionId} onChange={(e) => changeFilters({ regionId: e.target.value })} aria-label="동네">
          <option value="">동네 전체</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <label className={styles.check}>
          <input type="checkbox" checked={reportedOnly} onChange={(e) => changeFilters({ reportedOnly: e.target.checked })} />
          신고된 글만
        </label>
        {filtered && <Button variant="line" onClick={() => changeFilters(DEFAULT_POST_FILTERS)}>조건 초기화</Button>}
        {server?.regionError && <Button variant="line" onClick={() => void server.retryRegions()}>동네 다시 불러오기</Button>}
      </div>
      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr>
              <th>번호</th>
              <th>분류</th>
              <th>제목</th>
              <th>작성자</th>
              <th>동네</th>
              <th>작성</th>
              <th>♥</th>
              <th>댓글</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {!list.length && (
              <tr>
                <td colSpan={9} className={styles.empty}>
                  {loading ? <span role="status">게시글을 불러오고 있어요…</span> : error ? (
                    <div role="alert">게시글을 불러오지 못했어요. <Button variant="line" onClick={() => void server?.retry()}>다시 시도</Button></div>
                  ) : filtered ? '조건에 맞는 게시글이 없어요.' : '게시글이 없어요.'}
                </td>
              </tr>
            )}
            {list.map((p) => (
              <PostRow
                key={p.id}
                p={p}
                reports={reportsByPost.get(p.id) ?? []}
                detail={openId === p.id ? detail : null}
                onToggle={() => onToggle(p.id)}
                banned={isBanned(p.author)}
                onDeletePost={() => onDelete('글 삭제', `"${p.title}" 글을 삭제할까요? 댓글도 함께 사라지고 되돌릴 수 없어요.`, p.author, (reason) => removePost(p.id, reason), undefined, p.ownerId)}
                onDeleteComment={(comment, i) => {
                  onDelete('댓글 삭제', `"${comment.text}" 댓글을 삭제할까요? 되돌릴 수 없어요.`, comment.author, (reason) => removeComment(p.id, i, comment.id, reason), comment.staff, comment.ownerId)
                }}
                onAddComment={(text) => onAddComment(p.id, text)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {server && (
        <nav className={styles.tools} aria-label="게시글 페이지">
          <Button variant="line" disabled={page === 0} onClick={() => changeFilters({ page: page - 1 })}>이전 페이지</Button>
          <span>{page + 1}페이지</span>
          <Button variant="line" disabled={loading || error || !server.hasNext || page >= MAX_PAGE} onClick={() => changeFilters({ page: page + 1 })}>다음 페이지</Button>
        </nav>
      )}
      <p className={styles.hint}>제목을 누르면 내용과 댓글이 펼쳐져요. 삭제한 글은 앱의 커뮤니티에서도 사라져요.</p>
    </main>
  )
}

type PostRowProps = {
  p: AdminPostRow
  reports: Report[]
  detail: PostsProps['detail'] | null
  onToggle: () => void
  banned: boolean
  onDeletePost: () => void
  onDeleteComment: (comment: NonNullable<PostsProps['detail']['data']>['comments'][number], index: number) => void
  onAddComment: (text: string) => Promise<void>
}

function PostRow({ p, reports, detail, onToggle, banned, onDeletePost, onDeleteComment, onAddComment }: PostRowProps) {
  const [reply, setReply] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    if (submitting || !reply.trim()) return
    setSubmitting(true)
    setError('')
    try {
      await onAddComment(reply.trim())
      setReply('')
    } catch (error) {
      setError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }
  const idText = p.id.length > 6 ? `…${p.id.slice(-4)}` : p.id
  return (
    <>
      <tr>
        <td>{idText}</td>
        <td>
          <span className={styles.badge}>{p.cat}</span>
        </td>
        <td>
          <button type="button" className={styles.titleBtn} onClick={onToggle} aria-expanded={!!detail}>
            {p.title}
          </button>
          {p.reportCount > 0 && <span className={cx(styles.badge, styles.ban, styles.reportBadge)}>🚨 신고 {p.reportCount}</span>}
        </td>
        <td>
          {p.author} {banned && <span className={cx(styles.badge, styles.ban)}>정지 중</span>}
        </td>
        <td>{p.region || '-'}</td>
        <td>{relTime(p.ts)}</td>
        <td>{p.likes}</td>
        <td>{p.commentCount}</td>
        <td>
          <Button variant="danger" onClick={onDeletePost}>
            삭제
          </Button>
        </td>
      </tr>
      {detail && (
        <tr className={styles.detail}>
          <td colSpan={9}>
            {detail.loading ? <p role="status">게시글 상세를 불러오고 있어요…</p> : detail.error ? (
              <div role="alert">게시글 상세를 불러오지 못했어요. <Button variant="line" onClick={() => void detail.retry()}>다시 시도</Button></div>
            ) : detail.data && (
              <>
                <PostDetails post={detail.data} reports={reports} onDeleteComment={onDeleteComment} />
                <form className={styles.replyForm} onSubmit={(e) => { e.preventDefault(); void submit() }}>
                  <span className={cx(styles.badge, styles.staff)}>운영자</span>
                  <input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={100} placeholder="운영자로 댓글 남기기 (예: 안내 · 답변)" aria-label="운영자 댓글" disabled={submitting} />
                  <Button type="submit" disabled={!reply.trim()} loading={submitting}>등록</Button>
                </form>
                {error && <p role="alert">{error}</p>}
              </>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

function PostDetails({ post: p, reports, onDeleteComment }: Pick<PostRowProps, 'reports' | 'onDeleteComment'> & {
  post: NonNullable<PostsProps['detail']['data']>
}) {
  return (
    <>
      <div className={styles.detailBody}>{plainBody(p.body)}</div>
      {reports.length > 0 && (
        <div className={styles.reportBox}>
          <b>🚨 신고 {reports.length}건</b>
          {reports.map((r) => (
            <div key={r.id} className={styles.sub}>
              [{r.targetType === 'POST' ? '글' : `댓글 · ${r.targetAuthor}: "${r.targetText}"`}] {reasonLabel(r.reason)}
              {r.detail && ` — ${r.detail}`} · 신고 {r.reporter} · {relTime(r.at)}
            </div>
          ))}
        </div>
      )}
      {!!p.attachments?.length && <div className={styles.sub}>첨부 {p.attachments.length}개: {p.attachments.map((a) => a.name).join(', ')}</div>}
      {p.comments.map((c, i) => (
        <div key={c.id ?? i} className={styles.cmtRow}>
          <b>
            {c.author} {c.staff && <span className={cx(styles.badge, styles.staff)}>운영자</span>}
          </b>
          <span>{c.text}</span>
          <Button variant="danger" onClick={() => onDeleteComment(c, i)}>
            댓글 삭제
          </Button>
        </div>
      ))}
      {!p.comments.length && <div className={styles.sub}>댓글이 없어요.</div>}
    </>
  )
}

/** 정지 · 경고 · 삭제 확인창: 기간(조치 안 함 / 경고 / 1·3·5·10일 / 영구)과 사유 */
function ActionDialog({ state, onClose }: { state: DialogState; onClose: () => void }) {
  const [value, setValue] = useState(state.initial)
  const [reason, setReason] = useState('')
  const [warnToo, setWarnToo] = useState(false)
  const [deleteReason, setDeleteReason] = useState('')
  const del = state.deleteFor
  const confirm = () => {
    const a: Action = del ? (warnToo ? 'warn' : null) : value === 'none' ? null : value === 'warn' ? 'warn' : value === 'perm' ? 0 : Number(value)
    state.onOk(a, reason.trim() || (del ? deleteReason.trim() : ''), del ? deleteReason.trim() : undefined)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={state.title}>
      <div className={styles.dialog}>
        <h3>{state.title}</h3>
        <p>{state.msg}</p>
        {del ? (
          // 삭제 창: 삭제 사유(선택, 서버에 남음) + 작성자에게는 경고만 (정지 · 영구 정지는 회원 관리에서)
          <div className={styles.warnBox}>
            <input className={styles.reasonInput} value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} maxLength={200} placeholder="삭제 사유 (선택, 예: 광고 · 욕설)" aria-label="삭제 사유" autoFocus />
            {del.staff ? (
              <p className={styles.sub}>운영자가 쓴 댓글이에요.</p>
            ) : del.banned ? (
              <p className={styles.sub}>작성자 "{del.author}" 님은 이미 정지 중이에요.</p>
            ) : (
              <>
                <label className={styles.check}>
                  <input type="checkbox" checked={warnToo} onChange={(e) => setWarnToo(e.target.checked)} />
                  작성자 "{del.author}" 님에게 경고도 줄래요
                </label>
                {warnToo && (
                  <input className={styles.reasonInput} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={60} placeholder="경고 사유 (비우면 삭제 사유)" aria-label="경고 사유" />
                )}
                <p className={styles.sub}>기간 정지 · 영구 정지는 회원 관리 탭에서 할 수 있어요.</p>
              </>
            )}
          </div>
        ) : (
          <div className={styles.dialogRow}>
            {!state.warnOnly && (
              <label>
                조치
                <select value={value} onChange={(e) => setValue(e.target.value)}>
                  <option value="warn">경고만 (정지 없음)</option>
                  {[1, 3, 5, 10].map((d) => (
                    <option key={d} value={String(d)}>
                      {d}일 정지
                    </option>
                  ))}
                  <option value="perm">영구 정지</option>
                </select>
              </label>
            )}
            <label className={styles.grow}>
              사유
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={60} placeholder="예: 운영 정책 위반 (선택)" />
            </label>
          </div>
        )}
        <div className={styles.dialogBtns}>
          <Button variant="line" onClick={onClose}>
            취소
          </Button>
          <Button variant={del ? 'danger' : 'primary'} onClick={confirm}>
            {del && warnToo ? '삭제하고 경고' : state.okText}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
