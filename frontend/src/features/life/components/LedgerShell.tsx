import { useState, type ReactNode } from 'react'
import { NavLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useShallow } from 'zustand/react/shallow'
import { isMockApi } from '@/features/auth/api'
import { useAuthStore } from '@/features/auth'
import { loanMonthSummary, useLoanInterest } from '@/features/loan'
import { useHousingContract } from '@/features/onboarding/useHousingContract'
import { getErrorMessage } from '@/lib/apiClient'
import { cx } from '@/lib/cx'
import { won } from '@/lib/date'
import { ledgerIncomeOptions, ledgerSpendOptions, monthlyBillsOptions } from '../ledgerQueries'
import { readMemoDraft } from '../ledgerMemoNavigation'
import { LedgerMonthContext, useLedgerMonth, type LedgerMonthValue } from '../ledgerMonth'
import { billingClockReady, ledgerBriefing, ratioText, ledgerMonthSearch, monthTitle, resolveLedgerMonth, shiftMonth, summarizeLedgerMonth, type LedgerMonthSummary } from '../ledgerSummary'
import { hideLedgerToast, useLedgerToast } from '../ledgerToast'
import { useBillingTimeZone } from '../useBillingTimeZone'
import { useLocalMonth } from '../useLocalMonth'
import { useLifeStore } from '../store'
import { LedgerIcon } from './LedgerIcons'
import s from './ledger.module.css'

/** 가계부 화면 틀 (2026-12-05 리디자인): 제목 · 월 선택 → 월간 요약 카드 3개 → 생활비 요약 → (탭 · 분석 · 기록 · 목록은 children).
 * 고른 달은 주소의 ?month= 에 두고 LedgerMonthContext 로 아래 화면에 내려 줘요 */
export function LedgerShell({ children }: { children: ReactNode }) {
  return isMockApi ? <LocalMonthProvider>{children}</LocalMonthProvider> : <ServerMonthProvider>{children}</ServerMonthProvider>
}

function ServerMonthProvider({ children }: { children: ReactNode }) {
  const { choice, resolving } = useBillingTimeZone()
  const preferred = choice?.source === 'device' ? undefined : choice?.timeZone
  const { timeZone, currentMonth } = useLocalMonth(preferred)
  const ready = billingClockReady(choice, resolving, timeZone)
  return <MonthProvider clock={{ timeZone, currentMonth, ready, choice }}>{children}</MonthProvider>
}

function LocalMonthProvider({ children }: { children: ReactNode }) {
  const { timeZone, currentMonth } = useLocalMonth()
  return <MonthProvider clock={{ timeZone, currentMonth, ready: true }}>{children}</MonthProvider>
}

function MonthProvider({ clock, children }: { clock: Pick<LedgerMonthValue, 'timeZone' | 'currentMonth' | 'ready' | 'choice'>; children: ReactNode }) {
  const owner = useAuthStore((state) => state.user?.id)
  const [search, setSearch] = useSearchParams()
  // 메모를 쓰고 돌아오면 그 기록의 달을 다시 보여 줌 (예전에는 화면마다 따로 기억했음)
  const [draftMonth, setDraftMonth] = useState(() => {
    const draft = readMemoDraft(search.get('memoReturn'), owner)
    return draft && !draft.paused ? draft.month : undefined
  })
  const month = resolveLedgerMonth(search.get('month'), draftMonth, clock.currentMonth)
  const value: LedgerMonthValue = {
    ...clock,
    month,
    search: month === clock.currentMonth ? '' : `?month=${month}`,
    choose: (next) => {
      const params = ledgerMonthSearch(search, next, clock.currentMonth)
      if (!params) return
      setDraftMonth(undefined)
      setSearch(params, { replace: true })
    },
  }
  return <LedgerMonthContext.Provider value={value}>
    <div className={s.page}>
      <LedgerHeader />
      {isMockApi ? <LocalOverview /> : <ServerOverview />}
      {children}
      <LedgerToast />
    </div>
  </LedgerMonthContext.Provider>
}

function LedgerHeader() {
  const { month, currentMonth, choose } = useLedgerMonth()
  const previous = shiftMonth(month, -1), next = shiftMonth(month, 1)
  return <header className={s.head}>
    <div className={s.headText}>
      <h2 className={s.title}>나의 가계부</h2>
      <p className={s.subtitle}>나의 수입과 지출을 한눈에 관리해요.</p>
    </div>
    <div className={s.monthPicker} role="group" aria-label="달 고르기">
      <button type="button" className={s.monthStep} aria-label="이전 달" disabled={!previous} onClick={() => previous && choose(previous)}>
        <LedgerIcon name="left" size={18} />
      </button>
      <label className={s.monthField}>
        <span className={s.monthText} aria-hidden="true">{monthTitle(month)}</span>
        <LedgerIcon name="calendar" size={16} />
        {/* 년·월을 바로 고르는 기본 입력 (글자 위에 투명하게 겹침, 누르면 달력) */}
        <input type="month" className={s.monthInput} aria-label="조회 월" min="0001-01" max={currentMonth} value={month}
          onChange={(event) => { if (event.target.value) choose(event.target.value) }}
          onClick={(event) => { try { event.currentTarget.showPicker?.() } catch { /* 지원하지 않는 브라우저는 직접 입력 */ } }} />
      </label>
      <button type="button" className={s.monthStep} aria-label="다음 달" disabled={!next || month >= currentMonth} onClick={() => next && choose(next)}>
        <LedgerIcon name="right" size={18} />
      </button>
    </div>
  </header>
}

type Overview = { status: 'anonymous' | 'loading' | 'error' | 'ready'; summary?: LedgerMonthSummary; previousExpense?: number; error?: unknown; retry?: () => void }

const billRows = (data: { housingItems?: { tag: string; amount: number }[]; items?: { tag: string; amount: number }[] } | undefined) =>
  [...(data?.housingItems ?? []), ...(data?.items ?? [])].map((bill) => ({ cat: bill.tag, amount: bill.amount }))

/** 서버: 화면 목록과 같은 조회(같은 캐시 키)를 써서, 기록 · 삭제 후 무효화되면 요약도 바로 바뀜 */
function ServerOverview() {
  const owner = useAuthStore((state) => state.user?.id), sessionKey = useAuthStore((state) => state.sessionKey)
  const { month, currentMonth, timeZone, ready } = useLedgerMonth()
  const previous = shiftMonth(month, -1)
  const fixedIncome = useQuery(ledgerIncomeOptions(owner, sessionKey, 'fixed', month, timeZone, ready))
  const otherIncome = useQuery(ledgerIncomeOptions(owner, sessionKey, 'other', month, timeZone, ready))
  const spends = useQuery(ledgerSpendOptions(owner, sessionKey, month, timeZone, ready))
  const bills = useQuery({ ...monthlyBillsOptions(owner, sessionKey, timeZone, month, ready), refetchInterval: month === currentMonth ? 60_000 : false })
  // 전월 비교: 같은 조회를 지난달로 한 번 더 (실패하면 비교 문장만 뺌)
  const previousSpends = useQuery({ ...ledgerSpendOptions(owner, sessionKey, previous ?? month, timeZone, ready && !!previous), refetchInterval: false })
  const previousBills = useQuery({ ...monthlyBillsOptions(owner, sessionKey, timeZone, previous ?? month, ready && !!previous), refetchInterval: false })
  const current = [fixedIncome, otherIncome, spends, bills]
  let overview: Overview
  if (!owner || !sessionKey) overview = { status: 'anonymous' }
  else if (current.some((query) => query.isError)) overview = {
    status: 'error', error: current.find((query) => query.isError)?.error,
    retry: () => current.forEach((query) => { if (query.isError) void query.refetch() }),
  }
  else if (!ready || current.some((query) => query.isPending)) overview = { status: 'loading' }
  else overview = {
    status: 'ready',
    summary: summarizeLedgerMonth([...(fixedIncome.data ?? []), ...(otherIncome.data ?? [])], billRows(bills.data), spends.data ?? []),
    previousExpense: previous && previousSpends.data && previousBills.data
      ? [...billRows(previousBills.data), ...previousSpends.data].reduce((sum, row) => sum + row.amount, 0) : undefined,
  }
  return <OverviewView {...overview} />
}

/** 모의 모드: 저장소(useLifeStore)의 기록 · 고정 지출 화면과 같은 계산 (월세 + 고정 항목 + 전세 대출 이자, 미납 포함) */
function LocalOverview() {
  const { month } = useLedgerMonth()
  const { incomes, spends, bills: storedBills, settings } = useLifeStore(useShallow((state) => ({ incomes: state.incomes, spends: state.spends, bills: state.bills, settings: state.settings })))
  const { isJeonse, isMonthly, survey } = useHousingContract()
  const loan = useLoanInterest()
  const fixedOf = (key: string) => {
    const bills = isMonthly && survey?.mgmtIncluded ? storedBills.filter((bill) => bill.tag !== '관리비') : storedBills
    const rent = isMonthly ? (Number(settings.rent) || 0) * 10000 : 0
    const interest = loanMonthSummary(isJeonse ? loan.plan : undefined, isJeonse ? loan.charges : [], key)
    return [
      ...(rent > 0 ? [{ cat: '월세', amount: rent }] : []),
      ...bills.map((bill) => ({ cat: bill.tag, amount: bill.amount })),
      ...(interest.expectedAmount > 0 ? [{ cat: '대출 이자', amount: interest.expectedAmount }] : []),
    ]
  }
  const inMonth = (key: string) => (row: { date: string }) => row.date.slice(0, 7) === key
  const previous = shiftMonth(month, -1)
  const summary = summarizeLedgerMonth(incomes.filter(inMonth(month)), fixedOf(month), spends.filter(inMonth(month)))
  const previousExpense = previous ? [...fixedOf(previous), ...spends.filter(inMonth(previous))].reduce((sum, row) => sum + row.amount, 0) : undefined
  return <OverviewView status="ready" summary={summary} previousExpense={previousExpense} />
}

function OverviewView({ status, summary, previousExpense, error, retry }: Overview) {
  const { month, currentMonth } = useLedgerMonth()
  const when = month === currentMonth ? '이번 달' : `${Number(month.slice(5))}월`
  const ready = status === 'ready' && summary
  const value = (amount: number | undefined, sign = '') => ready && amount !== undefined ? `${sign}${won(amount)}` : '—'
  const net = summary?.net ?? 0
  const briefing = ready ? ledgerBriefing(summary, previousExpense) : undefined
  return <>
    {status === 'anonymous' && <p className={s.notice}>로그인 후 조회해 주세요.</p>}
    {status === 'loading' && <p className={s.notice} role="status">{when} 요약을 불러오는 중이에요.</p>}
    {status === 'error' && <div className={cx(s.notice, s.noticeError)} role="alert">
      <span>{getErrorMessage(error, '요약을 불러오지 못했어요.')}</span>
      {retry && <button type="button" className={s.textButton} onClick={retry}>다시 조회</button>}
    </div>}
    <section className={s.stats} aria-label={`${when} 월간 요약`}>
      <article className={cx(s.stat, s.statIncome)}>
        <p className={s.statLabel}><span className={s.statIcon}><LedgerIcon name="income" size={18} /></span>{when} 수입</p>
        <b className={s.statValue}>{value(summary?.income)}</b>
        <p className={s.statSub}>{ready ? `기록 ${summary.incomeCount}건` : ' '}</p>
      </article>
      <article className={cx(s.stat, s.statExpense)}>
        <p className={s.statLabel}><span className={s.statIcon}><LedgerIcon name="expense" size={18} /></span>{when} 지출</p>
        <b className={s.statValue}>{value(summary?.expense)}</b>
        <p className={s.statSub}>{ready ? `고정 ${summary.fixedCount}건 · 기타 ${summary.spendCount}건` : ' '}</p>
      </article>
      <article className={cx(s.stat, s.statNet)}>
        <p className={s.statLabel}><span className={s.statIcon}><LedgerIcon name="wallet" size={18} /></span>{when} 순수입</p>
        <b className={s.statValue}>{value(ready ? Math.abs(net) : undefined, ready ? (net < 0 ? '−' : net > 0 ? '+' : '') : '')}</b>
        <p className={s.statSub}>{!ready ? ' ' : summary.ratio === null ? '수입 기록이 없어 비율을 계산할 수 없어요' : `수입 대비 지출 ${ratioText(summary.expense, summary.income)}`}</p>
        {ready && summary.ratio !== null && <span className={s.statBar} aria-hidden="true"><i style={{ width: `${Math.min(100, summary.ratio)}%` }} /></span>}
      </article>
    </section>
    {briefing && <section className={s.brief} aria-labelledby="ledger-brief-title">
      <div className={s.briefHead}>
        <span className={s.briefIcon}><LedgerIcon name="sparkles" size={18} /></span>
        <h3 id="ledger-brief-title" className={s.briefTitle}>{when} 생활비 요약</h3>
      </div>
      <ul className={s.briefList}>{briefing.lines.map((line) => <li key={line}>{line}</li>)}</ul>
      {briefing.tip && <p className={s.briefTip}><b>도움말</b>{briefing.tip}</p>}
    </section>}
  </>
}

/** 수입 내역 | 지출 내역 밑줄 탭 (고른 달을 그대로 가지고 이동) */
export function LedgerTabs() {
  const { search } = useLedgerMonth()
  return <nav className={s.tabs} aria-label="가계부 수입·지출">
    <NavLink to={`/my/budget/income${search}`} className={({ isActive }) => cx(s.tab, isActive && s.tabOn)}>수입 내역</NavLink>
    <NavLink to={`/my/budget/expense${search}`} className={({ isActive }) => cx(s.tab, isActive && s.tabOn)}>지출 내역</NavLink>
  </nav>
}

/** 고정 · 기타 작은 필터 칩 (주소로 바뀜) */
export function LedgerChips({ label, items }: { label: string; items: { to: string; label: string; end?: boolean }[] }) {
  const { search } = useLedgerMonth()
  return <nav className={s.chips} aria-label={label}>
    {items.map((item) => <NavLink key={item.to} to={`${item.to}${search}`} end={item.end} className={({ isActive }) => cx(s.chip, isActive && s.chipOn)}>{item.label}</NavLink>)}
  </nav>
}

/** 저장 결과 알림: 화면 아래 한 줄 (읽기 프로그램에는 status 로 알림) */
function LedgerToast() {
  const toast = useLedgerToast()
  return <div className={s.toastSlot} role="status" aria-live="polite">
    {toast && <div key={toast.id} className={cx(s.toast, toast.tone === 'error' && s.toastError)}>
      <span>{toast.text}</span>
      <button type="button" className={s.toastClose} onClick={hideLedgerToast} aria-label="알림 닫기">×</button>
    </div>}
  </div>
}
