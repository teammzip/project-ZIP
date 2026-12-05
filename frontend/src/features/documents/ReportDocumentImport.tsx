import axios from 'axios'
import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button, Card } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { readMonthlyBills } from '@/features/life/billsApi'
import { reportBillMemoKey, reportBillOptionsKey } from '@/features/life/ledgerQueries'
import { selectedMonth } from '@/features/life/monthlyPeriod'
import { useBillingTimeZone } from '@/features/life/useBillingTimeZone'
import { useLocalMonth } from '@/features/life/useLocalMonth'
import { getErrorMessage } from '@/lib/apiClient'
import common from '@/styles/common.module.css'
import { readBillReport, readReportPhoto, saveBillReport, type BillReportMemo } from './api'
import { DocumentPhotoInput } from './DocumentPhotoInput'

export function ReportDocumentImport({ initialMonth, initialBill }: { initialMonth: string | null; initialBill: string | null }) {
  const owner = useAuthStore((state) => state.user?.id)
  const session = useAuthStore((state) => state.sessionKey)
  const { choice, resolving } = useBillingTimeZone()
  const preferredZone = choice?.source === 'device' ? undefined : choice?.timeZone
  const { currentMonth, timeZone } = useLocalMonth(preferredZone)
  const [selected, setSelected] = useState(initialMonth)
  const [billId, setBillId] = useState(initialBill ?? '')
  const month = selectedMonth(selected, currentMonth)
  const ready = !!owner && !!session && !resolving && (!preferredZone || timeZone === preferredZone)
  const bills = useQuery({
    queryKey: [...reportBillOptionsKey(owner, session), timeZone, month],
    queryFn: ({ signal }) => readMonthlyBills(month, timeZone, signal),
    enabled: ready, retry: false,
  })
  const choices = bills.data?.items.filter((bill) => bill.snapshot) ?? []
  const selectedBill = choices.find((bill) => bill.id === billId)

  return <Card title="수기 신고서">
    <div className={common.form}>
      <label>고지서 등록 월<input type="month" min="0001-01" max={currentMonth} value={month} onChange={(event) => {
        if (!event.target.value) return
        setSelected(event.target.value)
        setBillId('')
      }} /></label>
      <label>등록된 고지서<select value={selectedBill ? billId : ''} disabled={!choices.length} onChange={(event) => setBillId(event.target.value)}>
        <option value="">고지서를 선택해 주세요</option>
        {choices.map((bill) => <option key={bill.id} value={bill.id}>{bill.name} · {bill.amount.toLocaleString('ko-KR')}원{bill.memoId ? ' · 메모 있음' : ''}</option>)}
      </select></label>
      {(!ready || bills.isPending) && <p role="status">등록된 고지서를 불러오는 중이에요.</p>}
      {bills.isError && <p role="alert">{getErrorMessage(bills.error, '고지서를 불러오지 못했어요.')} <Button variant="line" onClick={() => void bills.refetch()}>다시 조회</Button></p>}
      {ready && bills.isSuccess && !choices.length && <p>이 달에 등록된 고지서가 없어요. <Link className={common.link} to={`/my/budget/expense?month=${month}`}>고정 지출 열기</Link></p>}
      {ready && bills.isSuccess && !!billId && !selectedBill && <p role="status">선택한 고지서가 이 달에 없어요.</p>}
      {!!billId && <BillMemoEditor key={`${month}:${billId}`} month={month} billId={billId} />}
    </div>
  </Card>
}

function BillMemoEditor({ month, billId }: { month: string; billId: string }) {
  const session = useAuthStore((state) => state.sessionKey)
  const [version, setVersion] = useState(0)
  const memo = useQuery({
    queryKey: [...reportBillMemoKey(session, month, billId), version],
    queryFn: ({ signal }) => readBillReport(billId, month, signal),
    retry: false, staleTime: Infinity, gcTime: 0,
  })
  if (memo.isPending) return <p role="status">고지서 메모를 불러오는 중이에요.</p>
  if (memo.isError) return <p role="alert">{getErrorMessage(memo.error, '고지서 메모를 불러오지 못했어요.')} <Button variant="line" onClick={() => void memo.refetch()}>다시 조회</Button></p>
  if (memo.data.checklist) return <p>이 고지서에 체크리스트가 연결되어 있어요. <Link className={common.link} to={`/my/memo?id=${memo.data.memoId}`}>체크리스트 열기</Link></p>
  return <ReportFields key={version} billId={billId} month={month} initial={memo.data} onReload={() => setVersion(version + 1)} />
}

function ReportFields({ billId, month, initial, onReload }: { billId: string; month: string; initial: BillReportMemo; onReload: () => void }) {
  const client = useQueryClient()
  const pending = useRef(false)
  const [base, setBase] = useState(initial)
  const [photo, setPhoto] = useState<File | null>(null)
  const [draftId, setDraftId] = useState('')
  const [beforeRead, setBeforeRead] = useState('')
  const [title, setTitle] = useState(initial.title)
  const [body, setBody] = useState(initial.body)
  const [busy, setBusy] = useState<'reading' | 'saving' | null>(null)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [saved, setSaved] = useState(false)

  const read = async () => {
    if (!photo || pending.current) return
    const session = useAuthStore.getState().sessionKey
    pending.current = true
    setBusy('reading')
    setSaved(false)
    setError('')
    try {
      const result = await readReportPhoto(photo)
      if (useAuthStore.getState().sessionKey !== session) return
      setDraftId(result.draftId)
      setBeforeRead(body)
      setBody((text) => text.trim() ? `${text}\n\n${result.text}` : result.text)
    } catch (cause) {
      setError(getErrorMessage(cause, '수기 신고서를 읽지 못했어요.'))
    } finally { pending.current = false; setBusy(null) }
  }

  const canSave = (base.memoId || draftId) && !!title.trim() && !!body.trim() && body.length <= 5000
  const save = async () => {
    if (!canSave || pending.current || stale) return
    const session = useAuthStore.getState().sessionKey
    pending.current = true
    setBusy('saving')
    setError('')
    try {
      const result = await saveBillReport(billId, month, { title, body, revision: base.revision, ...(draftId ? { draftId } : {}) })
      if (useAuthStore.getState().sessionKey !== session) return
      setBase(result)
      setTitle(result.title)
      setBody(result.body)
      setDraftId('')
      setPhoto(null)
      setSaved(true)
      void client.invalidateQueries({ queryKey: ['monthly-bills'] })
      void client.invalidateQueries({ queryKey: ['report-bill-options'] })
      window.dispatchEvent(new Event('zip-memos-refresh'))
    } catch (cause) {
      setStale(axios.isAxiosError(cause) && cause.response?.data?.code === 'REPORT_MEMO_CHANGED')
      setError(getErrorMessage(cause, '고지서 메모를 저장하지 못했어요.'))
    } finally { pending.current = false; setBusy(null) }
  }

  return <form className={common.form} aria-label="수기 신고서" onSubmit={(event) => { event.preventDefault(); void save() }}>
    <DocumentPhotoInput photo={photo} sizeHint="1MB까지 전송" disabled={!!busy || !!draftId} onChange={(file) => { setPhoto(file); setError(''); setSaved(false) }} />
    {!draftId && <>
      <p className={common.note}>글자 읽기를 누르면 사진을 OCR.space(유럽)에 보내요. 1MB를 넘는 사진은 줄여서 보내요.</p>
      <Button type="button" variant="line" disabled={!photo || !!busy || stale} onClick={() => void read()}>{busy === 'reading' ? '글자를 읽는 중' : '글자 읽기'}</Button>
    </>}
    {draftId && <>
      <p role="status">손글씨를 본문에 넣었어요. 원본과 비교해 확인해 주세요.</p>
      <Button type="button" variant="line" disabled={!!busy} onClick={() => {
        setBody(beforeRead); setDraftId(''); setPhoto(null); setError('')
      }}>인식 전 내용으로 되돌리기</Button>
    </>}
    {(base.memoId || draftId) && <>
      <label>신고서 제목<input required maxLength={60} value={title} disabled={!!busy} onChange={(event) => { setTitle(event.target.value); setSaved(false) }} /></label>
      <label>신고서 내용<textarea required rows={10} value={body} disabled={!!busy} onChange={(event) => { setBody(event.target.value); setSaved(false) }} /></label>
      {body.length > 5000 && <p className={common.formError} role="status">내용을 5,000자 이내로 줄여 주세요. 현재 {body.length.toLocaleString()}자예요.</p>}
      <Button type="submit" disabled={!canSave || !!busy || stale}>{busy === 'saving' ? '저장 중' : base.memoId ? '고지서 메모 수정' : '고지서 메모로 등록'}</Button>
    </>}
    {error && <p role="alert" className={common.formError}>{error}</p>}
    {stale && <Button type="button" variant="line" onClick={onReload}>최신 메모 다시 열기</Button>}
    {saved && <p role="status">고정 지출의 고지서 메모에 저장했어요. <Link className={common.link} to={`/my/budget/expense?month=${month}`}>고정 지출 확인</Link></p>}
    {base.memoId && <Link className={common.link} to={`/my/memo?id=${base.memoId}`}>연결된 메모 열기</Link>}
  </form>
}
