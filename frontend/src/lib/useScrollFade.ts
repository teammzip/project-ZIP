import { useCallback, useRef, useState } from 'react'

/** 가로로 넘치는 줄의 양 끝 흐림 표시: 넘쳐서 더 볼 쪽이 있을 때만 left · right 가 true.
 * 내용이 다 들어가면 둘 다 false 라 끝이 흐려지지 않음. 크기 · 내용 · 스크롤이 바뀌면 다시 계산.
 * ref 는 콜백이라 탭 전환 등으로 줄이 나중에 나타나도 붙음 */
export function useScrollFade<T extends HTMLElement>() {
  const [fade, setFade] = useState({ left: false, right: false })
  const cleanup = useRef<(() => void) | null>(null)
  const ref = useCallback((el: T | null) => {
    cleanup.current?.()
    cleanup.current = null
    if (!el) return
    const update = () => {
      const max = el.scrollWidth - el.clientWidth
      const next = { left: max > 1 && el.scrollLeft > 1, right: max > 1 && el.scrollLeft < max - 1 }
      setFade((prev) => (prev.left === next.left && prev.right === next.right ? prev : next))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    size?.observe(el)
    const items = typeof MutationObserver === 'undefined' ? null : new MutationObserver(update)
    items?.observe(el, { childList: true })
    cleanup.current = () => {
      el.removeEventListener('scroll', update)
      size?.disconnect()
      items?.disconnect()
    }
  }, [])
  return { ref, left: fade.left, right: fade.right }
}
