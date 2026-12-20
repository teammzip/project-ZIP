import { useState } from 'react'
import { clearPhotoDebug, usePhotoDebugLog } from '../photoDebug'
import styles from './AiChat.module.css'

/** 사진 첨부 진단 기록 카드 (임시, /ai?debug=1 일 때만) */
export function PhotoDebugCard() {
  const log = usePhotoDebugLog()
  const [copied, setCopied] = useState('')
  const text = ['사진 진단 기록', navigator.userAgent, ...log.map((e) => `${e.t}  ${e.msg}`)].join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('복사했어요')
    } catch {
      setCopied('복사하지 못했어요. 아래 글을 길게 눌러 복사해 주세요.')
    }
  }

  return (
    <section className={styles.photoDebug} aria-label="사진 진단 기록">
      <strong>📋 사진 진단 기록</strong>
      <pre>{log.length ? log.map((e) => `${e.t}  ${e.msg}`).join('\n') : '아직 기록이 없어요. 사진을 찍거나 골라 보세요.'}</pre>
      <div>
        <button type="button" onClick={() => void copy()}>복사</button>
        <button type="button" onClick={() => { clearPhotoDebug(); setCopied('') }}>지우기</button>
        {copied && <span role="status">{copied}</span>}
      </div>
    </section>
  )
}
