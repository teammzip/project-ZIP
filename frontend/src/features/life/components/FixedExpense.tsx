import { useState, type FormEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { AmountInput, Button, Card, Modal } from '@/components/ui'
import { LoanInterestCard, loanMonthSummary, useLoanInterest } from '@/features/loan'
import { useHousingContract } from '@/features/onboarding/useHousingContract'
import { cx } from '@/lib/cx'
import { dayDiff, fmt, won } from '@/lib/date'
import common from '@/styles/common.module.css'
import { ddayText, nextRentDate, sumAmount } from '../derive'
import { useLifeStore } from '../store'
import { BILL_TAGS, type Bill } from '../types'
import { billPaidInMonth } from '../payments'
import { BREAKDOWN_COLORS } from '../breakdown'
import { useLedgerMonth } from '../ledgerMonth'
import { showLedgerToast } from '../ledgerToast'
import { CategoryBreakdown } from './CategoryBreakdown'
import { CategoryIcon, LedgerIcon } from './LedgerIcons'
import { LedgerPanelHead, LedgerSplit } from './LedgerLayout'
import styles from './life.module.css'
import ledger from './ledger.module.css'
import { LifeInfoForm } from './MyInfo'
import { useHousingSurveyStore } from '@/features/onboarding/store'
import { useLedgerCategories } from '../ledgerCategories'
import { LedgerCategoryDialog } from './LedgerCategoryDialog'
import { useCategoryDrag } from '../useCategoryDrag'
import { isMockApi } from '@/features/auth/api'
import { MonthlyFixedExpense } from './MonthlyFixedExpense'

/** 고정 지출 = 카테고리 분석 + 기록 폼 + 고른 달의 납부 체크리스트 (월세와 공과금을 한 목록에 합침) */
export function FixedExpense() {
  return isMockApi ? <LocalFixedExpense /> : <MonthlyFixedExpense />
}
function LocalFixedExpense() {
  const { isJeonse } = useHousingContract()
  // 고른 달은 가계부 머리(LedgerShell)의 월 선택이 정함
  const { month: monthKey } = useLedgerMonth()
  const [sheet, setSheet] = useState(false)
  return (
    <LedgerSplit
      before={isJeonse ? <LoanInterestCard /> : undefined}
      sheetOpen={sheet}
      onSheetOpenChange={setSheet}
      analysis={<FixedSummary month={monthKey} />}
      formTitle="고정 지출 기록"
      form={<BillAddForm onDone={() => setSheet(false)} />}
    >
      <PayChecklist monthKey={monthKey} />
    </LedgerSplit>
  )
}

function FixedSummary({ month }: { month: string }) {
  const billCategories = useLedgerCategories('bill')
  const { isJeonse, isMonthly, survey } = useHousingContract()
  const { bills: storedBills, settings } = useLifeStore(useShallow((s) => ({ bills: s.bills, settings: s.settings })))
  const bills = isMonthly && survey?.mgmtIncluded ? storedBills.filter((b) => b.tag !== '관리비') : storedBills
  const loan = useLoanInterest()
  const interest = loanMonthSummary(isJeonse ? loan.plan : undefined, isJeonse ? loan.charges : [], month)
  const rent = isMonthly ? (Number(settings.rent) || 0) * 10000 : 0
  const billSum = sumAmount(bills)
  const rentPaid = useLifeStore((s) => !!s.rentPaid[month])
  const total = rent + billSum + interest.expectedAmount
  const paid = (rentPaid ? rent : 0) + sumAmount(bills.filter((b) => billPaidInMonth(b, month))) + interest.recordedAmount
  const groups = [
    ...(isMonthly ? [{ name: survey?.mgmtIncluded ? '월세 · 관리비 포함' : '월세', amount: rent, color: '#6485df' }] : []),
    ...[...new Set([...billCategories.map(({ name }) => name), ...bills.map((bill) => bill.tag)])].map((name, index) => ({ name, amount: sumAmount(bills.filter((bill) => bill.tag === name)), color: BREAKDOWN_COLORS[index % BREAKDOWN_COLORS.length] })),
    { name: '대출 이자', amount: interest.expectedAmount, color: '#ff9f43' },
  ].filter((group) => group.amount > 0).sort((a, b) => b.amount - a.amount)
  const count = Number(isMonthly && rent > 0) + bills.length + interest.scheduledCount
  return <>
    <LedgerPanelHead title="카테고리 분석" sub={`${Number(month.slice(5))}월 고정 지출`} />
    {/* 도넛 아래 납부 상태 한 줄 */}
    <CategoryBreakdown label="고정 지출 카테고리 비중" items={groups} count={count} countLabel="항목" meta={total > 0 ? '납부 완료 ' + won(paid) + ' · 남은 금액 ' + won(Math.max(0, total - paid)) : undefined} />
    {total <= 0 && <p className={common.empty}>등록된 고정 지출이 없어요.</p>}
  </>
}

/** 고정 지출 항목 추가 (오른쪽 기록 칸 · 모바일 기록 창) */
function BillAddForm({ onDone }: { onDone: () => void }) {
  const categoryDrag = useCategoryDrag('bill')
  const billCategories = useLedgerCategories('bill')
  const { isMonthly, survey } = useHousingContract()
  const addBill = useLifeStore((s) => s.addBill)
  const [addingCategory, setAddingCategory] = useState(false)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [tag, setTag] = useState<string>(BILL_TAGS[0])
  const choices = billCategories.map((cat) => cat.name).filter((t) => !(t === '관리비' && isMonthly && survey?.mgmtIncluded))
  const selectedTag = choices.includes(tag) ? tag : choices[0] ?? ''
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !selectedTag) return
    const value = Math.max(0, Number(amount) || 0)
    addBill(name.trim(), value, selectedTag)
    showLedgerToast(`${name.trim()} ${won(value)} 추가했어요`)
    setName('')
    setAmount('')
    onDone()
  }
  return <form className={cx(styles.quick, styles.quickPanel)} onSubmit={submit} aria-label="고정 지출 추가">
    <label className={styles.quickAmount}>
      <span className={styles.quickLabel}>금액</span>
      <span className={styles.quickAmountRow}><AmountInput value={amount} onValueChange={setAmount} max={9999999} placeholder="0" aria-label="금액 (원)" /><span>원</span></span>
    </label>
    <div className={styles.quickCatHead}>
      <span className={styles.quickLabel}>카테고리</span>
      <button type="button" className={styles.quickGear} aria-label="카테고리 관리" title="카테고리 관리" onClick={() => setAddingCategory(true)}><LedgerIcon name="gear" size={18} /></button>
    </div>
    <div className={styles.quickCats} role="radiogroup" aria-label="태그">
      {choices.map((t) => (
        <button key={t} {...categoryDrag(t)} type="button" role="radio" aria-checked={selectedTag === t} className={cx(styles.quickCat, styles.draggableCategory, selectedTag === t && styles.on)} onClick={() => setTag(t)}>
          <CategoryIcon name={t} size={16} />{t}
        </button>
      ))}
    </div>
    <label className={styles.quickField}>
      <span>이름</span>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="예) 인터넷, 관리비" required />
    </label>
    <Button type="submit" block disabled={!selectedTag || !name.trim()}>추가하기</Button>
    <p className={ledger.formNote}>납부 체크는 월별로 저장돼요. 금액과 항목은 현재 설정 기준이에요.</p>
    {addingCategory && <LedgerCategoryDialog scope="bill" onClose={() => setAddingCategory(false)} onAdded={setTag} onRenamed={(oldName, newName) => { if (selectedTag === oldName) setTag(newName) }} />}
  </form>
}

/** 고른 달 납부 체크리스트: 월세 줄 + 공과금 줄을 같은 방식으로 체크.
 * 월세 줄의 '자세히'를 누르면 금액 · 납부일 · 납부 방법과 캘린더 추가가 펼쳐짐 */
function PayChecklist({ monthKey }: { monthKey: string }) {
  const categoryDrag = useCategoryDrag('bill')
  const billCategories = useLedgerCategories('bill')
  const [addingCategory, setAddingCategory] = useState(false)
  const { isMonthly, isJeonse, survey } = useHousingContract()
  const updateBill = useLifeStore((s) => s.updateBill)
  const saveSurvey = useHousingSurveyStore((s) => s.save)
  const [editingBill, setEditingBill] = useState<number | null>(null)
  const [editingHousing, setEditingHousing] = useState(false)
  const { settings, rentPaid, setRentPaid, bills: storedBills, toggleBill, removeBill } = useLifeStore(
    useShallow((s) => ({
      settings: s.settings,
      rentPaid: s.rentPaid,
      setRentPaid: s.setRentPaid,
      bills: s.bills,
      toggleBill: s.toggleBill,
      removeBill: s.removeBill,
    })),
  )
  const bills = isMonthly && survey?.mgmtIncluded ? storedBills.filter((b) => b.tag !== '관리비') : storedBills
  const month = Number(monthKey.slice(5))
  const loan = useLoanInterest()
  const interest = loanMonthSummary(isJeonse ? loan.plan : undefined, isJeonse ? loan.charges : [], monthKey)
  const next = nextRentDate(settings.rentDay)
  const nextStr = fmt(next)

  const [open, setOpen] = useState(false) // 월세 자세히
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [tag, setTag] = useState<string>(BILL_TAGS[0])
  const selectedTag = tag === bills.find((bill) => bill.id === editingBill)?.tag || billCategories.some((item) => item.name === tag) ? tag : billCategories[0]?.name ?? ''

  const rent = isMonthly ? (Number(settings.rent) || 0) * 10000 : 0
  const rentDone = isMonthly && !!rentPaid[monthKey]
  const total = rent + sumAmount(bills) + interest.expectedAmount
  const isPaid = (b: Bill) => billPaidInMonth(b, monthKey)
  const paid = (rentDone ? rent : 0) + sumAmount(bills.filter(isPaid)) + interest.recordedAmount
  const count = Number(isMonthly) + bills.length + interest.scheduledCount
  const doneCount = (rentDone ? 1 : 0) + bills.filter(isPaid).length + interest.recordedCount
  const pct = total ? Math.round((paid / total) * 100) : 0
  // 태그별 합계 (월세는 따로 보여 주므로 제외)
  const tagSums = [...new Set([...billCategories.map(({ name }) => name), ...bills.map((bill) => bill.tag)])].map((t) => ({ tag: t, sum: sumAmount(bills.filter((b) => b.tag === t)), n: bills.filter((b) => b.tag === t).length })).filter((x) => x.n)

  // 항목 추가는 오른쪽 기록 칸(BillAddForm)에서, 여기서는 수정만
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (editingBill === null || !name.trim() || !selectedTag || (isMonthly && survey?.mgmtIncluded && selectedTag === '관리비')) return
    const values = { name: name.trim(), amount: Math.max(0, Number(amount) || 0), tag: selectedTag }
    updateBill(editingBill, values)
    if (survey && values.name === '관리비' && values.tag === '관리비') saveSurvey({ ...survey, mgmtFee: values.amount })
    showLedgerToast(`${values.name} 항목을 수정했어요`)
    closeEditor()
  }
  const editBill = (bill: Bill) => {
    setEditingBill(bill.id)
    setName(bill.name)
    setAmount(String(bill.amount))
    setTag(bill.tag)
  }
  const closeEditor = () => { setEditingBill(null); setName(''); setAmount(''); setTag(BILL_TAGS[0]) }

  return (
    <section className={cx(ledger.panel, ledger.history)} aria-label="납부 체크리스트">
      <LedgerPanelHead title={`${month}월 납부 체크리스트`}
        action={isMonthly ? <span className={styles.nextTag}>다음 월세 {ddayText(dayDiff(nextStr))} · {next.getMonth() + 1}/{next.getDate()}</span> : undefined} />
      <div className={common.bar}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className={styles.checkNote}>
        <span>
          {count}개 중 {doneCount}개 완료
        </span>
        <span>남은 금액 {won(total - paid)}</span>
      </div>
      {tagSums.length > 0 && (
        <div className={styles.tagSums} aria-label="태그별 합계">
          {tagSums.map((x) => (
            <span key={x.tag}>
              <i className={styles.tagBadge}>{x.tag}</i> {won(x.sum)}
            </span>
          ))}
        </div>
      )}

      {isMonthly && <Card title={survey?.mgmtIncluded ? '월세 · 관리비 포함' : '월세'} className={styles.paymentCard} actions={<Button variant="line" onClick={() => setEditingHousing(true)}>수정</Button>}>
        <div className={cx(styles.bill, rentDone && styles.billPaid)}>
          <input type="checkbox" className={common.checkbox} checked={rentDone} onChange={(e) => setRentPaid(monthKey, e.target.checked)} aria-label={survey?.mgmtIncluded ? '월세 및 포함 관리비 납부' : '월세 납부'} />
          <div className={styles.billName}>
            <b>월세{survey?.mgmtIncluded ? ' (관리비 포함)' : ''}</b>
            <small>
              매달 {settings.rentDay}일 · {won(rent)} · {rentDone ? '납부 완료' : '미납'}
            </small>
          </div>
          <button type="button" className={styles.moreBtn} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? '접기 ▴' : '자세히 ▾'}
          </button>
        </div>
        {open && <RentDetails />}
      </Card>}

      {interest.scheduledCount > 0 && <div className={cx(styles.bill, interest.recordedCount === interest.scheduledCount && styles.billPaid)}>
        <span aria-hidden="true">💳</span>
        <div className={styles.billName}>
          <b>전세 대출 이자</b>
          <small>이번 달 예정 {won(interest.expectedAmount)} · 지출 기록 {won(interest.recordedAmount)}{interest.pendingAmount > 0 && ` · ${interest.dueDate} 기록 예정`}</small>
        </div>
        <span className={styles.tagBadge}>자동 기록</span>
      </div>}

      {[...new Set([...billCategories.map((category) => category.name), ...bills.map((bill) => bill.tag)])].map((category) => {
        const items = bills.filter((bill) => bill.tag === category)
        if (!items.length) return null
        return <Card key={category} title={category === '관리비' ? '관리비 · 별도 납부' : category} className={styles.paymentCard}
          actions={<span className={styles.tagBadge}>{items.length}건 · {won(sumAmount(items))}</span>}>
          {items.map((bill) => <BillPayment key={bill.id} bill={bill} month={monthKey} onToggle={toggleBill} onRemove={removeBill} onEdit={editBill} />)}
        </Card>
      })}
      {count === 0 && <p className={common.empty}>등록된 항목이 없어요.</p>}

      {addingCategory && <LedgerCategoryDialog scope="bill" onClose={() => setAddingCategory(false)} onAdded={setTag} onRenamed={(oldName, newName) => { if (selectedTag === oldName) setTag(newName) }} />}
      <Modal open={editingBill !== null && !addingCategory} onClose={closeEditor} title="고정 지출 수정">
        <form className={cx(common.form, styles.addForm)} onSubmit={submit}>
          <h3>고정 지출 수정</h3>
          <label>
            이름
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="예) 인터넷, 관리비" required autoFocus />
          </label>
          <label>
            금액 (원)
            <AmountInput value={amount} onValueChange={setAmount} max={9999999} required />
          </label>
          <div className={styles.tagPick} role="group" aria-label="태그">
            {billCategories.map((cat) => cat.name).filter((t) => !(t === '관리비' && isMonthly && survey?.mgmtIncluded)).map((t) => (
              <button key={t} {...categoryDrag(t)} type="button" className={cx(styles.tagOpt, styles.draggableCategory, selectedTag === t && styles.tagOptOn)} aria-pressed={selectedTag === t} onClick={() => setTag(t)}>
                {t}
              </button>
            ))}
          </div>
          <div className={common.actions}>
            <Button variant="line" onClick={() => setAddingCategory(true)}>카테고리 관리</Button>
            <Button type="submit" disabled={!selectedTag}>저장</Button>
            <Button variant="line" onClick={closeEditor}>
              취소
            </Button>
          </div>
        </form>
      </Modal>
      <Modal open={editingHousing} onClose={() => setEditingHousing(false)} title="내 집 정보 수정">
        {editingHousing && <LifeInfoForm showHomeAddress={false} onSaved={() => setEditingHousing(false)} />}
      </Modal>

      <p className={common.note}>납부 체크는 월별로 저장돼요. 다음 달은 미납으로 시작하며 이전 달 기록은 유지돼요. 금액과 항목은 현재 설정 기준이에요.</p>
    </section>
  )
}

/** 관리비·공과금·통신비 등은 동일한 월별 체크 동작을 사용한다. */
function BillPayment({ bill, month, onToggle, onRemove, onEdit }: {
  bill: Bill; month: string; onToggle: (id: number, paid: boolean, month?: string) => void; onRemove: (id: number) => void; onEdit: (bill: Bill) => void
}) {
  const paid = billPaidInMonth(bill, month)
  return <div className={cx(styles.bill, paid && styles.billPaid)}>
    <input type="checkbox" className={common.checkbox} checked={paid} onChange={(e) => onToggle(bill.id, e.target.checked, month)} aria-label={bill.name + ' 납부'} />
    <div className={styles.billName}>
      <b>{bill.name}</b>
      <small>{won(bill.amount)} · {paid ? '납부 완료' : '미납'}</small>
    </div>
    <Button variant="line" onClick={() => onEdit(bill)} aria-label={bill.name + ' 수정'}>수정</Button>
    <button type="button" className={common.del} onClick={() => onRemove(bill.id)} aria-label={bill.name + ' 삭제'} title="삭제">×</button>
  </div>
}

/** 월세 자세히: 금액·매월 납부일만 변경한다. */
function RentDetails() {
  const settings = useLifeStore((s) => s.settings)
  const { survey } = useHousingContract()
  const [amount, setAmount] = useState(String(Math.round(settings.rent * 10000)))
  const [day, setDay] = useState(String(settings.rentDay))
  const [saved, setSaved] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const rent = Number(amount)
    const rentDay = Number(day)
    if (!amount || !Number.isSafeInteger(rent) || rent < 0 || rent > 99990000 || !Number.isInteger(rentDay) || rentDay < 1 || rentDay > 31) return
    const state = useLifeStore.getState()
    state.saveSettings({ ...state.settings, rent: rent / 10000, rentDay })
    if (survey) useHousingSurveyStore.getState().save({ ...survey, rent })
    setSaved(true)
  }
  return <form className={cx(common.form, styles.checkMore)} onSubmit={submit} aria-label="월세 금액과 납부일 수정">
    <div className={common.two}>
      <label>월세 금액 (원)<AmountInput value={amount} onValueChange={(value) => { setAmount(value); setSaved(false) }} max={99990000} required /></label>
      <label>납부일 (매월)<input type="number" inputMode="numeric" min={1} max={31} step={1} value={day} onChange={(e) => { setDay(e.target.value); setSaved(false) }} required /></label>
    </div>
    <Button type="submit">저장</Button>
    {saved && <p className={common.saved} role="status">월세 금액과 납부일을 저장했어요.</p>}
  </form>
}
