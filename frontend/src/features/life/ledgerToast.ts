import { useSyncExternalStore } from 'react'

/** 가계부 저장 결과 알림 (화면 아래 잠깐 뜨는 한 줄). 가계부 화면(LedgerShell)이 하나만 그려요 */
export type LedgerToastMessage = { id: number; text: string; tone: 'success' | 'error' }

let current: LedgerToastMessage | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let sequence = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

export function showLedgerToast(text: string, tone: LedgerToastMessage['tone'] = 'success') {
  clearTimeout(timer)
  current = { id: ++sequence, text, tone }
  emit()
  timer = setTimeout(hideLedgerToast, tone === 'error' ? 4000 : 2600)
}

export function hideLedgerToast() {
  clearTimeout(timer)
  if (!current) return
  current = null
  emit()
}

export function useLedgerToast() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    () => current,
    () => null,
  )
}
