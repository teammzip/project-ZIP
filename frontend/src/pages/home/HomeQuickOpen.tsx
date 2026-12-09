import { useState } from 'react'
import { NavIcon } from '@/components/layout/NavIcon'
import { Modal } from '@/components/ui'
import { HomeNotiCard, useNotis } from '@/features/life'
import { MemoWidget, useMemoStore } from '@/features/memo'
import styles from './HomePage.module.css'

/** 홈 "N월 현황" 제목 옆 동그라미 버튼: 메모 · 알림. 누르면 예전 홈의 메모 판 · 알림 판을 창으로 엶.
 * 판 컴포넌트는 그대로라 메모 고르기 · 빠른 메모 · 알림 닫기 동작도 같음. 화면만 바뀌고 API는 그대로 */
export function HomeQuickOpen() {
  const [open, setOpen] = useState<'memo' | 'noti' | null>(null)
  const memoCount = useMemoStore((s) => s.memos.filter((memo) => memo.trashedAt == null).length)
  const { badge: unread } = useNotis() // 알림 받기를 끄면 0 (머리줄 종 아이콘과 같은 기준)
  const close = () => setOpen(null)

  return (
    <>
      <div className={styles.quick} role="group" aria-label="메모 · 알림 바로 보기">
        <button type="button" className={styles.quickBtn} onClick={() => setOpen('memo')} aria-haspopup="dialog" aria-label={`메모 ${memoCount}개 보기`}>
          <span className={styles.quickCircle}>
            <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 4h10l4 4v12H5z" />
              <path d="M15 4v4h4M8.5 12h7M8.5 16h5" />
            </svg>
            {memoCount > 0 && <span className={styles.quickCount}>{memoCount > 99 ? '99+' : memoCount}</span>}
          </span>
          <span className={styles.quickLabel}>메모</span>
        </button>
        <button type="button" className={styles.quickBtn} onClick={() => setOpen('noti')} aria-haspopup="dialog" aria-label={unread > 0 ? `알림 보기, 안 읽은 알림 ${unread}개` : '알림 보기'}>
          <span className={styles.quickCircle}>
            <NavIcon name="bell" size={22} />
            {unread > 0 && <span className={`${styles.quickCount} ${styles.quickAlert}`}>{unread > 99 ? '99+' : unread}</span>}
          </span>
          <span className={styles.quickLabel}>알림</span>
        </button>
      </div>
      <Modal open={open === 'memo'} onClose={close} title="메모" className={styles.quickModal}>
        <MemoWidget />
      </Modal>
      <Modal open={open === 'noti'} onClose={close} title="알림" className={styles.quickModal}>
        <HomeNotiCard />
      </Modal>
    </>
  )
}
