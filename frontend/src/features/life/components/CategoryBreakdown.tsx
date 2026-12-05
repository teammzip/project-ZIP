import type { CSSProperties } from 'react'
import { won } from '@/lib/date'
import styles from './CategoryBreakdown.module.css'

import { shareText, type BreakdownItem } from '../breakdown'
import { CategoryIcon } from './LedgerIcons'

/** 원 둘레가 100이 되는 반지름: 조각 길이를 비율(%) 그대로 씀 */
const R = 15.9155

/** 가계부 카테고리 분석 (2026-12-05 리디자인): 도넛(가운데 총액 · 기록 건수) + 분류 줄(아이콘 · 이름 · 금액 · 비율 · 막대).
 * 넓은 화면은 도넛 왼쪽 · 분류 오른쪽, 좁은 화면은 위아래.
 * count: 도넛 가운데 건수, meta: 아래 작은 글자 (고정 지출의 납부 완료 · 미납 금액) */
export function CategoryBreakdown({ label = '카테고리 비중', items, count, countLabel = '기록', meta }: {
  label?: string; items: BreakdownItem[]; count?: number; countLabel?: string; meta?: string
}) {
  const total = items.reduce((sum, item) => sum + item.amount, 0)
  const sorted = [...items].filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount)
  // 조각마다 시작 위치(앞 조각 비율의 합)
  const slices = sorted.reduce<Array<BreakdownItem & { share: number; start: number }>>((list, item) => {
    const prev = list[list.length - 1]
    return [...list, { ...item, share: total ? (item.amount / total) * 100 : 0, start: prev ? prev.start + prev.share : 0 }]
  }, [])
  const totalText = won(total)
  return (
    <section className={styles.root} aria-label={label}>
      <div className={styles.grid}>
        <div className={styles.chart}>
          <svg viewBox="0 0 42 42" className={styles.donut} role="img"
            aria-label={`${label} 총 ${totalText}${slices.map((s) => `, ${s.name} ${shareText(s.share)}`).join('')}`}>
            <circle cx="21" cy="21" r={R} className={styles.ring} />
            {slices.map((s) => (
              <circle key={s.name} cx="21" cy="21" r={R} className={styles.slice} stroke={s.color}
                strokeDasharray={`${s.share} ${100 - s.share}`} strokeDashoffset={25 - s.start} />
            ))}
          </svg>
          <div className={styles.center}>
            <b className={totalText.length > 12 ? styles.longer : totalText.length > 9 ? styles.long : undefined}>{totalText}</b>
            {count !== undefined && <small>{countLabel} {count}건</small>}
          </div>
        </div>
        <div className={styles.details}>
          {slices.length > 0 ? (
            <ul className={styles.legend}>
              {slices.map((s) => (
                <li key={s.name} style={{ '--c': s.color } as CSSProperties}>
                  <span className={styles.icon}><CategoryIcon name={s.name} size={16} /></span>
                  <span className={styles.name}>{s.name}</span>
                  <span className={styles.amount}>{won(s.amount)}</span>
                  <span className={styles.share}>{shareText(s.share)}</span>
                  <span className={styles.bar} aria-hidden="true"><i style={{ width: `${Math.max(s.share, 1)}%` }} /></span>
                </li>
              ))}
            </ul>
          ) : <p className={styles.empty}>기록이 생기면 분류별 비중을 보여 드려요.</p>}
          {meta && <p className={styles.meta}>{meta}</p>}
        </div>
      </div>
    </section>
  )
}
