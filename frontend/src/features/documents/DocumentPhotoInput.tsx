import { useEffect, useRef } from 'react'
import styles from './DocumentPhotoInput.module.css'

type Props = { photo: File | null; onChange: (photo: File | null) => void; disabled: boolean; sizeHint?: string; allowPdf?: boolean; previewPhoto?: File; showPhotoLink?: boolean }

export function DocumentPhotoInput({ photo, onChange, disabled, sizeHint = '최대 2MB', allowPdf = false, previewPhoto, showPhotoLink }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const original = useRef<HTMLAnchorElement>(null)
  const preview = useRef<HTMLImageElement>(null)
  const pdf = allowPdf && photo?.type === 'application/pdf'
  const hasPreview = !!photo && (pdf || ['image/jpeg', 'image/png'].includes(photo.type))
  useEffect(() => {
    if (!photo && input.current) input.current.value = ''
  }, [photo])
  useEffect(() => {
    if (!photo || !hasPreview || !original.current) return
    const source = URL.createObjectURL(previewPhoto ?? photo)
    original.current.href = source
    if (preview.current) preview.current.src = source
    return () => URL.revokeObjectURL(source)
  }, [photo, hasPreview, previewPhoto])

  return <div className={styles.picker}>
    <label>{allowPdf ? `수입 문서 (PDF·JPG·PNG, ${sizeHint})` : `문서 사진 (JPG·PNG, ${sizeHint})`}
      <input ref={input} type="file" accept={allowPdf ? 'application/pdf,image/jpeg,image/png' : 'image/jpeg,image/png'} disabled={disabled}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)} />
    </label>
    {hasPreview && <a ref={original} target="_blank" rel="noreferrer" aria-label={pdf ? 'PDF 원본 열기' : previewPhoto ? '회전한 사진 크게 보기' : '원본 사진 크게 보기'}>
      {pdf ? 'PDF 원본 열기' : <>
        <img ref={preview} className={styles.preview} alt="선택한 문서 사진 미리보기" />
        {showPhotoLink && <span className={styles.previewLink}>사진 크게 보기</span>}
      </>}
    </a>}
  </div>
}
