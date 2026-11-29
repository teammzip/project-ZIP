import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { getErrorMessage } from '@/lib/apiClient'
import common from '@/styles/common.module.css'
import { readReportPhoto, saveReportPhoto } from './api'
import { DocumentPhotoInput } from './DocumentPhotoInput'

export function ReportDocumentImport() {
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState<File | null>(null)
  const [draft, setDraft] = useState('')
  const [title, setTitle] = useState('수기 신고서 초안')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  const close = () => {
    setOpen(false)
    setPhoto(null)
    setDraft('')
    setTitle('수기 신고서 초안')
    setBody('')
    setError('')
  }

  const read = async () => {
    if (!photo || busy) return
    const session = useAuthStore.getState().sessionKey
    setBusy(true)
    setError('')
    try {
      const result = await readReportPhoto(photo)
      if (useAuthStore.getState().sessionKey !== session) return
      setDraft(result.draftId)
      setBody(result.text)
    } catch (cause) {
      setError(getErrorMessage(cause, '수기 신고서를 읽지 못했어요.'))
    } finally { setBusy(false) }
  }

  const save = async () => {
    if (!draft || !title.trim() || !body.trim() || body.length > 5000 || busy) return
    const session = useAuthStore.getState().sessionKey
    setBusy(true)
    setError('')
    try {
      const memo = await saveReportPhoto(draft, title, body)
      if (useAuthStore.getState().sessionKey !== session) return
      close()
      setSaved(memo.id)
      window.dispatchEvent(new Event('zip-memos-refresh'))
    } catch (cause) {
      setError(getErrorMessage(cause, '신고서 초안을 저장하지 못했어요.'))
    } finally { setBusy(false) }
  }

  if (!open) return <div className={common.stack}>
    <div><Button variant="line" onClick={() => { setOpen(true); setSaved('') }}>수기 신고서 초안 만들기</Button></div>
    {saved && <p role="status">신고서 초안을 저장했어요. <Link className={common.link} to={`/my/memo?id=${saved}`}>저장한 초안 열기</Link></p>}
  </div>

  return <Card title="수기 신고서 초안 만들기">
    <form className={common.form} aria-label="수기 신고서 초안" onSubmit={(event) => {
      event.preventDefault()
      void (draft ? save() : read())
    }}>
      <DocumentPhotoInput photo={photo} disabled={busy || !!draft} onChange={(file) => { setPhoto(file); setError('') }} />
      {!draft ? <>
        <p className={common.note}>글자 읽기를 누르면 사진을 Google Cloud Document AI로 보내요. 작성한 초안은 내 메모에 저장할 수 있어요.</p>
        <Button type="submit" disabled={!photo || busy}>{busy ? '글자를 읽는 중' : '글자 읽기'}</Button>
      </> : <>
        <p className={common.note} role="status">손글씨를 옮겨 적었어요. 원본과 비교해 제목과 내용을 수정해 주세요.</p>
        <label>신고서 제목<input required maxLength={60} value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>신고서 내용<textarea required rows={10} value={body} disabled={busy} onChange={(event) => setBody(event.target.value)} /></label>
        {body.length > 5000 && <p className={common.formError} role="status">메모에 저장하려면 내용을 5,000자 이내로 줄여 주세요. 현재 {body.length.toLocaleString()}자예요.</p>}
        <Button type="submit" disabled={busy || body.length > 5000}>{busy ? '저장 중' : '초안을 내 메모에 저장'}</Button>
      </>}
      <Button variant="line" onClick={close} disabled={busy}>닫기</Button>
      {error && <p role="alert" className={common.formError}>{error}</p>}
    </form>
  </Card>
}
