import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { AmountInput, Button } from '@/components/ui'
import { LoanFields, loanToday, useLoanInterest, useLoanStore, validateLoanTerms, type LoanDraft, type LoanTerms } from '@/features/loan'
import { useAuthStore } from '@/features/auth'
import type { ContractKind, HousingSurvey } from '@/features/onboarding/store'
import { useHousingContract } from '@/features/onboarding/useHousingContract'
import { useHousingSurveyStore } from '@/features/onboarding/store'
import { fmt, monthKeyOf, todayStr, won } from '@/lib/date'
import { useToday } from '@/lib/useToday'
import common from '@/styles/common.module.css'
import { remainingThisMonth, spendBreakdown, sumAmount } from '../derive'
import { useLifeStore } from '../store'
import styles from './myinfo.module.css'
import { billPaidInMonth, billPaidRate } from '../payments'
import { validateLifeInfo } from '../validateLifeInfo'
import { isMockApi } from '@/features/auth/api'
import { getErrorMessage } from '@/lib/apiClient'
import { saveHomeInfo, useHomeInfo, type SurveyLoanDraft } from '../homeApi'
import { saveNotiOn, saveNotiType } from '../settingsApi'
import { NOTI_COMMON_RULES, NOTI_KINDS, withDefaults, type NotiKind, type NotiTypes } from '../notiTypes'
import { MyReviews } from '@/features/map/components/MyReviews'
import { AddressSearch } from '@/features/onboarding/AddressSearch'
import { incomeSummaryOptions, ledgerSpendOptions, monthlyBillsOptions } from '../ledgerQueries'
import { useBillingTimeZone } from '../useBillingTimeZone'
import { useLocalMonth } from '../useLocalMonth'

/* 내 정보 화면에 쓰는 생활 조각들: 수입·지출 카드, 이번 달 요약, 생활 정보 폼, 알림 스위치 */

/** 이번 달 수입·지출 카드. 홈과 같은 기준으로 합산하고 가계부로 연결.
 * 서버 모드는 홈 월별 수입 · 지출 구성과 같은 서버 조회를 써요 (2026-11-28 전에는 서버 모드에서도 브라우저 저장값만 읽어 0원으로 보였음) */
export function BudgetSummaryCard() {
  return isMockApi ? <LocalBudgetSummaryCard /> : <ServerBudgetSummaryCard />
}

function LocalBudgetSummaryCard() {
  const { kind, isJeonse } = useHousingContract()
  const { charges } = useLoanInterest()
  const { incomes, spends, bills, settings } = useLifeStore(useShallow((s) => ({ incomes: s.incomes, spends: s.spends, bills: s.bills, settings: s.settings })))
  const month = todayStr().slice(0, 7)
  const income = sumAmount(incomes.filter((r) => r.date.slice(0, 7) === month))
  const expense = spendBreakdown(0, spends, bills, settings, charges, kind).total
  return <BudgetSummaryView income={won(income)} expense={won(expense)} isJeonse={isJeonse} />
}

/** 서버 기록 합산: 수입은 월별 수입 합계, 지출은 그달 고정 지출(미납 · 예정 포함) + 기타 지출 — 홈 "이번 달 지출 구성"과 같은 기준 */
function ServerBudgetSummaryCard() {
  const user = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const { isJeonse } = useHousingContract()
  const { choice, resolving } = useBillingTimeZone()
  const preferred = choice?.source === 'device' ? undefined : choice?.timeZone
  const { timeZone, currentMonth } = useLocalMonth(preferred)
  const ready = !resolving && (!preferred || preferred === timeZone)
  const income = useQuery(incomeSummaryOptions(user, sessionKey, timeZone, currentMonth, ready))
  const bills = useQuery(monthlyBillsOptions(user, sessionKey, timeZone, currentMonth, ready))
  const spends = useQuery(ledgerSpendOptions(user, sessionKey, currentMonth, timeZone, ready))
  const failed = income.isError || bills.isError || spends.isError
  const loaded = !!income.data && !!bills.data && !!spends.data
  const fixed = loaded ? sumAmount([...(bills.data.housingItems ?? []), ...bills.data.items]) : 0
  const variable = loaded ? sumAmount(spends.data.filter((s) => s.date.slice(0, 7) === currentMonth)) : 0
  const show = (value: number) => (failed ? '조회 실패' : loaded ? won(value) : '…')
  return <BudgetSummaryView income={show(income.data?.[currentMonth] ?? 0)} expense={show(fixed + variable)} isJeonse={isJeonse} />
}

function BudgetSummaryView({ income, expense, isJeonse }: { income: string; expense: string; isJeonse: boolean }) {
  return (
    <Link to="/my/budget" className={styles.budget}>
      <strong>이번 달 수입·지출</strong>
      <dl className={styles.budgetTotals}>
        <div><dt>총수입</dt><dd>{income}</dd></div>
        <div><dt>총지출</dt><dd>{expense}</dd></div>
      </dl>
      <small>{isJeonse ? '공과금·대출 이자·기타 지출 포함' : '월세·공과금·기타 지출 포함'}</small>
      <span className={styles.budgetLink}>가계부 보기 →</span>
    </Link>
  )
}

/** 이번 달 요약 카드 4개. 커뮤니티 글 수는 다른 기능이라 쓰는 쪽이 넘겨 줌 */
export function LifeStats({ postCount }: { postCount: { count: number | undefined; isError: boolean } }) {
  // 일정은 서버 모드에서도 calendarSync 가 서버 일정을 이 저장소에 채워서 그대로 셈
  const events = useLifeStore((s) => s.events)
  const now = useToday()
  const month = monthKeyOf(now), today = fmt(now)
  const postCountLabel = postCount.isError ? '조회 실패' : postCount.count === undefined ? '—' : `${postCount.count}개`
  const items = [
    // 이번 달 중 오늘 이후(오늘 포함)이고 끝내지 않은 일정만 (완료 · 기념일 · 이미 지난 날짜 제외, 2026-12-03). 누르면 일정 화면의 '남은 일정' 목록
    { to: '/my/calendar?mode=pending', label: '이번 달 남은 일정', value: `${remainingThisMonth(events, today).length}개` },
    { to: '/my/budget/expense', label: '고정 지출 납부', value: isMockApi ? <LocalBillPaidRate month={month} /> : <ServerBillPaidRate /> },
    { to: '/my/settings/posts', label: '내가 쓴 글', value: postCountLabel },
  ]
  return (
    <section className={styles.stats} aria-label="이번 달 요약">
      {items.map((it) => (
        <Link key={it.label} to={it.to} className={styles.stat}>
          <small>{it.label}</small>
          <b>{it.value}</b>
        </Link>
      ))}
      <MyReviews className={styles.stat} />
    </section>
  )
}

/** 이번 달 고정 지출 중 납부한 비율 (가짜 모드: 브라우저 저장값) */
function LocalBillPaidRate({ month }: { month: string }) {
  const bills = useLifeStore((s) => s.bills)
  return <>{bills.length ? Math.round((bills.filter((b) => billPaidInMonth(b, month)).length / bills.length) * 100) : 0}%</>
}

/** 서버 모드: 고정 지출 화면 · 홈과 같은 서버 조회(/api/bills/monthly)로 이번 달 납부 비율 (2026-11-28 전에는 서버 모드에서도 브라우저 저장값을 읽어 0%였음) */
function ServerBillPaidRate() {
  const user = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const { choice, resolving } = useBillingTimeZone()
  const preferred = choice?.source === 'device' ? undefined : choice?.timeZone
  const { timeZone, currentMonth } = useLocalMonth(preferred)
  const query = useQuery(monthlyBillsOptions(user, sessionKey, timeZone, currentMonth, !resolving && (!preferred || preferred === timeZone)))
  if (query.isError) return <>조회 실패</>
  if (!query.data) return <>…</>
  return <>{billPaidRate([...(query.data.housingItems ?? []), ...query.data.items])}%</>
}

/** 생활 정보: 선택한 계약 유형의 항목만 편집하고 설문·가계부 설정에 함께 반영한다. */
type LifeInfoProps = { onSaved?: () => void; showHomeAddress?: boolean }
export function LifeInfoForm(props: LifeInfoProps) {
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const id = useAuthStore((s) => s.user?.id)
  return isMockApi ? <LifeInfoFields {...props} /> : <ServerLifeInfoForm key={`${id}:${sessionKey}`} {...props} />
}
function ServerLifeInfoForm(props: LifeInfoProps) {
  const home = useHomeInfo({ refreshOnOpenAndFocus: true })
  const [opened, setOpened] = useState(false)
  const canSave = !!home.data && !home.isError
  // 처음에는 조회 성공을 기다리고, 편집을 시작했다면 재조회 중에도 입력을 유지한다.
  if (!opened && canSave && !home.isFetching) setOpened(true)
  return <>
    {home.isError ? <div role="alert">
      <p className={common.formError}>{getErrorMessage(home.error, '내 집 정보를 불러오지 못했어요.')}</p>
      <Button disabled={home.isFetching} onClick={() => void home.refetch()}>다시 불러오기</Button>
    </div> : (!opened || !home.data) && <p role="status">내 집 정보를 불러오는 중이에요.</p>}
    {opened && <LifeInfoFields {...props} loanDraft={home.data?.loanDraft ?? undefined} canSave={canSave} />}
  </>
}
export function LifeInfoFields({ onSaved, showHomeAddress = true, loanDraft, canSave = true }: LifeInfoProps & { loanDraft?: SurveyLoanDraft; canSave?: boolean }) {
  const queryClient = useQueryClient()
  const { kind: savedKind, survey } = useHousingContract()
  const user = useAuthStore((s) => s.user)
  const saveSurvey = useHousingSurveyStore((s) => s.save)
  const settings = useLifeStore((s) => s.settings)
  const saveSettings = useLifeStore((s) => s.saveSettings)
  const { plan } = useLoanInterest()
  const saveLoan = useLoanStore((s) => s.savePlan)
  const stopLoan = useLoanStore((s) => s.stopPlan)
  const [kind, setKind] = useState<ContractKind>(savedKind)
  const monthly = kind === 'monthly'
  const [mgmtIncluded, setMgmtIncluded] = useState(survey?.mgmtIncluded ?? false)
  const [hasLoan, setHasLoan] = useState(!!loanDraft || !!plan || !!survey?.hasLoan)
  const [error, setError] = useState('')
  const [loan, setLoan] = useState<LoanDraft>({
    principal: String(loanDraft ? loanDraft.principal ?? '' : plan?.principal ?? survey?.loanAmount ?? ''),
    annualRate: String(loanDraft ? loanDraft.annualRate ?? '' : plan?.annualRate ?? survey?.loanAnnualRate ?? ''),
    paymentDay: String(loanDraft ? loanDraft.paymentDay ?? '' : plan?.paymentDay ?? survey?.loanPaymentDay ?? 25),
    startDate: loanDraft ? loanDraft.startDate ?? '' : plan?.startDate ?? survey?.loanStartDate ?? loanToday(),
  })
  const [form, setForm] = useState({
    homeAddress: user ? settings.homeAddresses?.[user.id] ?? '' : '',
    rentDay: String(settings.rentDay),
    rent: String(Math.round(settings.rent * 10000)),
    deposit: String(survey?.deposit ?? 0),
    mgmtFee: String(survey?.mgmtFee ?? useLifeStore.getState().bills.find((b) => b.name === '관리비' && b.tag === '관리비')?.amount ?? 0),
    moveIn: settings.moveIn,
    contractEnd: settings.contractEnd,
    contractFee: String(survey?.contractFee ?? 0),
  })
  const change = (key: keyof typeof form, value: string) => setForm((previous) => ({ ...previous, [key]: value }))
  // 내 집 주소: 동네 검색으로 시·도 · 시·군·구 · 동을 채우고 상세주소는 이어서 입력 (배출표가 이 주소의 시·군·구를 씀)
  const [addressSearchOpen, setAddressSearchOpen] = useState(false)
  const homeAddressInput = useRef<HTMLInputElement>(null)
  const pickHomeAddress = (address: string) => {
    change('homeAddress', address + ' ')
    setAddressSearchOpen(false)
    homeAddressInput.current?.focus()
  }
  const [pending, setPending] = useState(false)
  const saving = useRef(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || saving.current || !canSave) return
    setError('')
    try {
      const months = validateLifeInfo(form, monthly, mgmtIncluded, showHomeAddress)
      const terms: LoanTerms | undefined = !monthly && hasLoan ? validateLoanTerms({
        principal: Number(loan.principal), annualRate: Number(loan.annualRate),
        paymentDay: Number(loan.paymentDay), startDate: loan.startDate,
      }) : undefined
      const mgmtFee = monthly && mgmtIncluded ? 0 : Number(form.mgmtFee)
      if (!isMockApi) {
        saving.current = true; setPending(true)
        await saveHomeInfo({ kind, deposit: monthly ? Number(form.deposit) : 0, rent: monthly ? Number(form.rent) : 0,
          rentDay: monthly ? Number(form.rentDay) : settings.rentDay, mgmtIncluded: monthly && mgmtIncluded, mgmtFee,
          contractFee: monthly ? 0 : Number(form.contractFee), ...months,
          ...(showHomeAddress ? { homeAddress: form.homeAddress.trim() } : {}), loan: terms ?? null })
        await queryClient.invalidateQueries({ queryKey: ['monthly-bills'] })
        void queryClient.invalidateQueries({ queryKey: ['ledger'] })
        // 월세 금액 · 계약이 바뀌면 월세 알림이, 주소가 바뀌면 배출표 · 월급 시간대가 달라질 수 있어서 같이 다시 받음
        void queryClient.invalidateQueries({ queryKey: ['notifications'] })
        void queryClient.invalidateQueries({ queryKey: ['trash-schedules'] })
        void queryClient.invalidateQueries({ queryKey: ['salary-settings'] })
        onSaved?.()
        return
      }
      const answers: HousingSurvey = {
        birth: '', income: 0, incomePeriod: 'monthly', answeredAt: new Date().toISOString(),
        ...survey,
        userId: user.id, address: survey?.address ?? useLifeStore.getState().settings.region, kind,
        deposit: monthly ? Number(form.deposit) : 0,
        rent: monthly ? Number(form.rent) : 0,
        mgmtIncluded: monthly && mgmtIncluded, mgmtFee,
        contractFee: monthly ? 0 : Number(form.contractFee),
        hasLoan: !!terms, loanAmount: terms?.principal ?? 0,
        loanAnnualRate: terms?.annualRate, loanPaymentDay: terms?.paymentDay, loanStartDate: terms?.startDate,
      }
      if (terms) saveLoan(terms)
      else stopLoan()
      saveSurvey(answers)
      const currentSettings = useLifeStore.getState().settings
      saveSettings({
        ...currentSettings,
        homeAddresses: showHomeAddress ? { ...currentSettings.homeAddresses, [user.id]: form.homeAddress.trim() } : currentSettings.homeAddresses,
        rentDay: monthly ? Number(form.rentDay) : currentSettings.rentDay,
        rent: answers.rent / 10000,
        ...months,
      })
      // 설문에서 만든 관리비 한 항목을 갱신해 중복 등록을 막는다.
      useLifeStore.setState((state) => {
        const bills = state.bills.filter((bill) => !(bill.name === '관리비' && bill.tag === '관리비'))
        const existing = state.bills.find((bill) => bill.name === '관리비' && bill.tag === '관리비')
        if (mgmtFee > 0) bills.push(existing ? { ...existing, amount: mgmtFee } : { id: Date.now(), name: '관리비', amount: mgmtFee, tag: '관리비', paidMonth: null })
        return { bills }
      })
      onSaved?.()
    } catch (cause) {
      setError(getErrorMessage(cause, '계약 정보를 확인해 주세요.'))
    } finally {
      saving.current = false; setPending(false)
    }
  }

  return (
    <form className={common.form} onSubmit={submit}>
      <fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'contents' }}>
      <label>계약 유형
        <select value={kind} onChange={(e) => { setKind(e.target.value as ContractKind); setError('') }}>
          <option value="monthly">월세</option>
          <option value="jeonse">전세</option>
        </select>
      </label>
      <p className={common.note}>입주한 달부터 계약이 끝나는 달까지, 가계부에서 선택한 달의 월세와 별도 관리비가 고정 지출에 반영돼요. 납부일이 지났어도 기록이 없으면 미납으로 등록하고, 기존 납부 여부는 유지해요. 전세 대출 이자는 대출 조건에 따라 반영돼요.</p>
      {showHomeAddress && <>
        <label>내 집 주소<input ref={homeAddressInput} value={form.homeAddress} onChange={(e) => change('homeAddress', e.target.value)} maxLength={200} autoComplete="street-address" placeholder="주소 검색으로 동네를 고른 뒤 상세주소를 이어서 입력해 주세요" /></label>
        <Button variant="line" onClick={() => setAddressSearchOpen((open) => !open)} aria-expanded={addressSearchOpen}>{addressSearchOpen ? '주소 검색 닫기' : '주소 검색'}</Button>
        {addressSearchOpen && <AddressSearch onSelect={pickHomeAddress} />}
        <p className={common.note}>일정 화면의 쓰레기 배출표는 이 주소의 시·군·구로 찾아요. 주소가 비어 있거나 지역을 찾지 못하면 회원 주소로 다시 찾아요.</p>
      </>}
      {monthly ? <>
        <label>보증금 (원)<AmountInput value={form.deposit} onValueChange={(value) => change('deposit', value)} max={9999990000} required /></label>
        <div className={common.two}>
          <label>월세 납부일 (매월)<input type="number" value={form.rentDay} onChange={(e) => change('rentDay', e.target.value)} min={1} max={31} required /></label>
          <label>월세 (원)<AmountInput value={form.rent} onValueChange={(value) => change('rent', value)} max={99990000} required /></label>
        </div>
        <label>월세에 관리비가 포함돼 있나요?
          <select value={mgmtIncluded ? 'included' : 'separate'} onChange={(e) => setMgmtIncluded(e.target.value === 'included')}>
            <option value="included">포함이에요</option><option value="separate">따로 내요</option>
          </select>
        </label>
      </> : <>
        <label>전세 계약금 (원)<AmountInput value={form.contractFee} onValueChange={(value) => change('contractFee', value)} max={9999990000} required /></label>
        <label>전세 대출을 받았나요?
          <select value={hasLoan ? 'yes' : 'no'} onChange={(e) => setHasLoan(e.target.value === 'yes')}>
            <option value="no">없어요</option><option value="yes">있어요</option>
          </select>
        </label>
        {hasLoan && <LoanFields value={loan} onChange={setLoan} lockStart={!!plan} />}
      </>}
      {(!monthly || !mgmtIncluded) && <label>관리비 (원, 매달)<AmountInput value={form.mgmtFee} onValueChange={(value) => change('mgmtFee', value)} max={9990000} required /></label>}
      <div className={common.two}>
        <label>입주한 달<input type="month" value={form.moveIn} onChange={(e) => change('moveIn', e.target.value)} /></label>
        <label>계약 끝나는 달<input type="month" value={form.contractEnd} onChange={(e) => change('contractEnd', e.target.value)} /></label>
      </div>
      {error && <p className={common.formError} role="alert">{error}</p>}
      <Button type="submit" block disabled={!canSave} loading={pending}>저장</Button>
      </fieldset>
    </form>
  )
}

/** 알림 받기를 펼친 목록: 종류마다 언제 오는지 · 누르면 어디로 가는지와 스위치.
 * 전체 알림이 꺼져 있으면 스위치를 잠그고, 전세 · 계약 없음이면 월세 줄에 "월세 계약일 때만"을 붙여요.
 * NotiSwitch 처럼 먼저 바꾸고 저장이 실패하면 되돌려요. */
export function NotiTypeSettings({ isMonthly, onChange, onError }: { isMonthly: boolean; onChange?: (label: string, on: boolean) => void; onError?: (message: string) => void }) {
  const notiOn = useLifeStore((s) => s.settings.notiOn)
  const types = withDefaults(useLifeStore((s) => s.settings.notiTypes))
  const [saving, setSaving] = useState<NotiKind | null>(null)
  const queryClient = useQueryClient()
  const setTypes = (next: NotiTypes) => useLifeStore.getState().saveSettings({ ...useLifeStore.getState().settings, notiTypes: next })

  const change = async (kind: NotiKind, label: string, on: boolean) => {
    const before = withDefaults(useLifeStore.getState().settings.notiTypes)
    setTypes({ ...before, [kind]: on })
    if (isMockApi) return onChange?.(label, on)
    const sessionKey = useAuthStore.getState().sessionKey
    setSaving(kind)
    try {
      const saved = await saveNotiType(kind, on)
      if (useAuthStore.getState().sessionKey !== sessionKey) return // 그사이 로그아웃 · 계정 전환
      if (saved) setTypes(withDefaults(saved))
      void queryClient.invalidateQueries({ queryKey: ['notifications'] }) // 일정 알림을 끄면 서버가 앞으로 올 안 읽은 일정 알림을 정리함
      onChange?.(label, on)
    } catch (err) {
      if (useAuthStore.getState().sessionKey !== sessionKey) return
      setTypes(before)
      onError?.(getErrorMessage(err))
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className={styles.notiTypes}>
      {!notiOn && <p className={common.note} role="status">알림 받기가 꺼져 있어서 아래 알림이 모두 오지 않아요. 위 스위치를 켜면 켜 둔 종류만 와요.</p>}
      <ul aria-label="알림 종류별 받기">
        {NOTI_KINDS.map((kind) => (
          <li key={kind.key}>
            <label className={styles.notiType}>
              <span aria-hidden="true">{kind.ico}</span>
              <span className={styles.notiTypeText}>
                <b>{kind.label}{kind.monthlyOnly && !isMonthly && <em> · 월세 계약일 때만</em>}</b>
                <small>{kind.when}</small>
                <small>누르면: {kind.opens}</small>
              </span>
              <input
                type="checkbox"
                className={styles.switch}
                checked={types[kind.key]}
                aria-label={`${kind.label} 알림 받기`}
                aria-busy={saving === kind.key}
                disabled={!notiOn || saving !== null}
                onChange={(e) => void change(kind.key, kind.label, e.target.checked)}
              />
            </label>
          </li>
        ))}
      </ul>
      <ul className={styles.notiRules} aria-label="모든 알림에 공통인 규칙">
        {NOTI_COMMON_RULES.map((rule) => <li key={rule}>{rule}</li>)}
      </ul>
    </div>
  )
}

/** 스위치를 먼저 바꾸고 서버 저장이 실패하면 원래 값으로 되돌려요. 저장하는 동안은 잠가요. */
export function NotiSwitch({ onChange, onError }: { onChange?: (on: boolean) => void; onError?: (message: string) => void }) {
  const notiOn = useLifeStore((s) => s.settings.notiOn)
  const [saving, setSaving] = useState(false)
  const queryClient = useQueryClient()
  const setNotiOn = (on: boolean) => useLifeStore.getState().saveSettings({ ...useLifeStore.getState().settings, notiOn: on })

  const change = async (next: boolean) => {
    const before = useLifeStore.getState().settings.notiOn
    setNotiOn(next)
    if (isMockApi) return onChange?.(next)
    const sessionKey = useAuthStore.getState().sessionKey
    setSaving(true)
    try {
      const saved = await saveNotiOn(next)
      if (useAuthStore.getState().sessionKey !== sessionKey) return // 그사이 로그아웃 · 계정 전환
      if (saved !== next) setNotiOn(saved)
      // 켜고 끈 즉시 알림 목록 · 숫자를 다시 받음 (서버가 끈 동안 쌓인 일정 알림을 정리 · 다시 만듦)
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
      onChange?.(saved)
    } catch (err) {
      if (useAuthStore.getState().sessionKey !== sessionKey) return
      setNotiOn(before)
      onError?.(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <input
      type="checkbox"
      className={styles.switch}
      checked={notiOn}
      aria-label="알림 받기"
      aria-busy={saving}
      disabled={saving}
      onChange={(e) => void change(e.target.checked)}
    />
  )
}
