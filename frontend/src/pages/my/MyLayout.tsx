import { Outlet } from 'react-router-dom'
import { TabNav, type TabItem } from '@/components/ui'
import { useNotis } from '@/features/life'
import common from '@/styles/common.module.css'
import styles from './MyLayout.module.css'

/* 마이페이지: 일정 | 가계부 | 메모 | 알림 | 내 정보 를 위쪽 탭으로 오감 (할 일은 일정에 합쳐짐). 탭마다 주소가 따로 있음 */
export function MyLayout() {
  const { badge: unread } = useNotis() // 알림 받기를 끄면 0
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
      <h1 className={common.pageTitle}>
        마이페이지
      </h1>
      <TabNav items={tabs} label="마이페이지 메뉴" />
      <Outlet />
    </div>
  )
}
