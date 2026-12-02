import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Modal } from '@/components/ui'
import { stepPhoto } from '../attachments'
import type { Attachment } from '../types'
import styles from './PhotoLightbox.module.css'

/** 옆으로 밀어 넘기는 최소 거리 (px) */
const SWIPE = 50

/* 글 사진 크게 보기 (2026-12-02): 사진을 누르면 화면 가득 보여 주고, 글의 사진끼리 ‹ › · 방향키 · 옆으로 밀기로 넘겨요.
 * Esc · ✕ · 사진 밖 빈 곳을 누르면 닫히고, "원본 저장"으로 파일을 내려받아요.
 * 초점 가두기 · Esc · 배경 스크롤 막기 · 닫은 뒤 초점 되돌리기는 공용 Modal 이 해요 (글 상세가 다른 창 안에 있어도 맨 위 창만 닫힘). */
export function PhotoLightbox({ photos, start, onClose }: { photos: Attachment[]; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(() => stepPhoto(start, photos.length, 0))
  const swipeFrom = useRef<number | null>(null)
  /** 옆으로 민 직후의 click 은 빈 곳 누르기(닫기)로 치지 않음 */
  const swiped = useRef(false)
  const photo = photos[index]
  if (!photo) return null
  const many = photos.length > 1
  const go = (step: number) => setIndex((i) => stepPhoto(i, photos.length, step))
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      go(e.key === 'ArrowLeft' ? -1 : 1)
    }
  }
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') swipeFrom.current = e.clientX
  }
  const onPointerUp = (e: PointerEvent) => {
    const from = swipeFrom.current
    swipeFrom.current = null
    if (from === null || !many) return
    const moved = e.clientX - from
    if (Math.abs(moved) < SWIPE) return
    swiped.current = true
    go(moved > 0 ? -1 : 1)
  }
  return (
    <Modal open onClose={onClose} title={`사진 ${index + 1} / ${photos.length} 크게 보기`} className={styles.lightbox} hideClose>
      <div className={styles.frame} onKeyDown={onKeyDown}>
        <header className={styles.bar}>
          <button type="button" className={styles.close} onClick={onClose} aria-label="닫기">
            ✕
          </button>
          <span className={styles.count} aria-live="polite">
            {index + 1} / {photos.length}
          </span>
          <a className={styles.save} href={photo.data} download={photo.name}>
            원본 저장
          </a>
        </header>
        <div
          className={styles.stage}
          onClick={(e) => {
            if (swiped.current) swiped.current = false
            else if (e.target === e.currentTarget) onClose()
          }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            swipeFrom.current = null
          }}
        >
          <img className={styles.image} src={photo.data} alt={photo.name || `사진 ${index + 1}`} draggable={false} />
          {many && (
            <>
              <button type="button" className={`${styles.nav} ${styles.prev}`} onClick={() => go(-1)} disabled={index === 0} aria-label="이전 사진">
                ‹
              </button>
              <button type="button" className={`${styles.nav} ${styles.next}`} onClick={() => go(1)} disabled={index === photos.length - 1} aria-label="다음 사진">
                ›
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
