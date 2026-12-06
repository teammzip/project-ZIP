import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AmountInput, Button } from '@/components/ui'
import { getErrorMessage } from '@/lib/apiClient'
import { deleteMonthlyBill, registerMonthlyBill, updateMonthlyBill, type ServerBill } from '../billsApi'
import { useLedgerCategorySettings } from '../ledgerCategories'
import { invalidateDeletedMonthlyBill } from '../ledgerQueries'
import { dateInZone } from '../monthlyPeriod'
import { useBillFormToday } from '../useBillFormToday'
import { LedgerCategoryDialog } from './LedgerCategoryDialog'
import { CategoryIcon, LedgerIcon } from './LedgerIcons'
import { showLedgerToast } from '../ledgerToast'
import { cx } from '@/lib/cx'
import common from '@/styles/common.module.css'
import styles from './life.module.css'
import { returnedMemoDraft, openLedgerMemo, clearMemoDraft, discardMemoDraft, rememberLedgerValues } from '../ledgerMemoNavigation'

type Props = { owner: string | undefined; sessionKey: string | null; month: string; timeZone: string; bill?: ServerBill; menuOpen?: boolean; canEdit?: boolean }
export function MonthlyBillEditor({ owner, sessionKey, month, timeZone, bill, menuOpen = true, canEdit = true }: Props) {
  const client = useQueryClient()
  const [resume, setResume] = useState(() => {
    const draft = returnedMemoDraft(owner, 'bill')
    return draft?.recordId === bill?.id && draft?.month === month ? draft : undefined
  })
  const [editing, setEditing] = useState(!!resume || !bill)
  const { categories, loading: loadingCategories, failed: categoriesFailed } = useLedgerCategorySettings('bill')
  const [addingCategory, setAddingCategory] = useState(false)
  const [tag, setTag] = useState(resume?.values.tag ?? bill?.tag ?? '공과금')
  const selectedTag = categories.some((item) => item.name === tag) ? tag : categories[0]?.name ?? ''
  const categoryUnavailable = !bill && (loadingCategories || categoriesFailed || !selectedTag)
  const [amount, setAmount] = useState(resume?.values.amount ?? String(bill?.amount ?? ''))
  const [dueDate, setDueDate] = useState(resume?.values.dueDate ?? bill?.dueDate ?? '')
  const [memo, setMemo] = useState(resume?.values.memo ?? bill?.memo ?? '')
  const memoId = resume?.memoId ?? bill?.memoId, memoTitle = resume?.memoTitle ?? bill?.memoTitle
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const keepingDeadline = !!bill?.snapshot && dueDate === bill.dueDate
  const restrictDeadline = !bill?.monthlyOnly && !keepingDeadline
  const today = useBillFormToday(timeZone, menuOpen && canEdit && editing && restrictDeadline)
  useEffect(() => rememberLedgerValues(resume, { amount, dueDate, tag, memo }), [resume, amount, dueDate, tag, memo])
  const run = async (task: () => Promise<ServerBill>) => {
    if (pending.current) return
    pending.current = true
    setBusy(true); setError(''); setNotice('')
    try {
      const saved = await task()
      clearMemoDraft(resume)
      setResume(undefined)
      setEditing(!bill)
      if (!bill) { setAmount(''); setMemo(''); setDueDate('') }
      setNotice(`${saved.name} · ${saved.amount.toLocaleString('ko-KR')}원 · 납부 기한 ${saved.dueDate} 저장 완료`)
      showLedgerToast(`${saved.name} ${saved.amount.toLocaleString('ko-KR')}원 저장했어요`)
      await client.invalidateQueries({ queryKey: ['monthly-bills'] })
    } catch (e) {
      const message = getErrorMessage(e, '저장하지 못했어요. 다시 시도해 주세요.')
      setError(message); showLedgerToast(message, 'error')
    }
    finally { pending.current = false; setBusy(false) }
  }
  const save = () => {
    if (categoryUnavailable || !canEdit) return
    if (dueDate && restrictDeadline && dueDate < dateInZone(Date.now(), timeZone)) { setError('납부 기한은 오늘 이후로 입력해 주세요.'); return }
    if (!/^\d+$/.test(amount) || !Number.isSafeInteger(Number(amount)) || !dueDate || (!bill && !selectedTag)) {
      setError('분류·원 단위 정수 금액·납부 기한을 확인해 주세요.'); return
    }
    if (bill?.snapshot) void run(() => updateMonthlyBill(bill.id, month, timeZone, { amount: Number(amount), dueDate, memo, ...(memoId ? { memoId } : {}) }))
    else void run(() => registerMonthlyBill(month, timeZone, { ...(bill ? { name: bill.name } : {}), tag: bill?.tag ?? selectedTag, amount: Number(amount), dueDate, memo, ...(memoId ? { memoId } : {}) }))
  }
  const remove = async () => {
    if (pending.current || !bill?.snapshot || bill.paid) return
    const question = bill.monthlyOnly
      ? `${month} 고지서를 삭제할까요? 연결된 메모도 함께 삭제됩니다.`
      : `${month} 기록을 삭제할까요? 연결된 메모도 함께 삭제됩니다. 다른 달의 기록과 정기 지출은 유지됩니다.`
    if (!window.confirm(question)) return
    pending.current = true
    setBusy(true); setError(''); setNotice('')
    try {
      await deleteMonthlyBill(bill.id, month, timeZone)
      window.dispatchEvent(new Event('zip-memos-refresh'))
      await invalidateDeletedMonthlyBill(client, owner, sessionKey, month, bill.id)
    } catch (e) { setError(getErrorMessage(e, '삭제하지 못했어요. 다시 시도해 주세요.')) }
    finally { pending.current = false; setBusy(false) }
  }
  const begin = () => {
    setAmount(String(bill?.amount ?? '')); setDueDate(bill?.dueDate ?? '')
    setMemo(bill?.memo ?? '')
    setError(''); setNotice(''); setEditing(true)
  }
  return <div className={styles.monthlyEditor}>
    {canEdit && !editing && <Button variant="line" onClick={begin} disabled={busy}>{bill ? bill.snapshot ? '수정' : '등록' : '직접 등록'}</Button>}
    {(!canEdit || !editing) && bill?.snapshot && !bill.paid && <Button variant="line" disabled={busy} onClick={() => void remove()}>{busy ? '삭제 중' : bill.monthlyOnly ? '고지서 삭제' : '이번 달 기록 삭제'}</Button>}
    {canEdit && editing && <form className={cx(styles.quick, styles.quickPanel)} onSubmit={(e) => { e.preventDefault(); save() }} aria-label="고정 지출 기록하기">
      {!bill && <label className={styles.quickAmount}><span className={styles.quickLabel}>금액</span><span className={styles.quickAmountRow}><AmountInput value={amount} max={9007199254740991} onValueChange={setAmount} placeholder="0" aria-label="금액 (원)" disabled={busy} /><span>원</span></span></label>}
      {!bill && <>
        <div className={styles.quickCatHead}><span className={styles.quickLabel}>카테고리</span>
          <button type="button" className={styles.quickGear} aria-label="카테고리 관리" title="카테고리 관리" disabled={busy} onClick={() => setAddingCategory(true)}><LedgerIcon name="gear" size={18} /></button></div>
        <div className={styles.quickCats} role="radiogroup" aria-label="고정 지출 분류">{categories.map((category) => <button key={category.name} type="button" role="radio" aria-checked={selectedTag === category.name} className={cx(styles.quickCat, selectedTag === category.name && styles.on)} disabled={busy} onClick={() => setTag(category.name)}><CategoryIcon name={category.name} size={16} />{category.name}</button>)}</div>
      </>}
      {bill && <label className={styles.quickField}>금액(원)<input type="number" min="0" max="9007199254740991" step="1" required value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} /></label>}
      <div className={styles.quickFields}>
        <label className={styles.quickField}><span>납부 기한</span><input className={styles.quickDate} type="date" min={today} max="9999-12-31" required value={dueDate} disabled={busy} onChange={(e) => setDueDate(e.target.value)} /></label>
        <button type="button" className={styles.quickField} disabled={busy} aria-label="메모 작성" onClick={() => {
          if (!owner) return
          openLedgerMemo({ key: resume?.key, owner, kind: 'bill', recordId: bill?.id, month, label: `고정 지출 · ${month} · ${bill?.name ?? selectedTag}`, values: { amount, dueDate, tag: selectedTag, memo }, memoId, memoTitle })
        }}><span>메모 (선택)</span><b className={styles.quickAdd}>{memoId ? memoTitle?.trim() || '제목 없는 메모' : '메모 작성'}</b></button>
      </div>
      <Button type="submit" block disabled={busy || !amount || !dueDate || categoryUnavailable}>{busy ? '저장 중' : bill ? '저장' : '기록하기'}</Button>
      {bill && <Button type="button" variant="line" disabled={busy} onClick={async () => {
        try { if (resume) await discardMemoDraft(resume); setResume(undefined); setEditing(false); setError('') }
        catch (cause) { setError(getErrorMessage(cause, '메모를 정리하지 못했어요. 다시 시도해 주세요.')) }
      }}>취소</Button>}
    </form>}
    {addingCategory && <LedgerCategoryDialog scope="bill" onClose={() => setAddingCategory(false)} onAdded={setTag} onRenamed={(oldName, newName) => { if (selectedTag === oldName) setTag(newName) }} />}
    {error && <p role="alert" className={common.formError}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </div>
}
