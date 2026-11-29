import { useEffect, useRef } from 'react'
import styles from './DocumentPhotoInput.module.css'

type Props = { photo: File | null; onChange: (photo: File | null) => void; disabled: boolean; sizeHint?: string }

export function DocumentPhotoInput({ photo, onChange, disabled, sizeHint = '최대 2MB' }: Props) {
  const original = useRef<HTMLAnchorElement>(null)
  const preview = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (!photo || !original.current || !preview.current) return
    const source = URL.createObjectURL(photo)
    original.current.href = source
    preview.current.src = source
    return () => URL.revokeObjectURL(source)
  }, [photo])

  return <div className={styles.picker}>
    <label>문서 사진 (JPG·PNG, {sizeHint})
      <input type="file" accept="image/jpeg,image/png" disabled={disabled} onChange={(event) => onChange(event.target.files?.[0] ?? null)} />
    </label>
    {photo && <a ref={original} target="_blank" rel="noreferrer" aria-label="원본 사진 크게 보기">
      <img ref={preview} className={styles.preview} alt="선택한 문서 사진 미리보기" />
    </a>}
  </div>
}
