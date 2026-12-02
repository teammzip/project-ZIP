import type { CSSProperties } from 'react'
import { won } from '@/lib/date'
import styles from './CategoryBreakdown.module.css'

import { SMALL_SHARE, shareText, type BreakdownItem } from '../breakdown'

/** 가계부 세부내역: "○○ 세부내역 / 총 N원" + 카테고리별 줄 (색 동그라미 · 이름 · 비율 · 금액).
 * 큰 항목은 같은 색 막대(가장 큰 항목이 꽉 찬 길이), 작은 항목은 회색 아이콘만. PC · 모바일 같은 모양.
 * accent: 총액 색 (수입 파랑 · 기타 지출 보라 · 고정 지출 청록) */
export function CategoryBreakdown({ label, items, accent, meta }: { label: string; items: BreakdownItem[]; accent: string; meta?: string }) {
  const total = items.reduce((sum, item) => sum + item.amount, 0)
  const sorted = [...items].filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount)
  const max = sorted[0]?.amount ?? 0
  return (
    <section className={styles.root} style={{ '--accent': accent } as CSSProperties} aria-label={label}>
      <p className={styles.label}>{label}</p>
      <p className={styles.total}>
        총 {won(total)}
        {meta && <small>{meta}</small>}
      </p>
      {sorted.length > 0 && (
        <ul className={styles.list}>
          {sorted.map((item) => {
            const share = total ? (item.amount / total) * 100 : 0
            const big = share >= SMALL_SHARE
            return (
              <li key={item.name} className={styles.row} style={{ '--c': big ? item.color : '#b8bec9' } as CSSProperties}>
                <span className={styles.icon} aria-hidden="true">
                  {[...item.name.trim()][0] ?? '·'}
                </span>
                <span className={styles.name}>
                  {item.name}
                  <small>{shareText(share)}</small>
                </span>
                <b className={styles.amount}>{won(item.amount)}</b>
                {big && (
                  <span className={styles.track} aria-hidden="true">
                    <span className={styles.bar} style={{ width: `${Math.max(4, (item.amount / max) * 100)}%` }} />
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
