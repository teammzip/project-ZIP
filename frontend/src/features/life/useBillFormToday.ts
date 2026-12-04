import { useSyncExternalStore } from 'react'
import { dateInZone, nextMinuteDelay } from './monthlyPeriod'

function subscribeToDateChanges(notify: () => void) {
  let timer: ReturnType<typeof setTimeout>
  const refresh = () => {
    clearTimeout(timer)
    timer = setTimeout(refresh, nextMinuteDelay(Date.now()))
    notify()
  }
  timer = setTimeout(refresh, nextMinuteDelay(Date.now()))
  window.addEventListener('focus', refresh)
  document.addEventListener('visibilitychange', refresh)
  return () => {
    clearTimeout(timer)
    window.removeEventListener('focus', refresh)
    document.removeEventListener('visibilitychange', refresh)
  }
}

const inactiveSubscription = () => () => {}

export function useBillFormToday(timeZone: string, active: boolean) {
  return useSyncExternalStore(
    active ? subscribeToDateChanges : inactiveSubscription,
    () => active ? dateInZone(Date.now(), timeZone) : undefined,
    () => undefined,
  )
}
