/* 사진 첨부 진단 기록 (임시). /ai?debug=1 로 들어왔을 때만 기록하고 화면에 보여 줘요.
 * 휴대폰에서 카메라로 찍은 사진이 안내 없이 사라지는 원인을 찾으려고 만들었어요.
 * 기록은 이 탭의 sessionStorage 에만 두고 서버로 보내지 않아요. 사진 내용은 담지 않고 형식 · 용량 · 크기 · 시각만 적어요.
 * 카메라 앱에 간 사이 탭이 정리됐다가 다시 열려도 sessionStorage 는 남아서, "카메라를 열었는데 사진이 안 왔다"를 알 수 있어요. */
import { useSyncExternalStore } from 'react'

const ON_KEY = 'zip.photoDebug.on'
const LOG_KEY = 'zip.photoDebug.log'
const PENDING_KEY = 'zip.photoDebug.pending'
const MAX = 80

export type PhotoDebugEntry = { t: string; msg: string }

const storage = (): Storage | null => {
  try { return typeof window === 'undefined' ? null : window.sessionStorage } catch { return null }
}

const enabled = (() => {
  const s = storage()
  if (!s) return false
  try {
    if (new URLSearchParams(window.location.search).get('debug') === '1') s.setItem(ON_KEY, '1')
    return s.getItem(ON_KEY) === '1'
  } catch { return false }
})()

const listeners = new Set<() => void>()
let cache: PhotoDebugEntry[] = read()

function read(): PhotoDebugEntry[] {
  try { return JSON.parse(storage()?.getItem(LOG_KEY) ?? '[]') as PhotoDebugEntry[] } catch { return [] }
}

const time = () => {
  const d = new Date()
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`
}

export const photoDebugEnabled = () => enabled

export function photoDebug(msg: string) {
  if (!enabled) return
  cache = [...read(), { t: time(), msg }].slice(-MAX)
  try { storage()?.setItem(LOG_KEY, JSON.stringify(cache)) } catch { /* 저장소가 가득 차도 화면 기록은 유지 */ }
  listeners.forEach((l) => l())
}

/** 카메라 · 파일 고르기를 열기 직전에. 사진이 도착하면 photoArrived 로 지움 */
export function photoPickStarted(kind: '카메라' | '파일') {
  if (!enabled) return
  storage()?.setItem(PENDING_KEY, `${kind}|${time()}`)
  photoDebug(`${kind === '카메라' ? '카메라로 찍기' : '사진·파일 고르기'} 누름`)
}

export function photoArrived() {
  storage()?.removeItem(PENDING_KEY)
}

export function clearPhotoDebug() {
  cache = []
  storage()?.removeItem(LOG_KEY)
  listeners.forEach((l) => l())
}

const mb = (bytes: number) => `${(bytes / 1048576).toFixed(2)}MB`
export const describeFile = (f: File) => `${f.type || '(형식 없음)'}, ${mb(f.size)}, 이름 끝 "${f.name.slice(-12)}"`
export const sizeText = mb

/** 사진 가로 · 세로 (헤더만 읽고 3초 안에 못 읽으면 포기) */
export function imageSize(file: File): Promise<string> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    const done = (text: string) => { clearTimeout(timer); URL.revokeObjectURL(url); resolve(text) }
    const timer = setTimeout(() => done('크기 확인 시간 초과'), 3000)
    img.onload = () => done(`${img.naturalWidth}×${img.naturalHeight}`)
    img.onerror = () => done('브라우저가 이 사진을 읽지 못함')
    img.src = url
  })
}

export function usePhotoDebugLog() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => cache,
    () => cache,
  )
}

// 페이지가 열릴 때 한 번: 카메라 · 파일 고르기를 연 뒤 사진 도착 기록 없이 페이지가 새로 열렸는지
if (enabled && typeof window !== 'undefined') {
  const pending = storage()?.getItem(PENDING_KEY)
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  photoDebug(`페이지 열림 (방식: ${nav?.type ?? '알 수 없음'}, 메모리 ${'deviceMemory' in navigator ? `${String((navigator as Navigator & { deviceMemory?: number }).deviceMemory)}GB` : '알 수 없음'})`)
  if (pending) {
    const [kind, at] = pending.split('|')
    photoDebug(`⚠ ${at}에 ${kind}를 열었는데 사진 도착 기록 없이 페이지가 새로 열림 → 그사이 탭이 정리된 것으로 보임`)
    storage()?.removeItem(PENDING_KEY)
  }
  document.addEventListener('visibilitychange', () => photoDebug(document.hidden ? '화면 숨겨짐 (다른 앱으로 이동)' : '화면 다시 보임'))
  window.addEventListener('pageshow', (e) => { if (e.persisted) photoDebug('뒤로가기 캐시에서 화면 복원') })
  window.addEventListener('error', (e) => photoDebug(`오류: ${e.message}`))
  window.addEventListener('unhandledrejection', (e) => photoDebug(`처리 안 된 오류: ${String((e.reason as Error | undefined)?.message ?? e.reason)}`))
}
