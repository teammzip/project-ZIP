import { useMemo } from 'react'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useHousingSurveyStore } from '@/features/onboarding/store'
import { isMockApi } from '@/lib/apiMode'
import { birthdayRepeat, solarToLunar } from '@/lib/birthCalendar'
import { useLifeStore } from './store'
import type { CalEvent } from './types'

export function useVisibleCalendarEvents() {
  const events = useLifeStore((state) => state.events)
  const user = useAuthStore((state) => state.user)
  const survey = useHousingSurveyStore((state) => state.survey)

  return useMemo(() => {
    if (!isMockApi || !user) return events
    const info = user.birth === undefined && survey?.userId === user.id ? survey : user
    const repeat = birthdayRepeat(info.birth ?? '', info.birthCalendar, info.birthLeapMonth, info.birthdayDisplay ?? 'off')
    if (!repeat) return events
    const lunar = solarToLunar(repeat.date)
    const covered = (event: CalEvent) => {
      if (!event.anniv || !event.yearly) return false
      if (String(event.id) === user.birthdayEventId) return true
      const name = event.title.replace(/^🎉\s*/, '').trim()
      if (name !== '내 생일' && name !== `${user.nickname} 생일`) return false
      return event.calendarType === 'lunar'
        ? !!lunar && event.originalDate?.slice(4) === lunar.date.slice(4) && !!event.leapMonth === lunar.leapMonth
        : event.date.slice(4) === repeat.date.slice(4)
    }
    return [...events.filter((event) => !covered(event)), { ...repeat, id: 0, title: '🎉 내 생일', time: '', anniv: true, yearly: true, birthday: true, profileBirthday: true }]
  }, [events, user, survey])
}
