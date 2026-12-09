import { isAxiosError } from 'axios'
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button, Modal } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { useLedgerCategorySettings } from '@/features/life/ledgerCategories'
import { incomeDocumentReceiptKey, invalidateIncomeDocumentReceipt, invalidateLedgerIncomeMonths, invalidateSalaryIncome } from '@/features/life/ledgerQueries'
import { useBillingTimeZone } from '@/features/life/useBillingTimeZone'
import { getErrorMessage } from '@/lib/apiClient'
import { won } from '@/lib/date'
import common from '@/styles/common.module.css'
import { INCOME_DOCUMENT_LABELS, getIncomeDocumentReceipt, readIncomeDocument, registerIncomeDocument, type IncomePreview, type RegisteredIncome } from './api'
import { DocumentPhotoInput } from './DocumentPhotoInput'
import styles from './IncomeDocumentImport.module.css'

export function AiIncomeDocumentImport({ startOpen }: { startOpen: boolean }) {
  const { choice } = useBillingTimeZone()
  const session = useAuthStore((state) => state.sessionKey)
  return <IncomeDocumentImport key={session} timeZone={choice?.timeZone} startOpen={startOpen} />
}

type Props = { timeZone?: string; startOpen?: boolean }

function IncomeDocumentImport({ timeZone, startOpen = false }: Props) {
  const [open, setOpen] = useState(startOpen)
  const [saved, setSaved] = useState<RegisteredIncome | null>(null)
  return <div className={common.stack}>
    {saved && <IncomeDocumentReceipt record={saved} />}
    {open ? <IncomeDocumentReview timeZone={timeZone} onClose={() => setOpen(false)} onSaved={(result) => {
      setSaved(result)
      setOpen(false)
    }} /> : <Button variant="line" block onClick={() => { setSaved(null); setOpen(true) }}>수입 문서 가져오기</Button>}
  </div>
}

export type ReviewedSalaryDocument = { draftId: string; amount: number; receivedDate: string }

export function SalaryDocumentButton({ timeZone, autoRegister, onReviewed, onRegistered, disabled, beforeRegister }: {
  timeZone: string; autoRegister?: boolean; onReviewed?: (document: ReviewedSalaryDocument) => void; onRegistered?: (record: RegisteredIncome) => void; disabled?: boolean; beforeRegister?: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState<RegisteredIncome | null>(null)
  return <div className={common.stack}>
    <div><Button variant="line" disabled={disabled} onClick={() => { setSaved(null); setOpen(true) }}>수입 문서 가져오기</Button></div>
    {saved && <IncomeDocumentReceipt record={saved} />}
    <Modal open={open} onClose={() => setOpen(false)} title="월급 문서 가져오기">
      <IncomeDocumentReview salaryOnly timeZone={timeZone} autoRegister={autoRegister} beforeRegister={beforeRegister} onClose={() => setOpen(false)}
        onSaved={(record) => { setOpen(false); setSaved(record); onRegistered?.(record) }}
        onReviewed={onReviewed ? (document) => { onReviewed(document); setOpen(false) } : undefined} />
    </Modal>
  </div>
}

function IncomeDocumentReceipt({ record, existing }: { record: RegisteredIncome; existing?: boolean }) {
  const owner = useAuthStore((state) => state.user?.id)
  const session = useAuthStore((state) => state.sessionKey)
  const query = useQuery({
    queryKey: incomeDocumentReceiptKey(owner, session, record.id),
    queryFn: ({ signal }) => getIncomeDocumentReceipt(record.id, signal),
    enabled: !!owner && !!session,
    gcTime: 0, staleTime: 0, retry: false,
  })
  if (!owner || !session) return null
  const row = query.isError ? undefined : query.data
  const month = row ? row.date.slice(0, 7) : record.month
  const missing = isAxiosError(query.error) && query.error.response?.status === 404
  return <section className={styles.receipt} aria-label="수입 문서 등록 결과">
    <p role="status">{month} 고정 수입에 {existing ? '이미 등록한 문서예요.' : '등록했어요.'}</p>
    {row ? <dl className={styles.receiptDetails}>
      <div><dt>분류</dt><dd>{row.cat}</dd></div>
      <div><dt>등록 금액</dt><dd>{won(row.amount)}</dd></div>
      <div><dt>수령일</dt><dd><time dateTime={row.date}>{row.date}</time></dd></div>
    </dl> : missing ? <p className={common.note}>등록한 수입 내역을 찾을 수 없어요.</p>
      : query.isError ? <p role="alert" className={common.note}>등록 내역을 불러오지 못했어요. <Button variant="line" onClick={() => void query.refetch()}>다시 조회</Button></p>
        : <p className={common.note}>저장된 내역을 불러오는 중이에요.</p>}
    {row && <Link className={common.link} to={`/my/budget/income?month=${month}#income-document-${row.id}`}>등록 내역 보기</Link>}
  </section>
}

function IncomeDocumentReview({ timeZone, onClose, onSaved, salaryOnly, autoRegister, onReviewed, beforeRegister }: {
  timeZone?: string; onClose: () => void; onSaved: (result: RegisteredIncome) => void
  salaryOnly?: boolean; autoRegister?: boolean; onReviewed?: (document: ReviewedSalaryDocument) => void
  beforeRegister?: () => Promise<void>
}) {
  const owner = useAuthStore((state) => state.user?.id)
  const client = useQueryClient()
  const { categories, salaryLabel, loading, failed, retry } = useLedgerCategorySettings('fixed-income')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<IncomePreview | null>(null)
  const [existing, setExisting] = useState<RegisteredIncome | null>(null)
  const [cat, setCat] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState('')
  const [lastDate, setLastDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const suggested = preview?.kind === 'SALARY' ? salaryLabel : preview ? INCOME_DOCUMENT_LABELS[preview.kind] : ''
  const proposed = cat ?? suggested
  const selected = salaryOnly ? '월급' : categories.some(({ name }) => name === proposed) ? proposed : ''
  const canRegister = !busy && (salaryOnly || (!loading && !failed && !!selected)) && Number(amount) > 0 && !!date && date <= lastDate

  const submit = async () => {
    if (pending.current || (preview ? !canRegister : !file || !timeZone)) return
    const session = useAuthStore.getState().sessionKey
    pending.current = true
    setBusy(true)
    setError('')
    try {
      if (preview) {
        const document = { draftId: preview.draftId, amount: Number(amount), receivedDate: date }
        if (onReviewed) {
          onReviewed(document)
          return
        }
        await beforeRegister?.()
        if (useAuthStore.getState().sessionKey !== session) return
        const result = await registerIncomeDocument(document.draftId, { cat: selected, amount: document.amount, receivedDate: document.receivedDate })
        if (useAuthStore.getState().sessionKey !== session) return
        void invalidateIncomeDocumentReceipt(client, owner, session, result.id)
        void (salaryOnly || selected === salaryLabel ? invalidateSalaryIncome(client, owner, session)
          : invalidateLedgerIncomeMonths(client, owner, session, 'fixed', result.month))
        if (mounted.current) onSaved(result)
      } else if (file && timeZone) {
        const result = await readIncomeDocument(file, timeZone)
        if (useAuthStore.getState().sessionKey !== session) return
        if ('registeredMonth' in result) {
          setFile(null)
          setExisting({ id: result.id, month: result.registeredMonth })
          return
        }
        if (salaryOnly && result.kind !== 'SALARY' && result.kind !== 'UNKNOWN') {
          setError('월급 한 건이 담긴 급여명세서나 지급 증빙을 선택해 주세요.')
          return
        }
        setLastDate(new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
        setCat(null)
        setAmount(result.amount?.toString() ?? '')
        setDate(result.receivedDate ?? '')
        setPreview(result)
      }
    } catch (cause) {
      if (useAuthStore.getState().sessionKey !== session) return
      if (preview && isAxiosError(cause) && [404, 410].includes(cause.response?.status ?? 0)) {
        setPreview(null)
        setError('선택한 파일로 수입 문서 읽기를 다시 눌러 주세요.')
      } else {
        setError(getErrorMessage(cause, preview ? '수입을 등록하지 못했어요.' : '수입 문서를 읽지 못했어요.'))
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <form className={common.form} aria-label="수입 문서 가져오기" onSubmit={(event) => { event.preventDefault(); event.stopPropagation(); void submit() }}>
    <DocumentPhotoInput photo={file} allowPdf disabled={busy || !!preview} onChange={(value) => {
      setFile(value)
      setExisting(null)
      setError('')
    }} />
    {preview ? <>
      <p role="status" className={common.note}>{salaryOnly ? '원본과 비교해 실제 월급 수령액과 수령일을 확인해 주세요.' : '원본과 비교해 분류, 실제 수령액과 수령일을 확인해 주세요.'}</p>
      {!salaryOnly && <label>수입 분류<select required value={selected} disabled={busy || loading || failed} onChange={(event) => setCat(event.target.value)}>
        <option value="">선택해 주세요</option>
        {categories.map(({ name }) => <option key={name} value={name}>{name}</option>)}
      </select></label>}
      {!salaryOnly && failed && <p role="alert">분류 목록을 불러오지 못했어요. <Button variant="line" onClick={() => void retry()}>다시 조회</Button></p>}
      <label>실제 수령액 (원)<input required type="number" min="1" max="999999999" value={amount} disabled={busy}
        onChange={(event) => setAmount(event.target.value)} /></label>
      <label>실제 수령일<input required type="date" max={lastDate} value={date} disabled={busy}
        onChange={(event) => setDate(event.target.value)} /></label>
      {(salaryOnly || selected === salaryLabel) && <p className={common.note}>해당 월의 기존 월급은 확인한 금액과 수령일로 갱신해요.{autoRegister === false ? ' 실제 수령 월에만 반영돼요.' : ' 월급 자동 등록을 사용하면 최신 문서가 월 수입 설정에도 반영돼요.'}</p>}
      <Button type="submit" disabled={!canRegister}>{busy ? '등록 중' : onReviewed ? '설문에 사용' : salaryOnly ? '월급 문서 등록' : '고정 수입에 등록'}</Button>
    </> : <>
      <p className={common.note}>급여명세서 등 수입 증빙을 한 건씩 읽어요. 읽기를 누르면 Google Gemini로 파일을 보내요. 주민번호와 계좌번호 등은 가린 뒤 올려 주세요.</p>
      {!timeZone && <p role="status" className={common.note}>수입 기록에 사용할 시간대를 확인하는 중이에요.</p>}
      <Button type="submit" disabled={!file || !timeZone || busy}>{busy ? '수입 문서를 읽는 중' : '수입 문서 읽기'}</Button>
    </>}
    {existing && (onReviewed
      ? <p role="status" className={common.note}>{existing.month} 고정 수입에 이미 등록한 문서예요. 다른 파일을 선택하거나 문서 없이 설문을 계속할 수 있어요.</p>
      : <IncomeDocumentReceipt record={existing} existing />)}
    {error && <p role="alert" className={common.formError}>{error}</p>}
    <Button variant="line" disabled={busy} onClick={onClose}>취소</Button>
  </form>
}
