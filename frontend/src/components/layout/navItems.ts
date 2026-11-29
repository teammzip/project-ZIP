/* 메뉴 목록을 한곳에서 관리. PC 사이드바, 모바일 하단 메뉴, 모바일 ☰ 전체 메뉴가 같은 데이터를 씁니다.
 * (PC 메뉴 = 홈·AI·동네·커뮤니티·마이페이지 / 모바일 하단 = 커뮤니티·AI·홈(가운데)·동네·마이페이지,
 *  사진은 AI 화면의 ＋ 버튼으로 합쳐짐) */
import type { IconName } from './NavIcon'

export type NavItem = { to: string; label: string; icon: IconName; end?: boolean }

export const SIDEBAR_ITEMS: NavItem[] = [
  { to: '/', label: '홈', icon: 'home', end: true },
  { to: '/ai', label: 'AI', icon: 'ai' },
  { to: '/map', label: '동네', icon: 'map' },
  { to: '/community', label: '커뮤니티', icon: 'community' },
  { to: '/my', label: '마이페이지', icon: 'my' },
]

const byPath = (to: string) => SIDEBAR_ITEMS.find((i) => i.to === to)!

const inside = (pathname: string, to: string) => pathname === to || pathname.startsWith(to.endsWith('/') ? to : `${to}/`)

/** ☰ 전체 메뉴에서 파란 칸(지금 있는 화면) 고르기. 여러 칸의 주소가 겹치면(마이페이지 `/my` 와 알림 `/my/noti`) 더 구체적인 칸 하나만 켜요.
 * 예전에는 NavLink 의 앞부분 일치라서 알림 · 공지사항 화면에서 마이페이지 칸도 함께 켜졌어요 */
export function activeMenuTile(tiles: NavItem[], pathname: string): string | null {
  const matches = tiles.filter((t) => (t.end ? pathname === t.to : inside(pathname, t.to)))
  return matches.sort((a, b) => b.to.length - a.to.length)[0]?.to ?? null
}

/** 모바일 하단: 커뮤니티 · AI · 홈(가운데) · 동네 · 마이페이지(맨 끝) */
export const BOTTOM_ITEMS: NavItem[] = ['/community', '/ai', '/', '/map', '/my'].map(byPath)
