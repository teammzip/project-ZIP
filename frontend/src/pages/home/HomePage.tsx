import { HomeCommunityPosts } from '@/features/community'
import { IncomeChart, LifeStatGrid, SpendDonut } from '@/features/life'
import { HomeMapCard } from '@/features/map'
import { todayStr } from '@/lib/date'
import surface from '@/styles/surface.module.css'
import { HomeQuickOpen } from './HomeQuickOpen'
import styles from './HomePage.module.css'

/* 홈(대시보드): "N월 현황" 제목 + 메모 · 알림 동그라미(누르면 창) → 요약 숫자 카드(일정 · 할 일 · 날씨 · 기념일) → 월별 수입 | 지출 구성 → 인기 글 | 동네 지도
 * 2026-12-05 사용자 시안(현황 대시보드 구조): 요약 카드를 맨 위 한 줄로, 메모 · 알림 판은 제목 옆 동그라미 버튼의 창으로 옮김.
 * 마이페이지와 같은 브랜드 표면으로 감쌈 (display: contents 라 배치는 이 파일 · HomePage.module.css 그대로) */
export function HomePage() {
  const month = Number(todayStr().slice(5, 7))
  return (
    <div className={styles.page}>
      <div className={surface.brand}>
        <div className={styles.titleRow}>
          <h2 className={styles.title}>{month}월 현황</h2>
          <HomeQuickOpen />
        </div>

        <LifeStatGrid />

        <section className={styles.row}>
          <IncomeChart />
          <SpendDonut />
        </section>

        <section className={styles.row}>
          <HomeCommunityPosts />
          <HomeMapCard />
        </section>
      </div>
    </div>
  )
}
