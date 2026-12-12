import { Link } from 'react-router-dom'
import { cx } from '@/lib/cx'
import { monthDay } from '@/lib/date'
import { calendarLabel } from '@/lib/birthCalendar'
import { ddayText, upcomingAnniversaries } from '../derive'
import { useVisibleCalendarEvents } from '../visibleCalendarEvents'
import home from './home.module.css'
import { StatIcon } from './StatIcon'
import styles from './HomeAnnivCard.module.css'

/** 요약 카드 4번째 칸: 오늘이거나 앞으로 올 가장 가까운 기념일 (D-day).
 * 카드를 누르면 일정 화면에서 그 기념일 날짜를 열고, 기념일이 없으면 기념일 추가 칸을 엶.
 * "더"는 앞으로 30일 안의 기념일만 셈 (1년 치를 다 세면 숫자가 커서 뜻이 흐려짐) */
export function HomeAnnivCard() {
  const events = useVisibleCalendarEvents()
  const list = upcomingAnniversaries(events)
  const next = list[0]
  const soon = list.filter((a) => a.diff <= 30).length
  const name = next?.ev.title.replace(/^🎉\s*/, '')

  return (
    <Link to={next ? `/my/calendar?date=${next.date}` : '/my/calendar?tab=custom&kind=anniversary#calendar-record'} className={cx(home.stat, home.pink, styles.card)} aria-label={next ? `기념일 ${name} ${ddayText(next.diff)}, 그날 일정 보기` : '기념일 추가하러 가기'}>
      <span className={home.statLabel}><StatIcon name="heart" />다가오는 기념일</span>
      {next ? (
        <>
          <span className={home.statValue}>{ddayText(next.diff)}</span>
          <span className={styles.name}>{name}</span>
          <span className={home.statSub}>
            {monthDay(next.date)}
            {` · ${calendarLabel(next.ev)}`}
            {next.ev.yearly && ' · 매년'}
            {soon > 1 && ` · 30일 안에 ${soon - 1}개 더`}
          </span>
        </>
      ) : (
        <>
          <span className={cx(home.statValue, home.valueSm)}>기념일이 없어요</span>
          <span className={home.statSub}>눌러서 기념일을 추가해 보세요</span>
        </>
      )}
    </Link>
  )
}
