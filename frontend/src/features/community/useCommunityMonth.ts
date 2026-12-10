import { useEffect, useState } from 'react'

const koreaMonth = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit' })
const DAY_MS = 24 * 60 * 60 * 1000

export const communityMonthOf = (time: number) => koreaMonth.format(time)

/** 열린 화면도 한국 시간으로 월이 바뀌면 새 순위를 조회합니다. */
export function useCommunityMonth() {
  const [month, setMonth] = useState(() => communityMonthOf(Date.now()))

  useEffect(() => {
    let timer: number
    const refresh = () => {
      const now = Date.now()
      const current = communityMonthOf(now)
      setMonth(current)
      const [year, monthNumber] = current.split('-').map(Number)
      const nextMonth = Date.UTC(year, monthNumber, 1) - 9 * 60 * 60 * 1000
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, Math.min(nextMonth - now, DAY_MS))
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return month
}
