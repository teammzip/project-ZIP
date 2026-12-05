import { Outlet, useLocation } from 'react-router-dom'
import { TabNav, type TabItem } from '@/components/ui'
import { useNotis } from '@/features/life'
import surface from '@/styles/surface.module.css'
import styles from './MyLayout.module.css'

/** 브랜드 표면(시작 화면과 같은 디자인)을 입히는 화면: 일정 · 메모 · 가계부 */
const BRAND_PAGES = ['/my/calendar', '/my/memo', '/my/budget', '/my/noti']

/* 마이페이지: 일정 | 가계부 | 메모 | 알림 | 내 정보 를 위쪽 탭으로 오감 (할 일은 일정에 합쳐짐). 탭마다 주소가 따로 있음 */
export function MyLayout() {
  const { badge: unread } = useNotis() // 알림 받기를 끄면 0
  const { pathname } = useLocation()
  const brand = BRAND_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))
  const tabs: TabItem[] = [
    { to: '/my/calendar', label: '일정' },
    { to: '/my/budget', label: '가계부' },
    { to: '/my/memo', label: '메모' },
    {
      to: '/my/noti',
      label: (
        <>
          알림{unread > 0 && <span className={styles.badge} aria-label={`안 읽은 알림 ${unread}개`}>{unread}</span>}
        </>
      ),
    },
    { to: '/my/settings', label: '내 정보' },
  ]

  return (
    <div className={styles.wrap}>
      <header className={surface.myHead}>
        <h1 className={surface.myTitle}>마이페이지</h1>
        <TabNav items={tabs} label="마이페이지 메뉴" />
      </header>
      {brand ? (
        <div className={surface.brand}>
          <Outlet />
        </div>
      ) : (
        <Outlet />
      )}
    </div>
  )
}
