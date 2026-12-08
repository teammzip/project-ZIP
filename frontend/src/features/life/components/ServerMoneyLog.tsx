import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AmountInput, Button } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { getErrorMessage } from '@/lib/apiClient'
import { won } from '@/lib/date'
import { saveLedger, deleteLedger, type LedgerKind, type LedgerRow } from '../ledgerApi'
import { invalidateIncomeDocumentReceipt, invalidateLedgerIncomeMonths, invalidateLedgerSpendMonths, ledgerIncomeOptions, ledgerSpendOptions } from '../ledgerQueries'
import type { IncomeType } from '../types'
import { useLedgerMonth } from '../ledgerMonth'
import { useLedgerSheet } from '../useLedgerSheet'
import { dateInZone } from '../monthlyPeriod'
import { groupByDate } from '../ledgerSummary'
import { showLedgerToast } from '../ledgerToast'
import { useLedgerCategorySettings } from '../ledgerCategories'
import { BREAKDOWN_COLORS } from '../breakdown'
import { CategoryBreakdown } from './CategoryBreakdown'
import { LedgerCategoryDialog } from './LedgerCategoryDialog'
import { CategoryIcon, LedgerIcon } from './LedgerIcons'
import { LedgerDay, LedgerHistory, LedgerItem, LedgerPanelHead, LedgerSplit } from './LedgerLayout'
import common from '@/styles/common.module.css'
import styles from './life.module.css'
import ledger from './ledger.module.css'
import { returnedMemoDraft, openLedgerMemo, clearMemoDraft, discardMemoDraft, rememberLedgerValues } from '../ledgerMemoNavigation'
import { SalaryMonthNotice } from './SalaryMonthNotice'

const incomeSettingsPath = '/my/settings?section=income'
const incomeSourceLabels = { direct: '직접 입력', 'salary-settings': '수입 정보 자동 등록', document: '문서 등록', unknown: '이전 기록 · 경로 확인 불가' }
const salaryDeletionNotice = '이 달의 월급을 삭제하면 수입 정보를 다시 저장해도 자동 등록되지 않아요. 다시 등록하려면 수입 기록하기 또는 문서 등록을 이용해 주세요.'

export function ServerMoneyLog({ kind, incomeType = 'fixed', recordRequest }: { kind: LedgerKind; incomeType?: IncomeType; recordRequest?: string }) {
  const user = useAuthStore((s) => s.user?.id), sessionKey = useAuthStore((s) => s.sessionKey)
  return <AccountMoneyLog key={`${user}:${sessionKey}:${kind}:${incomeType}`} kind={kind} incomeType={incomeType} recordRequest={recordRequest} />
}

function AccountMoneyLog({ kind, incomeType, recordRequest }: { kind: LedgerKind; incomeType: IncomeType; recordRequest?: string }) {
  const user = useAuthStore((s) => s.user?.id), sessionKey = useAuthStore((s) => s.sessionKey)
  const { hash, search } = useLocation()
  // 고른 달 · 시간대는 가계부 머리(LedgerShell)가 정함
  const { month, currentMonth, timeZone, ready, choose } = useLedgerMonth()
  const [resume] = useState(() => returnedMemoDraft(user, kind, kind === 'income' ? incomeType : undefined))
  const title = kind === 'spend' ? '기타 지출' : incomeType === 'fixed' ? '고정 수입' : '기타 수입'
  const query = useQuery(kind === 'spend' ? ledgerSpendOptions(user, sessionKey, month, timeZone, ready)
    : ledgerIncomeOptions(user, sessionKey, incomeType, month, timeZone, ready))
  const rows = query.data ?? []
  const fixedIncome = kind === 'income' && incomeType === 'fixed'
  const documentOnly = fixedIncome && new URLSearchParams(search).get('source') === 'document'
  const history = documentOnly ? rows.filter((row) => row.documentImported) : rows
  const totals = new Map<string, number>()
  rows.forEach((row) => totals.set(row.cat, (totals.get(row.cat) ?? 0) + row.amount))
  const groups = [...totals].sort((a, b) => b[1] - a[1]).map(([name, amount], index) => ({ name, amount, color: BREAKDOWN_COLORS[index % BREAKDOWN_COLORS.length] }))
  const [editing, setEditing] = useState<LedgerRow | undefined>(() => resume?.row as LedgerRow | undefined)
  const [formVersion, setFormVersion] = useState(0)
  // 모바일 기록 창: 메모를 쓰고 돌아왔으면 열린 채로
  const [sheet, setSheet] = useLedgerSheet(!!resume, recordRequest)
  const sign = kind === 'income' ? '+' : '−'
  const typeLabel = kind === 'income' ? '수입' : '지출'
  const formTitle = kind === 'income' && !editing ? '수입 기록하기' : `${title} ${editing ? '수정' : '기록'}`
  const signedIn = !!user && !!sessionKey
  const state = !signedIn ? <p className={ledger.state}>로그인 후 조회해 주세요.</p>
    : !ready || query.isPending ? <p className={ledger.state} role="status">불러오는 중이에요.</p>
      : query.isError ? <p className={ledger.state} role="alert">{getErrorMessage(query.error, '조회하지 못했어요.')} <Button variant="line" onClick={() => void query.refetch()}>다시 조회</Button></p>
        : null
  const target = !state && fixedIncome && history.some((row) => row.documentImported && hash === `#income-document-${row.id}`) ? hash.slice(1) : null
  useEffect(() => {
    if (!target) return
    const row = document.getElementById(target)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center' })
  }, [target])
  return <LedgerSplit
    sheetOpen={sheet}
    onSheetOpenChange={setSheet}
    analysis={<>
      <LedgerPanelHead title="카테고리 분석" sub={`${Number(month.slice(5))}월 ${title}`}
        action={signedIn && kind === 'income' && incomeType === 'fixed' ? <Link to={incomeSettingsPath} className={common.link}>월·연 수입 설정</Link> : undefined} />
      {state ?? <>
        {fixedIncome && !rows.some((row) => row.salaryCategory || row.salaryManaged) && <SalaryMonthNotice month={month} currentMonth={currentMonth} timeZone={timeZone} onRetry={() => void query.refetch()} />}
        <CategoryBreakdown label={`${title} 카테고리 비중`} items={groups} count={rows.length} />
      </>}
    </>}
    formTitle={formTitle}
    form={<>
      {signedIn && ready && <LedgerForm key={`${user}:${sessionKey}:${kind}:${incomeType}:${timeZone}:${formVersion}`} kind={kind} incomeType={incomeType} timeZone={timeZone} month={month} row={editing}
          onDone={(date) => { if (date) choose(date.slice(0, 7)); setEditing(undefined); setFormVersion((value) => value + 1); setSheet(false) }} />}
      <p className={ledger.formNote}>{kind === 'spend' ? '정기적인 비용은 고정 지출에 기록해 주세요.' : '직접 입력한 수입은 수령일이 속한 달에 반영돼요.'}</p>
    </>}
  >
    {!state && <LedgerHistory count={history.length} title={documentOnly ? '문서 등록 내역' : undefined}
      action={fixedIncome && <Link className={common.link} to={`?month=${month}${documentOnly ? '' : '&source=document'}`}>
        {documentOnly ? '모든 고정 수입 보기' : '문서 등록만 보기'}
      </Link>}>
      {history.length ? <ul className={ledger.days} aria-label={documentOnly ? '선택 월 문서 등록 내역' : `선택 월 ${title}`}>{groupByDate(history, (row) => row.date).map((day) =>
        <LedgerDay key={day.date ?? 'none'} date={day.date} total={day.total} sign={sign}>{day.items.map((row) => {
          const salaryRow = row.salaryManaged || (row.salaryCategory ?? (kind === 'income' && incomeType === 'fixed' && row.cat === '월급'))
          const anchor = row.documentImported ? `income-document-${row.id}` : undefined
          return <LedgerItem key={row.id} id={anchor} current={target === anchor} category={row.cat} color={groups.find((group) => group.name === row.cat)?.color}
            title={row.memoTitle?.trim() || row.memo?.trim() || row.cat} type={typeLabel} date={row.date} amount={row.amount} sign={sign}
            details={<>
              {fixedIncome && <small>등록 경로: {incomeSourceLabels[row.documentImported ? 'document' : row.registrationSource ?? 'unknown']}</small>}
              {fixedIncome && row.registrationSource === 'salary-settings' && <small>{salaryDeletionNotice}</small>}
              {row.memoId && <a href={`/my/memo?id=${encodeURIComponent(row.memoId)}`} className={common.link}>메모 열기</a>}
              {/* 월세 줄처럼 아래 작은 링크로, 누르면 내 정보의 수입 정보 창을 수정 모드로 엶(다음 달부터 금액) */}
              {salaryRow && <Link to={`${incomeSettingsPath}&edit=income`} className={common.link}>수입 정보 설정</Link>}
            </>}>
            <details className={styles.fixedExpenseActions}><summary aria-label={`${row.cat} 기록 설정`} title="기록 설정"><LedgerIcon name="more" size={18} /></summary><div className={styles.fixedExpenseActionList}>
              <Button variant="line" onClick={() => { setEditing(row); setFormVersion((value) => value + 1); setSheet(true) }}>수정</Button>
              <DeleteRecord kind={kind} incomeType={incomeType} row={row} salaryRow={salaryRow} />
            </div></details>
          </LedgerItem>
        })}</LedgerDay>)}</ul>
        : <p className={ledger.state}>{documentOnly ? '이 달에는 문서로 등록한 수입이 없어요. 조회 월을 바꿔 확인할 수 있어요.' : `이 달에는 기록이 없어요. 첫 ${title}을 기록해 보세요.`}</p>}
    </LedgerHistory>}
  </LedgerSplit>
}

function LedgerForm({ kind, incomeType, timeZone, month, row, onDone }: { kind: LedgerKind; incomeType: IncomeType; timeZone: string; month: string; row?: LedgerRow; onDone: (date?: string) => void }) {
  const owner = useAuthStore((state) => state.user?.id)
  const sessionKey = useAuthStore((state) => state.sessionKey)
  const [resume] = useState(() => {
    const draft = returnedMemoDraft(owner, kind, kind === 'income' ? incomeType : undefined)
    return draft?.recordId === row?.id ? draft : undefined
  })
  const scope = kind === 'spend' ? 'spend' : incomeType === 'fixed' ? 'fixed-income' : 'other-income'
  const { categories: cats, loading: loadingCategories, failed: categoriesFailed, salaryLabel = '월급' } = useLedgerCategorySettings(scope)
  const [amount, setAmount] = useState(resume?.values.amount ?? String(row?.amount ?? '')), [cat, setCat] = useState(resume?.values.cat ?? row?.cat ?? cats[0]?.name ?? '')
  const [date, setDate] = useState(() => {
    const today = dateInZone(Date.now(), timeZone)
    return resume?.values.date ?? row?.date ?? (kind === 'income' && month < today.slice(0, 7) ? `${month}-01` : today)
  })
  const memo = row?.memo ?? ''
  const memoId = resume?.memoId ?? row?.memoId, memoTitle = resume?.memoTitle ?? row?.memoTitle
  const [adding, setAdding] = useState(false)
  useEffect(() => rememberLedgerValues(resume, { amount, date, cat }), [resume, amount, date, cat])
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const pending = useRef(false), client = useQueryClient()
  const selectedCat = cat === row?.cat || cats.some((item) => item.name === cat) ? cat : cats[0]?.name ?? ''
  const categoriesUnavailable = !row && (loadingCategories || categoriesFailed)
  const salaryCategory = kind === 'income' && incomeType === 'fixed' && selectedCat === salaryLabel
  const salaryEdit = !!row && salaryCategory && row.cat === selectedCat && (row.salaryManaged || row.salaryCategory || row.cat === '월급')
  const salaryBlocked = salaryCategory && !!row && !salaryEdit
  const title = kind === 'spend' ? '기타 지출' : incomeType === 'fixed' ? '고정 수입' : '기타 수입'
  return <form className={`${styles.quick} ${styles.quickPanel}`} aria-label="수입·기타 지출 기록" onSubmit={async (event) => {
    event.preventDefault(); if (pending.current || categoriesUnavailable || !selectedCat || salaryBlocked) return
    pending.current = true; setBusy(true); setError('')
    try {
      const body = { amount: Number(amount), date, cat: selectedCat, memo, ...(memoId ? { memoId } : {}) }
      if (kind === 'income') await saveLedger(kind, timeZone, { ...body, incomeType }, row?.id)
      else await saveLedger(kind, timeZone, body, row?.id)
      clearMemoDraft(resume)
      if (kind === 'spend') await invalidateLedgerSpendMonths(client, owner, sessionKey, date, row?.date ?? date)
      else await Promise.all([
        invalidateLedgerIncomeMonths(client, owner, sessionKey, incomeType, date, row?.date ?? date),
        row?.documentImported && invalidateIncomeDocumentReceipt(client, owner, sessionKey, row.id),
      ])
      showLedgerToast(`${selectedCat} ${won(Number(amount))} ${row ? '수정했어요' : '기록했어요'}`)
      onDone(date)
    } catch (cause) {
      const message = getErrorMessage(cause, '저장하지 못했어요.')
      setError(message); showLedgerToast(message, 'error')
    }
    finally { pending.current = false; setBusy(false) }
  }}>
    <label className={styles.quickAmount}><span className={styles.quickLabel}>금액</span><span className={styles.quickAmountRow}><AmountInput value={amount} onValueChange={setAmount} max={kind === 'income' ? 999999999 : 99999999} placeholder="0" aria-label="금액 (원)" disabled={busy} /><span>원</span></span></label>
    <div className={styles.quickCatHead}><span className={styles.quickLabel}>카테고리</span>
      {!salaryEdit && <button type="button" className={styles.quickGear} aria-label="카테고리 관리" title="카테고리 관리" disabled={busy} onClick={() => setAdding(true)}><LedgerIcon name="gear" size={18} /></button>}</div>
    <div className={styles.quickCats} role="radiogroup" aria-label="분류">{cats.map((category) => <button type="button" key={category.name} role="radio" aria-checked={selectedCat === category.name} className={`${styles.quickCat} ${selectedCat === category.name ? styles.on : ''}`} disabled={busy || salaryEdit} onClick={() => setCat(category.name)}><CategoryIcon name={category.name} size={16} />{category.name}</button>)}</div>
    <div className={styles.quickFields}><label className={styles.quickField}><span>날짜</span><input type="date" className={styles.quickDate} required value={date} disabled={busy || salaryEdit} onChange={(event) => setDate(event.target.value)} /></label>
      <button type="button" className={styles.quickField} disabled={busy} onClick={() => {
        if (!owner) return
        openLedgerMemo({ key: resume?.key, owner, kind, incomeType: kind === 'income' ? incomeType : undefined, recordId: row?.id, row, month: date.slice(0, 7), label: `${title} · ${date} · ${selectedCat}`, values: { amount, date, cat: selectedCat }, memoId, memoTitle })
      }}><span>메모 (선택)</span><b className={styles.quickAdd}>{memoId ? memoTitle?.trim() || '제목 없는 메모' : '메모 작성'}</b></button></div>
    {salaryCategory && <p className={common.note}>이 월급은 해당 월에만 반영돼요. 매달 받을 금액은 <Link to={incomeSettingsPath} className={common.link}>수입 정보</Link>에서 설정해 주세요.</p>}
    <Button type="submit" block disabled={busy || salaryBlocked || categoriesUnavailable || !selectedCat || !date || !(Number(amount) > 0)}>{busy ? '저장 중' : row ? '저장' : '기록하기'}</Button>
    {row && <Button variant="line" disabled={busy} onClick={async () => {
      try { if (resume) await discardMemoDraft(resume); onDone() }
      catch (cause) { setError(getErrorMessage(cause, '메모를 정리하지 못했어요. 다시 시도해 주세요.')) }
    }}>취소</Button>}
    {error && <p role="alert" className={common.formError}>{error}</p>}
    {adding && <LedgerCategoryDialog scope={scope} onClose={() => setAdding(false)} onAdded={setCat} onRenamed={(oldName, newName) => { if (selectedCat === oldName) setCat(newName) }} />}
  </form>
}

function DeleteRecord({ kind, incomeType, row, salaryRow }: { kind: LedgerKind; incomeType: IncomeType; row: LedgerRow; salaryRow: boolean }) {
  const owner = useAuthStore((state) => state.user?.id), sessionKey = useAuthStore((state) => state.sessionKey)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const pending = useRef(false), client = useQueryClient()
  return <div><Button variant="line" disabled={busy} onClick={async () => {
    if (pending.current || !window.confirm(salaryRow ? `이 달의 월급 기록을 삭제할까요?\n\n${salaryDeletionNotice}` : '이 기록을 삭제할까요?')) return
    pending.current = true; setBusy(true); setError('')
    try {
      await deleteLedger(kind, row.id)
      if (kind === 'spend') await invalidateLedgerSpendMonths(client, owner, sessionKey, row.date)
      else await Promise.all([
        invalidateLedgerIncomeMonths(client, owner, sessionKey, incomeType, row.date),
        row.documentImported && invalidateIncomeDocumentReceipt(client, owner, sessionKey, row.id),
      ])
      showLedgerToast(`${row.cat} 기록을 삭제했어요`)
    }
    catch (cause) {
      const message = getErrorMessage(cause, '삭제하지 못했어요.')
      setError(message); showLedgerToast(message, 'error')
    }
    finally { pending.current = false; setBusy(false) }
  }}>기록 삭제</Button>{error && <p role="alert">{error}</p>}</div>
}
