import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { invalidateMonthlyBillsMonth } from '@/features/life/ledgerQueries'
import { getErrorMessage } from '@/lib/apiClient'
import common from '@/styles/common.module.css'
import { BILL_NAMES, readBillPhoto, registerBillPhoto, type BillKind, type RegisteredBill } from './api'
import { DocumentPhotoInput } from './DocumentPhotoInput'
type Props = {
  month: string
  currentMonth: string
  timeZone: string
  canImport: boolean
  onRegistered: (month: string) => void
  onOpenReport: (bill: RegisteredBill, opener: HTMLButtonElement) => void
}

export function BillDocumentImport({ month, currentMonth, timeZone, canImport, onRegistered, onOpenReport }: Props) {
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof readBillPhoto>> | null>(null)
  const [review, setReview] = useState({ month, kind: '' as BillKind | '', name: '', amount: '', dueDate: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [registeredBill, setRegisteredBill] = useState<RegisteredBill | null>(null)
  const [showReportPrompt, setShowReportPrompt] = useState(false)

  const close = () => {
    setOpen(false)
    setPhoto(null)
    setPreview(null)
    setError('')
  }

  const read = async () => {
    if (!photo || busy || !canImport) return
    const session = useAuthStore.getState().sessionKey
    setBusy(true)
    setError('')
    try {
      const result = await readBillPhoto(photo, month, timeZone)
      if (useAuthStore.getState().sessionKey !== session) return
      setPreview(result)
      setReview({ month, kind: result.kind, name: result.kind ? BILL_NAMES[result.kind] : '',
        amount: result.amount?.toString() ?? '', dueDate: result.dueDate ?? '' })
    } catch (cause) {
      setError(getErrorMessage(cause, '고지서를 읽지 못했어요.'))
    } finally { setBusy(false) }
  }

  const register = async () => {
    if (!preview || !review.kind || !review.amount || busy || !canImport) return
    const { user, sessionKey } = useAuthStore.getState()
    if (!user || !sessionKey) return
    const current = () => {
      const auth = useAuthStore.getState()
      return auth.user?.id === user.id && auth.sessionKey === sessionKey
    }
    setBusy(true)
    setError('')
    try {
      const result = await registerBillPhoto(preview.draftId, { ...review, kind: review.kind, amount: Number(review.amount) })
      if (!current()) return
      setRegisteredBill(result)
      setShowReportPrompt(true)
      close()
      void invalidateMonthlyBillsMonth(client, user.id, sessionKey, result.month)
      onRegistered(result.month)
    } catch (cause) {
      if (!current()) return
      if (isAxiosError(cause) && (cause.response?.status === 404 || cause.response?.status === 410)) {
        setPreview(null)
        setError('인식 결과를 다시 불러와야 해요. 선택한 사진으로 고지서 읽기를 다시 눌러 주세요.')
        return
      }
      setError(getErrorMessage(cause, '고지서를 등록하지 못했어요.'))
    } finally { setBusy(false) }
  }

  return <div className={common.stack}>
    {!open && canImport && <div><Button variant="line" onClick={() => { setOpen(true); setRegisteredBill(null) }}>고지서 가져오기</Button></div>}
    {registeredBill?.month === month && <>
      <p role="status">{registeredBill.month} 고지서를 미납으로 등록했어요.</p>
      {showReportPrompt && <section aria-label="수기 신고서 작성 여부" className={common.actions}>
        <Button variant="line" aria-haspopup="dialog" onClick={(event) => onOpenReport(registeredBill, event.currentTarget)}>수기 신고서 등록</Button>
        <Button variant="ghost" onClick={() => setShowReportPrompt(false)}>나중에</Button>
      </section>}
    </>}
    {open && <form className={common.form} aria-label="고지서 가져오기" onSubmit={(event) => {
      event.preventDefault()
      void (preview ? register() : read())
    }}>
      <DocumentPhotoInput photo={photo} disabled={busy || !!preview} onChange={(file) => { setPhoto(file); setError('') }} />
      {!preview ? <>
        <p className={common.note}>전기·가스·수도·관리비 고지서를 한 장씩 읽어요. 읽기를 누르면 사진을 Google Gemini로 보내요.</p>
        <Button type="submit" disabled={!photo || busy || !canImport}>{busy ? '고지서를 읽는 중' : '고지서 읽기'}</Button>
      </> : <>
        <p role="status" className={common.note}>자동 입력된 항목을 원본과 비교하고 빈칸을 채워 주세요.</p>
        <p className={common.note}>발행처 {preview.issuer ?? '미확인'} · 청구 연월 {preview.billingMonth ?? '미확인'}</p>
        <label>고지서 종류<select required value={review.kind} disabled={busy} onChange={(event) => {
          const kind = event.target.value as BillKind | ''
          setReview({ ...review, kind, name: kind ? BILL_NAMES[kind] : '' })
        }}>
          <option value="">선택해 주세요</option>
          {Object.entries(BILL_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></label>
        <label>항목 이름<input required maxLength={30} value={review.name} disabled={busy}
          onChange={(event) => setReview({ ...review, name: event.target.value })} /></label>
        <label>최종 납부액 (원)<input required type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" value={review.amount}
          disabled={busy} onChange={(event) => setReview({ ...review, amount: event.target.value })} /></label>
        <label>납부 기한<input required type="date" value={review.dueDate} disabled={busy}
          onChange={(event) => setReview({ ...review, dueDate: event.target.value })} /></label>
        <label>가계부 등록 월<input required type="month" min="0001-01" max={currentMonth} value={review.month} disabled={busy}
          onChange={(event) => setReview({ ...review, month: event.target.value })} /></label>
        {preview.billingMonth && preview.billingMonth <= currentMonth && preview.billingMonth !== review.month &&
          <Button variant="line" disabled={busy} onClick={() => setReview({ ...review, month: preview.billingMonth ?? month })}>
            청구 연월을 등록 월로 사용
          </Button>}
        <Button type="submit" disabled={busy || !canImport}>{busy ? '등록 중' : '확인하고 등록'}</Button>
      </>}
      <Button variant="line" onClick={close} disabled={busy}>닫기</Button>
      {error && <p role="alert" className={common.formError}>{error}</p>}
    </form>}
  </div>
}
