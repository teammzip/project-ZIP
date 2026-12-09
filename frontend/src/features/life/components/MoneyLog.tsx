import { useEffect, useState, type FormEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { AmountInput, Button } from '@/components/ui'
import { cx } from '@/lib/cx'
import { todayStr, won } from '@/lib/date'
import common from '@/styles/common.module.css'
import { FIXED_INCOME_CATS } from '../data/catalog'
import { useLedgerCategories } from '../ledgerCategories'
import { LedgerCategoryDialog } from './LedgerCategoryDialog'
import { useCategoryDrag } from '../useCategoryDrag'
import { useLifeStore } from '../store'
import type { IncomeType, MoneyRecord } from '../types'
import { BREAKDOWN_COLORS } from '../breakdown'
import { useLedgerMonth } from '../ledgerMonth'
import { useLedgerSheet } from '../useLedgerSheet'
import { groupByDate } from '../ledgerSummary'
import { showLedgerToast } from '../ledgerToast'
import { CategoryBreakdown } from './CategoryBreakdown'
import { CategoryIcon, LedgerIcon } from './LedgerIcons'
import { LedgerDay, LedgerHistory, LedgerItem, LedgerPanelHead, LedgerSplit } from './LedgerLayout'
import styles from './life.module.css'
import ledger from './ledger.module.css'
import { isMockApi } from '@/features/auth/api'
import { ServerMoneyLog } from './ServerMoneyLog'
import { useAuthStore } from '@/features/auth'
import { returnedMemoDraft, openLedgerMemo, clearMemoDraft, rememberLedgerValues } from '../ledgerMemoNavigation'
import { useMemoStore } from '@/features/memo'

type Kind = 'income' | 'spend'

const TEXT: Record<Kind, { title: string; catLabel: string; memoPh: string; note: string; max: number }> = {
  income: {
    title: '수입',
    catLabel: '수입 종류',
    memoPh: '예) 주말 카페 알바, 중고거래',
    note: '쓴 돈은 "지출 내역" 탭에 있어요.',
    max: 999999999,
  },
  spend: {
    title: '기타 지출',
    catLabel: '분류',
    memoPh: '예) 점심 김밥, 세제',
    note: '정기적으로 나가는 비용은 "고정 지출"에 따로 있어요.',
    max: 99999999,
  },
}

/** 수입 · 기타 지출 기록: 고른 달(가계부 머리)의 카테고리 분석 · 기록 폼 · 날짜별 거래 내역 (두 화면이 모양이 같아서 하나로 씀)
 * - PC: 왼쪽 분석 60% · 오른쪽 기록 폼 40%, 아래 거래 내역
 * - 모바일: 분석 → "＋ ○○ 기록" 버튼(아래에서 올라오는 창) → 거래 내역 */
type Props = { kind: Kind; incomeType?: IncomeType; recordRequest?: string }

export function MoneyLog({ kind, incomeType = 'fixed', recordRequest }: Props) {
  return isMockApi ? <LocalMoneyLog kind={kind} incomeType={incomeType} recordRequest={recordRequest} />
    : <ServerMoneyLog key={`${kind}:${incomeType}`} kind={kind} incomeType={incomeType} recordRequest={recordRequest} />
}
function LocalMoneyLog({ kind, incomeType = 'fixed', recordRequest }: Props) {
  const owner = useAuthStore((state) => state.user?.id)
  const [resume, setResume] = useState(() => returnedMemoDraft(owner, kind, kind === 'income' ? incomeType : undefined))
  const memos = useMemoStore((state) => state.memos)
  const { month: monthKey, choose } = useLedgerMonth()
  const incomeTitle = incomeType === 'fixed' ? '고정 수입' : '기타 수입'
  const t = kind === 'income' ? {
    ...TEXT.income,
    title: incomeTitle,
    memoPh: incomeType === 'fixed' ? '예) 월급, 예금 이자' : '예) 주말 카페 알바, 부모님 용돈',
    note: incomeType === 'fixed' ? '월급·이자 등 정기적으로 들어오는 수입을 받은 날짜에 기록해요.' : '부수입·용돈 등 일정하지 않은 수입을 기록해요.',
  } : TEXT.spend
  const formTitle = kind === 'income' ? '수입 기록하기' : `${t.title} 기록`
  const scope = kind === 'income' ? incomeType === 'fixed' ? 'fixed-income' : 'other-income' : 'spend'
  const cats = useLedgerCategories(scope)
  const categoryDrag = useCategoryDrag(scope)
  const [addingCategory, setAddingCategory] = useState(false)
  const { records, add, remove } = useLifeStore(
    useShallow((s) =>
      kind === 'income'
        ? { records: s.incomes, add: s.addIncome, remove: s.removeIncome }
        : { records: s.spends, add: s.addSpend, remove: s.removeSpend },
    ),
  )
  // 분류가 없던 기존 기록도 보존: 월급·이자 등은 고정, 나머지는 기타 수입.
  const visibleRecords = kind === 'income' ? records.filter((r: MoneyRecord) =>
    (r.incomeType ?? (FIXED_INCOME_CATS.some((c) => c.name === r.cat) ? 'fixed' : 'other')) === incomeType,
  ) : records
  const [form, setForm] = useState({ date: resume?.values.date ?? todayStr(), cat: resume?.values.cat ?? cats[0]?.name ?? '', amount: resume?.values.amount ?? '', memo: resume?.values.memo ?? '' })
  const selectedCat = cats.some((item) => item.name === form.cat) ? form.cat : cats[0]?.name ?? ''
  const [sheet, setSheet] = useLedgerSheet(!!resume, recordRequest)
  useEffect(() => rememberLedgerValues(resume, form), [resume, form])

  const rows = visibleRecords
    .filter((r) => r.date.slice(0, 7) === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
  const byCat: Record<string, number> = Object.create(null)
  for (const r of rows) byCat[r.cat] = (byCat[r.cat] ?? 0) + r.amount
  // 목록에 없는 분류는 회색 하나로 겹치지 않게 팔레트 색을 차례로 줌 — 도넛 · 기록 아이콘이 같은 색
  const unknownCats = Object.keys(byCat).filter((name) => !cats.some((cat) => cat.name === name))
  const catColorOf = (name: string) => cats.find((cat) => cat.name === name)?.color ?? BREAKDOWN_COLORS[Math.max(0, unknownCats.indexOf(name)) % BREAKDOWN_COLORS.length]
  const sign = kind === 'income' ? '+' : '−'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const amount = Math.round(Number(form.amount))
    if (!selectedCat || !form.date || !(amount > 0)) return
    if (kind === 'income' && incomeType === 'fixed' && selectedCat === '월급'
      && visibleRecords.some((record) => record.cat === '월급' && record.date.slice(0, 7) === form.date.slice(0, 7))) {
      showLedgerToast('이 달에 월급이 이미 있어요.', 'error')
      return
    }
    add({ date: form.date, cat: selectedCat, amount, memo: form.memo.trim(), ...(resume?.memoId ? { memoId: resume.memoId, memoTitle: resume.memoTitle } : {}), ...(kind === 'income' ? { incomeType } : {}) })
    clearMemoDraft(resume); setResume(undefined)
    choose(form.date.slice(0, 7)) // 기록한 날짜의 달로 이동해서 바로 보이게 (미래 달은 이동하지 않음)
    setForm((f) => ({ ...f, amount: '', memo: '' }))
    setSheet(false)
    showLedgerToast(`${selectedCat} ${won(amount)} 기록했어요`)
  }

  const recordForm = (
    <form className={cx(styles.quick, styles.quickPanel)} onSubmit={submit} aria-label={formTitle}>
      <label className={styles.quickAmount}>
        <span className={styles.quickLabel}>금액</span>
        <span className={styles.quickAmountRow}>
          <AmountInput value={form.amount} max={t.max} onValueChange={(amount) => setForm({ ...form, amount })} placeholder="0" aria-label="금액 (원)" />
          <span>원</span>
        </span>
      </label>
      <div className={styles.quickCatHead}>
        <span className={styles.quickLabel}>카테고리</span>
        <button type="button" className={styles.quickGear} aria-label="카테고리 관리" title="카테고리 관리" onClick={() => setAddingCategory(true)}><LedgerIcon name="gear" size={18} /></button>
      </div>
      <div className={styles.quickCats} role="radiogroup" aria-label={t.catLabel}>
        {cats.map((c) => (
          <button key={c.name} {...categoryDrag(c.name)} type="button" role="radio" aria-checked={selectedCat === c.name}
            className={cx(styles.quickCat, styles.draggableCategory, selectedCat === c.name && styles.on)}
            onClick={() => setForm({ ...form, cat: c.name })}>
            <CategoryIcon name={c.name} size={16} />{c.name}
          </button>
        ))}
      </div>
      {/* 날짜 · 메모: 입력칸 모양 두 칸 나란히 */}
      <div className={styles.quickFields}>
        <label className={styles.quickField}>
          <span>날짜</span>
          <input type="date" className={styles.quickDate} value={form.date} required onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} aria-label="날짜" />
        </label>
        <button type="button" className={styles.quickField} onClick={() => {
          if (!owner) return
          openLedgerMemo({ key: resume?.key, owner, kind, incomeType: kind === 'income' ? incomeType : undefined, month: form.date.slice(0, 7), label: `${t.title} · ${form.date} · ${selectedCat}`, values: { ...form, cat: selectedCat }, memoId: resume?.memoId, memoTitle: resume?.memoTitle })
        }}>
          <span>메모 (선택)</span>
          <b className={styles.quickAdd}>{resume?.memoId ? resume.memoTitle || '제목 없는 메모' : '메모 작성'}</b>
        </button>
      </div>
      <Button type="submit" block disabled={!selectedCat || !form.date || !(Number(form.amount) > 0)}>
        기록하기
      </Button>
    </form>
  )

  return <>
    {addingCategory && <LedgerCategoryDialog scope={scope} onClose={() => setAddingCategory(false)} onAdded={(cat) => setForm((value) => ({ ...value, cat }))} onRenamed={(oldName, newName) => { if (selectedCat === oldName) setForm((value) => ({ ...value, cat: newName })) }} />}
    <LedgerSplit
      sheetOpen={sheet}
      onSheetOpenChange={setSheet}
      analysis={<>
        <LedgerPanelHead title="카테고리 분석" sub={`${Number(monthKey.slice(5))}월 ${t.title}`} />
        <CategoryBreakdown label={`${t.title} 카테고리 비중`} items={Object.keys(byCat).map((name) => ({ name, amount: byCat[name], color: catColorOf(name) }))} count={rows.length} />
      </>}
      formTitle={formTitle}
      form={<>{recordForm}<p className={ledger.formNote}>{t.note}</p></>}
    >
      <LedgerHistory count={rows.length}>
        {rows.length ? <ul className={ledger.days} aria-label={`선택 월 ${t.title}`}>{groupByDate(rows, (r) => r.date).map((day) =>
          <LedgerDay key={day.date ?? 'none'} date={day.date} total={day.total} sign={sign}>{day.items.map((r) => {
            const memoTitle = r.memoId ? memos.find((memo) => String(memo.id) === r.memoId && memo.trashedAt == null)?.title || r.memoTitle : undefined
            const name = memoTitle || r.memo || r.cat
            return <LedgerItem key={r.id} category={r.cat} color={catColorOf(r.cat)} title={name} type={kind === 'income' ? '수입' : '지출'} date={r.date} amount={r.amount} sign={sign}
              details={r.memoId ? <a href={`/my/memo?id=${encodeURIComponent(r.memoId)}`} className={common.link}>메모 열기</a> : undefined}>
              <details className={styles.fixedExpenseActions}>
                <summary aria-label={`${r.cat} 기록 설정`} title="기록 설정"><LedgerIcon name="more" size={18} /></summary>
                <div className={styles.fixedExpenseActionList}><Button variant="line" onClick={() => { if (window.confirm('이 기록을 삭제할까요?')) { remove(r.id); showLedgerToast(`${r.cat} 기록을 삭제했어요`) } }} aria-label={`${name} 기록 삭제`}>삭제</Button></div>
              </details>
            </LedgerItem>
          })}</LedgerDay>)}</ul>
          : <p className={ledger.state}>이 달에는 {t.title} 기록이 없어요. 첫 기록을 남겨 보세요.</p>}
      </LedgerHistory>
    </LedgerSplit>
  </>
}
