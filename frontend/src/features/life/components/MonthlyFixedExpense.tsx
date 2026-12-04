import { useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Button, Card, Modal } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { BillDocumentImport } from '@/features/documents/BillDocumentImport'
import { LoanInterestCard } from '@/features/loan'
import { getErrorMessage } from '@/lib/apiClient'
import { won } from '@/lib/date'
import common from '@/styles/common.module.css'
import { monthlyBillsOptions } from '../ledgerQueries'
import type { ServerBill } from '../billsApi'
import { useLocalMonth } from '../useLocalMonth'
import { useBillingTimeZone } from '../useBillingTimeZone'
import { formatLocalTime, selectedMonth, validSelectableMonth } from '../monthlyPeriod'
import { BREAKDOWN_ACCENT, BREAKDOWN_COLORS } from '../breakdown'
import { CategoryBreakdown } from './CategoryBreakdown'
import styles from './life.module.css'
import { MonthlyBillEditor } from './MonthlyBillEditor'
import { MonthlyBillActions } from './MonthlyBillActions'
import { LifeInfoForm } from './MyInfo'
import { returnedMemoDraft } from '../ledgerMemoNavigation'

/** 내 정보 화면에서 내 집 정보 창을 바로 열어요 (SettingsPage 의 ?sheet=home) */
const HOME_INFO_PATH = '/my/settings?sheet=home'

export function MonthlyFixedExpense() {
  const userId = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const { choice, resolving } = useBillingTimeZone()
  const preferred = choice?.source === 'device' ? undefined : choice?.timeZone
  const { timeZone, currentMonth } = useLocalMonth(preferred)
  const ready = !resolving && (!preferred || preferred === timeZone)
  const [search, setSearch] = useSearchParams()
  const [selection, setSelection] = useState<string | null>(() => returnedMemoDraft(userId, 'bill')?.month ?? null)
  const [contractEditor, setContractEditor] = useState<'closed' | 'editing' | 'saved'>('closed')
  const month = selectedMonth(search.get('month') ?? selection, currentMonth)
  const query = useQuery({
    ...monthlyBillsOptions(userId, sessionKey, timeZone, month, ready),
    refetchInterval: month === currentMonth ? 60_000 : false,
  })
  const data = ready ? query.data : undefined
  const contractBlocked = !!(data?.contractPeriod?.outside || data?.contractPeriod?.currentOutside)
  const canRecord = !!data && !query.isError && !contractBlocked
  const items = [...(data?.housingItems ?? []), ...(data?.items ?? [])]
  const housingIds = new Set(data?.housingItems?.map((item) => item.id) ?? [])
  const total = items.reduce((sum, b) => sum + b.amount, 0)
  const paid = items.filter((b) => b.paid).reduce((sum, b) => sum + b.amount, 0)
  const palette = BREAKDOWN_COLORS
  const grouped = new Map<string, number>()
  for (const bill of items) grouped.set(bill.tag, (grouped.get(bill.tag) ?? 0) + bill.amount)
  const categories = [...grouped].sort((a, b) => b[1] - a[1]).map(([name, amount], i) => ({ name, amount, color: palette[i % palette.length] }))
  const choose = (value: string) => {
    if (!validSelectableMonth(value, currentMonth)) return
    setSelection(value === currentMonth ? null : value)
    if (search.has('month')) {
      const next = new URLSearchParams(search)
      next.delete('month')
      setSearch(next, { replace: true })
    }
  }
  return <div className={common.layout}>
    <div className={common.col}>
      {data?.contractKind === 'jeonse' && <LoanInterestCard key={sessionKey} />}
      <Card title={`${Number(month.slice(5))}월 고정 지출`} actions={<label className={styles.monthlyPicker}>
        <input className={common.select} type="month" min="0001-01" max={currentMonth} value={month} onChange={(e) => choose(e.target.value)} aria-label="조회 월" />
      </label>}>
        {!sessionKey || !userId ? <p>로그인 후 조회해 주세요.</p> : !ready ? <p role="status">등록 주소와 현재 위치의 시간대를 확인하고 있어요.</p> : query.isPending ? <p role="status">선택한 월을 불러오는 중이에요.</p> : null}
        {ready && query.isError && <div role="alert"><p className={common.formError}>{getErrorMessage(query.error, '월별 내역을 불러오지 못했어요.')}</p><Button variant="line" onClick={() => void query.refetch()}>다시 조회</Button></div>}
        {data && <>
          <p className={common.note}>{data.contractKind === 'monthly' ? '월세 계약 · 월세와 공통 고정 지출' : data.contractKind === 'jeonse' ? '전세 계약 · 대출 이자와 공통 고정 지출' : '계약 미등록 · 공통 고정 지출'} · <a href={HOME_INFO_PATH}>내 집 정보 확인</a></p>
          {!data.contractPeriod?.outside && (data.contractPeriod?.from || data.contractPeriod?.through) && <p className={common.note}>
            등록된 계약 기간 {data.contractPeriod.from ?? '시작 미정'} ~ {data.contractPeriod.through ?? '종료 미정'}
          </p>}
          {/* 세부내역: 총액 + 납부 상태 한 줄 + 분류별 비율 · 막대 (합계 칸 · 도넛 대신, 2026-12-02 시안) */}
          <CategoryBreakdown label="고정 지출 세부내역" items={categories} accent={BREAKDOWN_ACCENT.fixed} meta={total > 0 ? `납부 완료 ${won(paid)} · 미납·예정 ${won(total - paid)}` : undefined} />
          {data.contractPeriod?.outside && <p className={common.note} role="status">
            선택한 {month}은 등록된 계약 기간({data.contractPeriod.from ?? '시작 미정'} ~ {data.contractPeriod.through ?? '종료 미정'}) 밖이므로 계약 비용의 자동 등록 대상에서 제외돼요. 월세·대출 이자의 예정 금액도 생성하지 않으며, 이미 저장된 내역은 표시해요. 계약 기간은 <a href={HOME_INFO_PATH} className={common.link}>내 집 정보</a>에서 확인해 주세요.
          </p>}
          {data.contractPeriod?.currentOutside && <p className={common.formError} role="status">현재 날짜가 계약 기간 밖이므로 고정 지출을 직접 등록하거나 수정할 수 없어요. 내 집 정보의 계약 기간을 확인해 주세요.</p>}
          {items.length > 0 && <h3 className={styles.recordsHead}>항목</h3>}
          {items.length ? <ul className={styles.fixedExpenseList} aria-label="선택 월 고정 지출">
            {items.map((bill) => {
              const isMonthlyContractCost = bill.id.startsWith('rent:') || (data.contractKind === 'monthly' && bill.homeManaged)
              return <li key={bill.id} className={`${styles.moneyRow} ${styles.fixedExpenseRow}`}>
              <div className={styles.moneyDate}><b>{bill.dueDate ? Number(bill.dueDate.slice(8)) : '-'}</b><small>{bill.dueDate ? `${Number(bill.dueDate.slice(5, 7))}월` : '기한 없음'}</small></div>
              <div className={styles.moneyInfo}><b>{bill.name}</b>
                <span className={`${common.dotChip} ${common.dotChipSmall}`} style={{ '--c': categories.find((category) => category.name === bill.tag)?.color } as CSSProperties}>{bill.tag}</span>
                <small>{bill.paid ? '납부 완료' : isMonthlyContractCost || bill.snapshot ? '미납' : '미납·예정'}{!bill.active ? ' · 해지' : ''} · 납부 기한: {bill.dueDate ?? '미등록'}</small>
                {!isMonthlyContractCost && bill.paidAt && <small>납부: {formatLocalTime(bill.paidAt, data.timeZone)}</small>}
                {bill.memoId && <a href={`/my/memo?id=${encodeURIComponent(bill.memoId)}`} className={common.link}>메모 열기{bill.memoTitle?.trim() ? ` · ${bill.memoTitle}` : ''}</a>}
                {/* 2026-12-03: 메뉴를 열지 않아도 보이게 줄 아래 작은 링크로 (월급 줄의 "수입 정보에서 수정"과 같은 모양) */}
                {!(bill.homeManaged && bill.active) && (housingIds.has(bill.id) || bill.homeManaged) && <a href={HOME_INFO_PATH} className={common.link}>내 집 정보에서 수정</a>}
              </div>
              <div className={styles.moneyAmt}>{won(bill.amount)}</div>
              <MonthlyBillMenu key={`${userId}:${sessionKey}:${timeZone}:${month}:${bill.id}`}
                bill={bill} owner={userId} sessionKey={sessionKey} month={month} timeZone={timeZone}
                housing={housingIds.has(bill.id)} contractBlocked={contractBlocked} onEditContract={() => setContractEditor('editing')} />
            </li>
            })}
          </ul> : <p className={common.empty}>이 달에는 고정 지출 기록이 없어요. 첫 고정 지출을 기록해 보세요.</p>}
          <details className={styles.fixedExpenseDetails}><summary>조회 정보</summary>
            <p className={common.note}>입주월부터 계약 종료월까지 빠진 월세와 별도 관리비를 미납으로 채워요. 전세 대출 이자와 공통 고정 지출도 합산해요.</p>
            <p className={common.note}>{choice?.source === 'address' ? '등록 주소' : choice?.source === 'location' ? '현재 위치' : '기기 설정'} · {timeZone} 기준</p>
            <p className={common.note}>청구 기간: {formatLocalTime(data.periodFrom, data.timeZone)} ~ {formatLocalTime(data.periodThrough, data.timeZone)}</p>
            <p className={common.note}>조회 시각: {formatLocalTime(data.queriedAt, data.timeZone)}{query.isFetching ? ' · 갱신 중' : ''}</p>
            <div className={styles.monthlyToolbar}><Button variant="line" onClick={() => choose(currentMonth)} disabled={month === currentMonth}>이번 달</Button><Button variant="line" onClick={() => void query.refetch()} disabled={!ready || query.isFetching}>새로고침</Button></div>
          </details>
        </>}
        {contractEditor === 'saved' && <p className={common.note} role="status">계약 정보를 저장했어요.</p>}
      </Card>
    </div>
    <Modal open={contractEditor === 'editing'} onClose={() => setContractEditor('closed')} title="계약 관리비 수정">
      <h3>계약 관리비 수정</h3>
      {contractEditor === 'editing' && <LifeInfoForm showHomeAddress={false} onSaved={() => setContractEditor('saved')} />}
    </Modal>
    <Card title="고정 지출 기록하기">
      <div className={common.stack}>
        {!!sessionKey && !!userId && <BillDocumentImport key={`${userId}:${sessionKey}`} month={month} currentMonth={currentMonth}
          timeZone={timeZone} canImport={canRecord} onRegistered={choose} />}
        {canRecord && !!sessionKey && !!userId ? <MonthlyBillEditor key={`${userId}:${sessionKey}:${timeZone}:${month}`}
          owner={userId} sessionKey={sessionKey} month={month} timeZone={timeZone} />
          : <p className={common.note}>현재 날짜와 조회 월이 모두 계약 기간 안이어야 직접 기록할 수 있어요.</p>}
      </div>
      <p className={common.note}>선택한 달의 고정 지출을 기록해요. 등록된 기록만 수정할 수 있어요.</p>
    </Card>
  </div>
}

function MonthlyBillMenu({ bill, owner, sessionKey, month, timeZone, housing, contractBlocked, onEditContract }: {
  bill: ServerBill; owner: string | undefined; sessionKey: string | null; month: string; timeZone: string
  housing: boolean; contractBlocked: boolean; onEditContract: () => void
}) {
  const [open, setOpen] = useState(false)
  return <details className={styles.fixedExpenseActions} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary aria-label={`${bill.name} 고정 지출 설정`} title="고정 지출 설정">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 7h16M4 17h16" />
        <circle cx="9" cy="7" r="3" />
        <circle cx="15" cy="17" r="3" />
      </svg>
    </summary>
    <div className={styles.fixedExpenseActionList}>
      {bill.snapshot && !housing && <a href={`/ai?report=1&month=${month}&bill=${encodeURIComponent(bill.id)}`} className={common.link}>AI에서 수기 신고서 {bill.memoId ? '열기' : '등록'}</a>}
      <MonthlyBillActions bill={bill} owner={owner} sessionKey={sessionKey} month={month} timeZone={timeZone} housing={housing} menuOpen={open} />
      {bill.homeManaged && bill.active ? (
        <Button variant="line" onClick={onEditContract}>계약 관리비 수정</Button>
      ) : housing || bill.homeManaged ? null : contractBlocked ? <span>계약 기간 밖 · 수정 불가</span> : bill.paid ? <span>납부 완료 · 수정 불가</span> : (
        <MonthlyBillEditor owner={owner} sessionKey={sessionKey} month={month} timeZone={timeZone} bill={bill} menuOpen={open} />
      )}
    </div>
  </details>
}
