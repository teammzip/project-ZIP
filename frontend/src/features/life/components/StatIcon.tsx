import home from './home.module.css'

/** 홈 요약 카드 이름 앞 아이콘 칸 (카드 색 옅은 바탕 + 카드 색 선 아이콘). 2026-12-05 홈 현황 시안 */
export type StatIconName = 'calendar' | 'check' | 'weather' | 'heart'

const PATHS: Record<StatIconName, string[]> = {
  calendar: ['M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  check: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M8.5 12.5l2.5 2.5 4.5-5'],
  weather: ['M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17.3 9.5 4.25 4.25 0 0 1 17 18z'],
  heart: ['M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10z'],
}

export function StatIcon({ name }: { name: StatIconName }) {
  return (
    <span className={home.statIcon} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {PATHS[name].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  )
}
