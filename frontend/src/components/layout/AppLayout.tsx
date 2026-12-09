import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import logoIcon from '@/assets/images/app-icon.png'
import logo from '@/assets/images/logo-zip.png'
import { Button, Modal } from '@/components/ui'
import { useAuthStore, useLogout } from '@/features/auth'
import { HomeNotiCard, useCalendarServerSync, useNotis } from '@/features/life'
import { MemoWidget, useMemoServerSync, useMemoStore } from '@/features/memo'
import { LedgerMemoResumeDialog } from '@/features/life/components/LedgerMemoResumeDialog'
import { WarnNotice } from '@/features/moderation'
import { NoticePopup } from '@/features/notice'
import { Avatar } from '@/features/profile'
import { cx } from '@/lib/cx'
import { DOW } from '@/lib/date'
import { useToday } from '@/lib/useToday'
import { NavIcon } from './NavIcon'
import { ProfileMenu } from './ProfileMenu'
import { activeMenuTile, BOTTOM_ITEMS, SIDEBAR_ITEMS, type NavItem } from './navItems'
import styles from './AppLayout.module.css'

/* 로그인 후 모든 화면의 틀
 * - PC: 왼쪽 좁은 아이콘 메뉴(맨 아래 프로필 사진 → 프로필 메뉴) + 본문. 오른쪽 요약 패널은 시안에서 빠짐
 * - PC · 모바일 공통: 오른쪽 아래에 AI 도우미 버튼이 떠 있음 (AI · 동네 화면 제외)
 * - 모바일(900px 이하): 하단 메뉴(커뮤니티·AI·홈·동네·마이페이지) + 그 위 AI 버튼 + 맨 위 가운데 로고, 오른쪽 메모 · 알림(누르면 창) · ☰ 전체 메뉴(프로필은 메뉴 안)
 * 각 화면은 <Outlet /> 자리에 그려집니다. */
export function AppLayout() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const toggleProfile = () => setProfileOpen((v) => !v)
  const showFab = pathname !== '/ai' && pathname !== '/map' // AI 버튼은 AI · 동네 화면에선 안 나옴
  useMemoServerSync() // 서버 모드: 메모장 · 홈 메모 위젯을 서버와 맞춤 (어느 화면에 있든 한 번만)
  useCalendarServerSync() // 서버 모드: 일정 · 일정 카테고리 · 항목 버튼을 서버와 맞춤

  // 화면을 옮기면 ☰ 메뉴는 닫힘 (렌더 중에 이전 주소와 비교 — effect 안에서 setState 하지 않으려고)
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setMenuOpen(false)
    setProfileOpen(false)
  }

  return (
    <div className={styles.shell}>
      <Sidebar onProfile={toggleProfile} profileOpen={profileOpen} />
      <div className={styles.body}>
        <Header menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((v) => !v)} onProfile={toggleProfile} profileOpen={profileOpen} />
        <main className={cx(styles.main, showFab && styles.mainFab)}>
          <Outlet />
        </main>
        {/* 관리자가 "팝업으로 보여 주기"를 고른 공지 (일주일 동안 보지 않기 · 닫기) */}
        <NoticePopup />
        <LedgerMemoResumeDialog />
      </div>
      <BottomNav />
      {showFab && (
        <Link to="/ai" className={styles.aiFab} aria-label="AI 도우미 열기" title="AI 도우미">
          <svg viewBox="0 0 24 24" width={32} height={32} aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z" />
            <text x="12" y="15" textAnchor="middle">
              AI
            </text>
          </svg>
        </Link>
      )}
      <MenuPanel open={menuOpen} onClose={() => setMenuOpen(false)} onProfile={() => { setMenuOpen(false); setProfileOpen(true) }} />
      <ProfileMenu open={profileOpen} onClose={() => setProfileOpen(false)} />
      {/* 운영자에게 받은 경고를 아직 확인 안 했으면 한 번 보여 줌 (?demo=warn 이면 예시) */}
      <WarnNoticeForMe />
    </div>
  )
}

function WarnNoticeForMe() {
  const nick = useAuthStore((s) => s.user?.nickname)
  return <WarnNotice key={nick} nick={nick} />
}

/** 마이페이지 메뉴에 안 읽은 알림 빨간 점 */
function NavDot({ item }: { item: NavItem }) {
  const { showDot } = useNotis()
  if (item.to !== '/my' || !showDot) return null
  return <span className={styles.dot} aria-label="안 읽은 알림 있음" />
}

type ProfileProps = { onProfile: () => void; profileOpen: boolean }

/** 프로필 사진 단추 (누르면 프로필 메뉴) */
function ProfileButton({ onProfile, profileOpen, size, className }: ProfileProps & { size: number; className: string }) {
  const name = useAuthStore((s) => s.user?.nickname) ?? '자취생'
  return (
    <button type="button" className={className} onClick={onProfile} aria-label="프로필 메뉴" title="프로필" aria-haspopup="true" aria-expanded={profileOpen} data-profile-opener>
      <Avatar name={name} size={size} />
    </button>
  )
}

function Sidebar(props: ProfileProps) {
  return (
    <aside className={styles.sidebar}>
      <NavLink to="/" className={styles.brand} aria-label="ZIP 홈">
        <img src={logoIcon} alt="" width={40} height={40} />
      </NavLink>
      <nav aria-label="주 메뉴">
        <ul className={styles.navList}>
          {SIDEBAR_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end} title={item.label} className={({ isActive }) => cx(styles.navItem, isActive && styles.active)}>
                <NavIcon name={item.icon} />
                <span className={styles.navLabel}>{item.label}</span>
                <NavDot item={item} />
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {/* 맨 아래 프로필 사진: 누르면 프로필 보기 · 설정 · 로그아웃 */}
      <ProfileButton {...props} size={40} className={styles.sideProfile} />
    </aside>
  )
}

function Header({ menuOpen, onToggleMenu }: { menuOpen: boolean; onToggleMenu: () => void } & ProfileProps) {
  const user = useAuthStore((s) => s.user)
  const { badge: unread } = useNotis() // 알림 받기를 끄면 0 (빨간 점과 같은 기준)
  const memoCount = useMemoStore((s) => s.memos.filter((memo) => memo.trashedAt == null).length)
  const [sheet, setSheet] = useState<'memo' | 'noti' | null>(null)
  const now = useToday()
  const name = user?.nickname ?? '자취생'
  // 화면을 옮기면 메모 · 알림 창은 닫힘 (창 안의 링크로 이동했을 때)
  const { pathname } = useLocation()
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setSheet(null)
  }

  return (
    // AI 화면(모바일): 날짜 · 인사 줄을 숨겨 대화 칸을 넓힘 (입력줄이 하단 메뉴에 가리지 않게)
    <header className={cx(styles.header, pathname === '/ai' && styles.headerCompact)}>
      {/* 모바일: 맨 위 줄 왼쪽 로고 (날짜 · 인사는 아래 줄로) */}
      <NavLink to="/" className={styles.mobLogo} aria-label="ZIP 홈">
        <img src={logo} alt="ZIP" />
      </NavLink>
      <div className={styles.hello}>
        <p className={styles.date}>
          {now.getMonth() + 1}월 {now.getDate()}일 {DOW[now.getDay()]}요일
        </p>
        <p className={styles.greeting}>
          안녕하세요, <b>{name}</b>님
        </p>
      </div>
      {/* 모바일: 메모 · 알림 목록을 창으로 열고, 프로필은 전체 메뉴의 계정 칸에서 엶 */}
      <div className={styles.mobIcons}>
        <button type="button" className={cx(styles.mobIcon, sheet === 'memo' && styles.mobOn)} onClick={() => setSheet('memo')} aria-haspopup="dialog" aria-label={`메모 ${memoCount}개 보기`} title="메모">
          <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 4h10l4 4v12H5z" />
            <path d="M15 4v4h4M8.5 12h7M8.5 16h5" />
          </svg>
          {memoCount > 0 && <span className={cx(styles.mobCount, styles.mobCountMemo)} aria-hidden="true">{memoCount > 99 ? '99+' : memoCount}</span>}
        </button>
        <button type="button" className={cx(styles.mobIcon, sheet === 'noti' && styles.mobOn)} onClick={() => setSheet('noti')} aria-haspopup="dialog" aria-label={unread > 0 ? `알림 보기, 안 읽은 알림 ${unread}개` : '알림 보기'} title="알림">
          <NavIcon name="bell" size={20} />
          {unread > 0 && <span className={styles.mobCount} aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
        </button>
      </div>
      {/* 모바일: ☰ 전체 메뉴는 왼쪽 (로고 가운데 · 메모 · 알림 오른쪽으로 양옆 균형, 메뉴도 왼쪽에서 열림) */}
      <button
        type="button"
        className={cx(styles.mobIcon, styles.mobMenu, menuOpen && styles.menuBtnOpen)}
        onClick={onToggleMenu}
        aria-label={menuOpen ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
        aria-expanded={menuOpen}
        aria-haspopup="true"
      >
        <NavIcon name={menuOpen ? 'close' : 'menu'} size={20} />
      </button>
      <Modal open={sheet === 'memo'} onClose={() => setSheet(null)} title="메모" className={styles.quickSheet}>
        <MemoWidget layout="list" onNavigate={() => setSheet(null)} />
      </Modal>
      <Modal open={sheet === 'noti'} onClose={() => setSheet(null)} title="알림" className={styles.quickSheet}>
        <HomeNotiCard />
      </Modal>
    </header>
  )
}

function BottomNav() {
  return (
    <nav className={styles.bottomNav} aria-label="하단 메뉴">
      {BOTTOM_ITEMS.map((item) =>
        item.to === '/' ? (
          // 가운데 홈: 메뉴 위로 솟은 큰 파란 동그라미 버튼 (글자는 스크린리더만)
          <NavLink key={item.to} to={item.to} end className={({ isActive }) => cx(styles.bottomPhoto, isActive && styles.photoOn)} aria-label={item.label}>
            <span className={styles.photoCircle}>
              <NavIcon name={item.icon} size={28} />
            </span>
          </NavLink>
        ) : (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cx(styles.bottomItem, isActive && styles.active)}>
            <span className={styles.bottomIco}>
              <NavIcon name={item.icon} />
              <NavDot item={item} />
            </span>
            {item.label}
          </NavLink>
        ),
      )}
    </nav>
  )
}

/** 모바일 ☰ 전체 메뉴: 왼쪽에서 열리는 패널 (PC 사이드바와 같은 항목 + 알림) */
function MenuPanel({ open, onClose, onProfile }: { open: boolean; onClose: () => void; onProfile: () => void }) {
  const { pathname } = useLocation()
  const user = useAuthStore((s) => s.user)
  const { badge: unread } = useNotis() // 알림 받기를 끄면 0 (빨간 점과 같은 기준)
  const logout = useLogout()
  const name = user?.nickname ?? '자취생'

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    // 창이 넓어져 ☰ 버튼이 사라지면 닫음
    const wide = window.matchMedia('(min-width: 901px)')
    const onWide = (e: MediaQueryListEvent) => e.matches && onClose()
    window.addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    return () => {
      window.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
    }
  }, [open, onClose])

  if (!open) return null
  const tiles: NavItem[] = [...SIDEBAR_ITEMS, { to: '/my/noti', label: '알림', icon: 'bell' }, { to: '/my/settings/notices', label: '공지사항', icon: 'notice' }]
  const current = activeMenuTile(tiles, pathname)

  return (
    <>
      <div className={styles.menuBackdrop} onClick={onClose} />
      <aside className={styles.menuPanel} aria-label="전체 메뉴">
        <div className={styles.menuHead}>
          <img src={logo} alt="ZIP" />
          <b>전체 메뉴</b>
        </div>
        <div className={styles.menuGrid}>
          {tiles.map((t) => (
            // 누르면 항상 메뉴를 닫음: 지금 있는 화면의 칸을 눌러도 주소가 안 바뀌어 메뉴가 열린 채 남던 문제 (그 화면이 바로 보이게)
            // 파란 칸은 activeMenuTile 이 하나만 골라서, NavLink 대신 Link 로 직접 표시 (NavLink 는 앞부분 일치로 aria-current 를 붙임)
            <Link key={t.to} to={t.to} onClick={onClose} aria-current={current === t.to ? 'page' : undefined} className={cx(styles.menuTile, current === t.to && styles.menuOn)}>
              <span className={styles.icoWrap}>
                <NavIcon name={t.icon} size={24} />
              </span>
              <span>{t.label}{t.to === '/my/noti' && unread > 0 && <span className={styles.notiCount} aria-label={`안 읽은 알림 ${unread}개`}>{unread}</span>}</span>
            </Link>
          ))}
        </div>
        {/* 내 계정: 누구로 로그인했는지(누르면 프로필 메뉴: 프로필 보기 · 설정) + 로그아웃. 모바일 머리의 프로필 단추 대신 */}
        <div className={styles.menuAccount}>
          <button type="button" className={styles.menuProfile} onClick={onProfile} aria-haspopup="true" aria-label={`${name} 프로필 메뉴 열기`} data-profile-opener>
            <Avatar name={name} size={40} />
            <span className={styles.menuWho}>
              <b>{name}</b>
              <small>{user?.email}</small>
            </span>
          </button>
          <Button variant="line" onClick={() => logout.mutate()} loading={logout.isPending}>
            로그아웃
          </Button>
        </div>
      </aside>
    </>
  )
}
