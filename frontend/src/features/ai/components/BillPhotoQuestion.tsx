import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import type { RegisteredBill } from '@/features/documents/api'
import { BillReportPrompt } from '@/features/documents/BillReportPrompt'
import { apiClient, getErrorMessage } from '@/lib/apiClient'
import { shrinkPhoto } from '@/lib/shrinkPhoto'
import { useBillingTimeZone } from '@/features/life/useBillingTimeZone'
import { useLocalMonth } from '@/features/life/useLocalMonth'
import { AI_REPLY_TIMEOUT, createConversation, type BillPhotoDecisionResponse, type BillPhotoResponse, type EntryPoint } from '../api'
import common from '@/styles/common.module.css'
import styles from './AiChat.module.css'

type Props = {
  entryPoint: EntryPoint
  onExchange: (question: string, answer: string, registered: boolean) => void
}
export function BillPhotoQuestion({ entryPoint, onExchange }: Props) {
  const userId = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const client = useQueryClient()
  const { choice, resolving } = useBillingTimeZone()
  const preferred = choice?.source === 'device' ? undefined : choice?.timeZone
  const { timeZone, currentMonth } = useLocalMonth(preferred)
  const ready = !resolving && (!preferred || preferred === timeZone)
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState<File | null>(null)
  const [question, setQuestion] = useState('이 고지서의 금액과 납부 기한을 읽어 주세요.')
  const [draft, setDraft] = useState<{ id: string; conversation: string; answer: string } | null>(null)
  const [registeredBill, setRegisteredBill] = useState<RegisteredBill | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const text = question.trim()
  const canSend = !busy && !draft && !!photo && ready && !!userId && !!sessionKey && !!text
  const send = async () => {
    if (!canSend) return
    const owner = { userId, sessionKey }
    const current = () => useAuthStore.getState().user?.id === owner.userId && useAuthStore.getState().sessionKey === owner.sessionKey
    setBusy(true)
    setError('')
    try {
      // 금액과 QR을 읽을 수 있도록 일반 첨부보다 큰 크기와 높은 JPEG 품질을 사용합니다.
      const sending = await shrinkPhoto(photo, { maxSide: 2400, quality: 0.92 })
      if (!current()) return
      if (!sending.size || sending.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(sending.type)) {
        setError('2MB 이하의 JPG 또는 PNG 고지서를 선택해 주세요.')
        return
      }
      const id = await createConversation(entryPoint, 'bill')
      if (!current()) return
      if (!id) throw new Error('로그인과 서버 연결을 확인해 주세요. 대화방을 만들지 못했어요.')
      const body = new FormData()
      body.append('photo', sending)
      body.append('question', text)
      const { data } = await apiClient.post<BillPhotoResponse>(`/ai/conversations/${id}/bill-photo`, body, { params: { month: currentMonth, timeZone }, timeout: AI_REPLY_TIMEOUT })
      if (!current()) return
      onExchange(text, data.reply.text, false)
      setDraft({ id: data.draftId, conversation: id, answer: data.reply.text })
      setOpen(false)
    } catch (e) { if (current()) setError(getErrorMessage(e, '고지서를 읽지 못했어요. 다시 시도해 주세요.')) }
    finally { setBusy(false) }
  }
  const decide = async (register: boolean) => {
    if (!draft || busy || !sessionKey || !userId) return
    const owner = { userId, sessionKey }
    const current = () => useAuthStore.getState().user?.id === owner.userId && useAuthStore.getState().sessionKey === owner.sessionKey
    setBusy(true); setError('')
    try {
      const { data } = await apiClient.post<BillPhotoDecisionResponse>(
        '/ai/conversations/' + draft.conversation + '/bill-photo/' + draft.id + '/decision', { register })
      if (!current()) return
      onExchange(register ? '가계부에 등록해 주세요.' : '등록하지 않을게요.', data.reply.text, data.registered)
      setDraft(null)
      setPhoto(null)
      if (data.registered) {
        setRegisteredBill(data.reply.card?.data.bill ?? null)
        void client.invalidateQueries({ queryKey: ['monthly-bills'] })
      }
    } catch (e) {
      if (!current()) return
      if (isAxiosError(e) && (e.response?.status === 404 || e.response?.status === 410)) {
        setDraft(null)
        if (register) {
          setOpen(true)
          setError('인식 결과를 다시 불러와야 해요. 선택한 사진으로 고지서 읽기를 다시 눌러 주세요.')
        } else setPhoto(null)
        return
      }
      setError(getErrorMessage(e, '등록 여부를 처리하지 못했어요.'))
    }
    finally { setBusy(false) }
  }
  return <div className={styles.billQuestion}>
    <Button variant="line" onClick={() => { setOpen(!open); setRegisteredBill(null) }} disabled={busy || !!draft}>고지서 사진·QR로 물어보기</Button>
    {open && <form onSubmit={(e) => { e.preventDefault(); void send() }} className={common.form}>
      <label>저장된 사진 선택<input type="file" accept="image/jpeg,image/png" disabled={busy} onChange={(e) => { if (e.target.files?.[0]) { setPhoto(e.target.files[0]); setError('') } e.target.value = '' }} /></label>
      <label>카메라로 촬영<input type="file" accept="image/jpeg,image/png" capture="environment" disabled={busy} onChange={(e) => { if (e.target.files?.[0]) { setPhoto(e.target.files[0]); setError('') } e.target.value = '' }} /></label>
      {photo && <p role="status">선택한 사진: {photo.name}</p>}
      <label>질문<input value={question} maxLength={2000} disabled={busy} onChange={(e) => setQuestion(e.target.value)} /></label>
      <p className={common.note}>사진·QR을 읽어 금액과 납부 기한을 안내해요. 확인 후 등록에 동의하시면 {currentMonth} 고정 지출에 저장해요. QR에 링크만 있으면 고지서 전체 사진이 필요해요.</p>
      <Button type="submit" disabled={!canSend}>{busy ? '고지서를 읽는 중' : '고지서 읽기'}</Button>
      {!sessionKey && <p>로그인 후 이용해 주세요.</p>}
    </form>}
    {draft && <section aria-label="고지서 등록 확인">
      <p>{draft.answer}</p>
      <Button disabled={busy} onClick={() => void decide(true)}>가계부에 등록</Button>
      <Button variant="line" disabled={busy} onClick={() => void decide(false)}>등록 안 함</Button>
    </section>}
    {registeredBill && <BillReportPrompt bill={registeredBill} />}
    {error && <p role="alert" className={common.formError}>{error}</p>}
  </div>
}
