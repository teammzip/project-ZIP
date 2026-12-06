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
import { readBillReport, readReportPhoto, rotateReportPhoto, saveBillReport, type BillReportMemo } from './api'
import { DocumentPhotoInput } from './DocumentPhotoInput'
import { readReportItems, reportItemText, type ReportItem } from './reportItems'
import styles from './ReportDocumentImport.module.css'

type ReviewItem = ReportItem & { checked: boolean }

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
      {!!billId && <BillReportEditor key={`${month}:${billId}`} month={month} billId={billId} />}
    </div>
  </Card>
}

export function BillReportEditor({ month, billId }: { month: string; billId: string }) {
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
  const otherDetails = useRef<HTMLDetailsElement>(null)
  const [base, setBase] = useState(initial)
  const [photo, setPhoto] = useState<File | null>(null)
  const [turnedPhoto, setTurnedPhoto] = useState<{ file: File; angle: 90 | 180 | 270 } | null>(null)
  const [draftId, setDraftId] = useState('')
  const [items, setItems] = useState<ReviewItem[]>([])
  const [title, setTitle] = useState(initial.title)
  const [body, setBody] = useState(initial.body)
  const [busy, setBusy] = useState<'reading' | 'saving' | 'rotating' | null>(null)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [saved, setSaved] = useState(false)

  const rotate = async (degrees: 90 | 270) => {
    if (!photo || pending.current || draftId) return
    const angle = ((turnedPhoto?.angle ?? 0) + degrees) % 360 as 0 | 90 | 180 | 270
    if (!angle) {
      setTurnedPhoto(null)
      return
    }
    pending.current = true
    setBusy('rotating')
    setError('')
    try {
      const file = await rotateReportPhoto(photo, angle)
      if (file === photo) setError('사진을 회전하지 못했어요.')
      else setTurnedPhoto({ file, angle })
    } finally { pending.current = false; setBusy(null) }
  }

  const read = async () => {
    if (!photo || pending.current) return
    const session = useAuthStore.getState().sessionKey
    pending.current = true
    setBusy('reading')
    setSaved(false)
    setError('')
    try {
      const result = await readReportPhoto(turnedPhoto?.file ?? photo)
      if (useAuthStore.getState().sessionKey !== session) return
      setDraftId(result.draftId)
      setItems(readReportItems(result.text).map((item) => ({ ...item, checked: false })))
    } catch (cause) {
      setError(getErrorMessage(cause, '수기 신고서를 읽지 못했어요.'))
    } finally { pending.current = false; setBusy(null) }
  }

  const otherCount = items.filter((item) => item.kind === 'other').length
  const selectedItems = items.filter((item) => item.checked).map(reportItemText).filter(Boolean)
  const memoBody = draftId && selectedItems.length
    ? [body.trimEnd(), selectedItems.join('\n')].filter(Boolean).join('\n\n')
    : body
  const canSave = (draftId ? selectedItems.length > 0 : !!base.memoId) && !!title.trim() && !!memoBody.trim() && memoBody.length <= 5000
  const save = async () => {
    if (!canSave || pending.current || stale) return
    const session = useAuthStore.getState().sessionKey
    pending.current = true
    setBusy('saving')
    setError('')
    try {
      const result = await saveBillReport(billId, month, { title, body: memoBody, revision: base.revision, ...(draftId ? { draftId } : {}) })
      if (useAuthStore.getState().sessionKey !== session) return
      setBase(result)
      setTitle(result.title)
      setBody(result.body)
      setDraftId('')
      setItems([])
      setPhoto(null)
      setTurnedPhoto(null)
      setSaved(true)
      void client.invalidateQueries({ queryKey: ['monthly-bills'] })
      void client.invalidateQueries({ queryKey: ['report-bill-options'] })
      window.dispatchEvent(new Event('zip-memos-refresh'))
    } catch (cause) {
      setStale(axios.isAxiosError(cause) && cause.response?.data?.code === 'REPORT_MEMO_CHANGED')
      setError(getErrorMessage(cause, '고지서 메모를 저장하지 못했어요.'))
    } finally { pending.current = false; setBusy(null) }
  }

  const updateItem = (index: number, item: ReviewItem) => {
    const checked = item.checked && !!reportItemText(item)
    setItems((current) => current.map((row, i) => i === index ? { ...item, checked } : row))
  }

  const renderItems = (kind: ReportItem['kind']) => <ul className={styles.items}>
    {items.map((item, index) => {
      if (item.kind !== kind) return null
      const text = reportItemText(item)
      return <li key={index} className={item.kind === 'charge' ? styles.charge : undefined}>
        <input type="checkbox" className={common.checkbox} aria-label={`메모에 포함: ${text || `${index + 1}번 항목`}`}
          checked={item.checked} disabled={!text} onChange={(event) => updateItem(index, { ...item, checked: event.target.checked })} />
        {item.kind === 'charge' ? <>
          <input aria-label={`${index + 1}번 요금 항목명`} value={item.label}
            onChange={(event) => updateItem(index, { ...item, label: event.target.value })} />
          <input aria-label={`${item.label.trim() || `${index + 1}번 항목`} 금액`} value={item.amount} className={styles.amount}
            onChange={(event) => updateItem(index, { ...item, amount: event.target.value })} />
        </> : <textarea rows={1} aria-label={`${index + 1}번 항목 내용`} value={item.text}
          onChange={(event) => updateItem(index, { ...item, text: event.target.value })} />}
      </li>
    })}
  </ul>

  return <form className={common.form} aria-label="수기 신고서" onSubmit={(event) => { event.preventDefault(); void save() }}>
    <DocumentPhotoInput photo={photo} previewPhoto={turnedPhoto?.file} showPhotoLink sizeHint="1MB까지 전송" disabled={!!busy || !!draftId} onChange={(file) => {
      setPhoto(file); setTurnedPhoto(null); setError(''); setSaved(false)
    }} />
    {!draftId && <>
      {photo && <div className={styles.actions}>
        <Button type="button" variant="line" disabled={!!busy} onClick={() => void rotate(270)}>왼쪽으로 회전</Button>
        <Button type="button" variant="line" disabled={!!busy} onClick={() => void rotate(90)}>오른쪽으로 회전</Button>
      </div>}
      <p className={common.note}>글자 읽기를 누르면 사진을 OCR.space(유럽)에 보내요. 1MB를 넘는 사진은 줄여서 보내요.</p>
      <Button type="button" variant="line" disabled={!photo || !!busy || stale} onClick={() => void read()}>{busy === 'reading' ? '글자를 읽는 중' : '글자 읽기'}</Button>
    </>}
    {(base.memoId || draftId) && <label>신고서 제목<input required maxLength={60} value={title} disabled={!!busy} onChange={(event) => { setTitle(event.target.value); setSaved(false) }} /></label>}
    {(base.memoId || (draftId && base.body)) && <label>{draftId ? '기존 메모 내용' : '신고서 내용'}<textarea required={!draftId} rows={draftId ? 4 : 10} value={body} disabled={!!busy} onChange={(event) => { setBody(event.target.value); setSaved(false) }} /></label>}
    {draftId && <>
      <fieldset className={styles.review} disabled={!!busy}>
        <legend>메모에 등록할 항목</legend>
        <p className={common.note}>항목을 체크하면 금액도 함께 저장돼요. 사진과 비교해 항목명과 금액을 수정할 수 있어요.</p>
        {otherCount < items.length
          ? <><p className={styles.groupTitle}>요금 항목</p>{renderItems('charge')}</>
          : <p className={common.note}>요금과 금액이 함께 인식된 항목이 없어요.</p>}
        <details className={styles.other} ref={otherDetails} hidden={!otherCount}>
          <summary>기타 인식 내용 ({otherCount}개)</summary>
          <p className={common.note}>주소, 안내문, 손글씨 중 필요한 내용만 체크해 주세요.</p>
          {renderItems('other')}
        </details>
        <p role="status">선택한 항목 {selectedItems.length}개</p>
        <div className={styles.actions}>
          <Button type="button" variant="line" onClick={() => {
            if (otherDetails.current) otherDetails.current.open = true
            setItems((current) => [...current, { kind: 'other', text: '', checked: false }])
          }}>항목 직접 추가</Button>
          <Button type="button" variant="line" onClick={() => { setDraftId(''); setItems([]); setError('') }}>인식 결과 취소</Button>
        </div>
      </fieldset>
    </>}
    {(base.memoId || draftId) && <>
      {memoBody.length > 5000 && <p className={common.formError} role="status">내용을 5,000자 이내로 줄여 주세요. 현재 {memoBody.length.toLocaleString()}자예요.</p>}
      <Button type="submit" disabled={!canSave || !!busy || stale}>{busy === 'saving' ? '저장 중' : base.memoId ? '고지서 메모 수정' : '고지서 메모로 등록'}</Button>
    </>}
    {error && <p role="alert" className={common.formError}>{error}</p>}
    {stale && <Button type="button" variant="line" onClick={onReload}>최신 메모 다시 열기</Button>}
    {saved && <p role="status">고정 지출의 고지서 메모에 저장했어요. <Link className={common.link} to={`/my/budget/expense?month=${month}`}>고정 지출 확인</Link></p>}
    {base.memoId && <Link className={common.link} to={`/my/memo?id=${base.memoId}`}>연결된 메모 열기</Link>}
  </form>
}
