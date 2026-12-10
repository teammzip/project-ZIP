import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { Button, Modal } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { BillDocumentImport } from '@/features/documents/BillDocumentImport'
import { BillReportEditor } from '@/features/documents/ReportDocumentImport'
import type { RegisteredBill } from '@/features/documents/api'
import { LoanInterestCard } from '@/features/loan'
import { getErrorMessage } from '@/lib/apiClient'
import { won } from '@/lib/date'
import common from '@/styles/common.module.css'
import { monthlyBillsOptions } from '../ledgerQueries'
import { billRowId } from '../billNavigation'
import type { ServerBill } from '../billsApi'
import { useLedgerMonth } from '../ledgerMonth'
import { groupByDate } from '../ledgerSummary'
import { formatLocalTime } from '../monthlyPeriod'
import { BREAKDOWN_COLORS } from '../breakdown'
import { CategoryBreakdown } from './CategoryBreakdown'
import { LedgerIcon } from './LedgerIcons'
import { LedgerDay, LedgerHistory, LedgerItem, LedgerPanelHead, LedgerSplit } from './LedgerLayout'
import styles from './life.module.css'
import ledger from './ledger.module.css'
import { MonthlyBillEditor } from './MonthlyBillEditor'
import { MonthlyBillActions } from './MonthlyBillActions'
import { LifeInfoForm } from './MyInfo'
import { returnedMemoDraft } from '../ledgerMemoNavigation'

/** 내 정보 화면에서 내 집 정보 창을 바로 열어요 (SettingsPage 의 ?sheet=home) */
const HOME_INFO_PATH = '/my/settings?sheet=home'

/** 서버 고정 지출: 고른 달(가계부 머리 · 알림의 ?month=)의 카테고리 분석 · 기록 폼(고지서 가져오기 포함) · 납부 기한별 목록 */
export function MonthlyFixedExpense() {
  const userId = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const { month, currentMonth, timeZone, ready, choice, choose } = useLedgerMonth()
  const { hash, search } = useLocation()
  const [contractEditor, setContractEditor] = useState<'closed' | 'editing' | 'saved'>('closed')
  const [report, setReport] = useState<(RegisteredBill & { sessionKey: string }) | null>(null)
  if (report && (report.month !== month || report.sessionKey !== sessionKey)) setReport(null)
  const openReport = (bill: RegisteredBill, opener: HTMLButtonElement) => {
    if (!sessionKey || bill.month !== month) return
    opener.focus({ preventScroll: true })
    setReport({ ...bill, sessionKey })
  }
  // 모바일 기록 창: 메모를 쓰고 돌아왔으면 열린 채로
  const [sheet, setSheet] = useState(() => !!returnedMemoDraft(userId, 'bill'))
  const query = useQuery({
    ...monthlyBillsOptions(userId, sessionKey, timeZone, month, ready),
    refetchInterval: month === currentMonth ? 60_000 : false,
  })
  const data = userId && sessionKey && ready ? query.data : undefined
  const contractBlocked = !!(data?.contractPeriod?.outside || data?.contractPeriod?.currentOutside)
  const canRecord = !!data && !query.isError && !contractBlocked
  const items = [...(data?.housingItems ?? []), ...(data?.items ?? [])]
  const housingIds = new Set(data?.housingItems?.map((item) => item.id) ?? [])
  const reportBillName = report && items.find((bill) => bill.id === report.id)?.name
  const linkedBill = hash.startsWith('#bill-')
  const targetBill = linkedBill && !query.isError && new URLSearchParams(search).get('month') === month
    ? data?.items.find((bill) => bill.snapshot && hash === `#${encodeURIComponent(billRowId(bill.id))}`)
    : undefined
  const target = targetBill && billRowId(targetBill.id)
  useEffect(() => {
    if (!target) return
    const row = document.getElementById(target)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center' })
  }, [target])
  const total = items.reduce((sum, b) => sum + b.amount, 0)
  const paid = items.filter((b) => b.paid).reduce((sum, b) => sum + b.amount, 0)
  const palette = BREAKDOWN_COLORS
  const grouped = new Map<string, number>()
  for (const bill of items) grouped.set(bill.tag, (grouped.get(bill.tag) ?? 0) + bill.amount)
  const categories = [...grouped].sort((a, b) => b[1] - a[1]).map(([name, amount], i) => ({ name, amount, color: palette[i % palette.length] }))
  const state = !sessionKey || !userId ? <p className={ledger.state}>로그인 후 조회해 주세요.</p>
    : !ready ? <p className={ledger.state} role="status">등록 주소와 현재 위치의 시간대를 확인하고 있어요.</p>
      : query.isPending ? <p className={ledger.state} role="status">선택한 월을 불러오는 중이에요.</p> : null
  const failure = ready && query.isError
    ? <div role="alert" className={ledger.state}><p className={common.formError}>{getErrorMessage(query.error, '월별 내역을 불러오지 못했어요.')}</p><Button variant="line" onClick={() => void query.refetch()}>다시 조회</Button></div>
    : null
  return <>
    <LedgerSplit
      before={data?.contractKind === 'jeonse' ? <LoanInterestCard key={sessionKey} /> : undefined}
      sheetOpen={sheet}
      onSheetOpenChange={setSheet}
      analysis={<>
        <LedgerPanelHead title="카테고리 분석" sub={`${Number(month.slice(5))}월 고정 지출`} />
        {state}{failure}
        {data && <>
          {/* 도넛 아래 납부 상태 한 줄 */}
          <CategoryBreakdown label="고정 지출 카테고리 비중" items={categories} count={items.length} countLabel="항목"
            meta={total > 0 ? `납부 완료 ${won(paid)} · 미납·예정 ${won(total - paid)}` : undefined} />
          <div className={ledger.panelNotes}>
            <p className={common.note}>{data.contractKind === 'monthly' ? '월세 계약 · 월세와 공통 고정 지출' : data.contractKind === 'jeonse' ? '전세 계약 · 대출 이자와 공통 고정 지출' : '계약 미등록 · 공통 고정 지출'} · <a href={HOME_INFO_PATH}>내 집 정보 확인</a></p>
            {!data.contractPeriod?.outside && (data.contractPeriod?.from || data.contractPeriod?.through) && <p className={common.note}>
              등록된 계약 기간 {data.contractPeriod.from ?? '시작 미정'} ~ {data.contractPeriod.through ?? '종료 미정'}
            </p>}
            {data.contractPeriod?.outside && <p className={common.note} role="status">
              선택한 {month}은 등록된 계약 기간({data.contractPeriod.from ?? '시작 미정'} ~ {data.contractPeriod.through ?? '종료 미정'}) 밖이므로 계약 비용의 자동 등록 대상에서 제외돼요. 월세·대출 이자의 예정 금액도 생성하지 않으며, 이미 저장된 내역은 표시해요. 계약 기간은 <a href={HOME_INFO_PATH} className={common.link}>내 집 정보</a>에서 확인해 주세요.
            </p>}
            {data.contractPeriod?.currentOutside && <p className={common.formError} role="status">현재 날짜가 계약 기간 밖이므로 고정 지출을 직접 등록하거나 수정할 수 없어요. 내 집 정보의 계약 기간을 확인해 주세요.</p>}
          </div>
          <details className={styles.fixedExpenseDetails}><summary>조회 정보</summary>
            <p className={common.note}>입주월부터 계약 종료월까지 빠진 월세와 별도 관리비를 미납으로 채워요. 전세 대출 이자와 공통 고정 지출도 합산해요.</p>
            <p className={common.note}>{choice?.source === 'address' ? '등록 주소' : choice?.source === 'location' ? '현재 위치' : '기기 설정'} · {timeZone} 기준</p>
            <p className={common.note}>청구 기간: {formatLocalTime(data.periodFrom, data.timeZone)} ~ {formatLocalTime(data.periodThrough, data.timeZone)}</p>
            <p className={common.note}>조회 시각: {formatLocalTime(data.queriedAt, data.timeZone)}{query.isFetching ? ' · 갱신 중' : ''}</p>
            <div className={styles.monthlyToolbar}><Button variant="line" onClick={() => choose(currentMonth)} disabled={month === currentMonth}>이번 달</Button><Button variant="line" onClick={() => void query.refetch()} disabled={!ready || query.isFetching}>새로고침</Button></div>
          </details>
        </>}
        {contractEditor === 'saved' && <p className={common.note} role="status">계약 정보를 저장했어요.</p>}
      </>}
      formTitle="고정 지출 기록"
      form={<>
        <div className={common.stack}>
          {!!sessionKey && !!userId && <BillDocumentImport key={`${userId}:${sessionKey}`} month={month} currentMonth={currentMonth}
            timeZone={timeZone} canImport={canRecord} onRegistered={choose} onOpenReport={openReport} />}
          {canRecord && !!sessionKey && !!userId && <MonthlyBillEditor key={`${userId}:${sessionKey}:${timeZone}:${month}`}
            owner={userId} sessionKey={sessionKey} month={month} timeZone={timeZone} />}
          {!query.isError && contractBlocked && <p className={common.note}>현재 날짜와 조회 월이 모두 계약 기간 안이어야 직접 기록할 수 있어요.</p>}
        </div>
        <p className={ledger.formNote}>선택한 달의 고정 지출을 기록해요. 등록된 기록만 수정할 수 있어요.</p>
      </>}
    >
      {data && <LedgerHistory title="고정 지출 내역" count={items.length}>
        {linkedBill && !query.isError && !target && <p role="status" className={ledger.state}>연결된 고지서를 이 달에서 찾을 수 없어요.</p>}
        {items.length ? <ul className={ledger.days} aria-label="선택 월 고정 지출">
          {groupByDate(items, (bill) => bill.dueDate).map((day) => <LedgerDay key={day.date ?? 'none'} date={day.date} total={day.total} sign="−">
            {day.items.map((bill) => {
              const isMonthlyContractCost = bill.id.startsWith('rent:') || (data.contractKind === 'monthly' && bill.homeManaged)
              const rowId = billRowId(bill.id)
              return <LedgerItem key={bill.id} id={rowId} current={target === rowId} category={bill.tag} color={categories.find((category) => category.name === bill.tag)?.color}
                title={bill.name} type={bill.monthlyOnly ? '월별 고지서' : '고정 지출'} amount={bill.amount} sign="−"
                details={<>
                  <small>{bill.paid ? '납부 완료' : isMonthlyContractCost || bill.snapshot ? '미납' : '미납·예정'}{!bill.active ? ' · 해지' : ''} · 납부 기한: {bill.dueDate ?? '미등록'}</small>
                  {!isMonthlyContractCost && bill.paidAt && <small>납부: {formatLocalTime(bill.paidAt, data.timeZone)}</small>}
                  {bill.memoId && <a href={`/my/memo?id=${encodeURIComponent(bill.memoId)}`} className={common.link}>메모 열기{bill.memoTitle?.trim() ? ` · ${bill.memoTitle}` : ''}</a>}
                  {bill.snapshot && !housingIds.has(bill.id) && <button type="button" className={styles.billReportAction} aria-haspopup="dialog"
                    onClick={(event) => openReport({ id: bill.id, month }, event.currentTarget)}>{bill.memoId ? '수기 신고서 보기·수정' : '수기 신고서 등록'}</button>}
                  {/* 메뉴를 열지 않아도 보이게 줄 아래 작은 링크로 (월급 줄의 "수입 정보에서 수정"과 같은 모양) */}
                  {!(bill.homeManaged && bill.active) && (housingIds.has(bill.id) || bill.homeManaged) && <a href={HOME_INFO_PATH} className={common.link}>내 집 정보에서 수정</a>}
                </>}>
                <MonthlyBillMenu key={`${userId}:${sessionKey}:${timeZone}:${month}:${bill.id}`}
                  bill={bill} owner={userId} sessionKey={sessionKey} month={month} timeZone={timeZone}
                  housing={housingIds.has(bill.id)} contractBlocked={contractBlocked} onEditContract={() => setContractEditor('editing')} />
              </LedgerItem>
            })}
          </LedgerDay>)}
        </ul> : <p className={ledger.state}>이 달에는 고정 지출 기록이 없어요.{canRecord && ' 첫 고정 지출을 기록해 보세요.'}</p>}
      </LedgerHistory>}
    </LedgerSplit>
    <Modal open={!!report} onClose={() => setReport(null)} title="수기 신고서" className={styles.billReportDialog}>
      {report && <>
        <h3>수기 신고서</h3>
        <p className={common.note}>{report.month}{reportBillName && ` · ${reportBillName}`}</p>
        <BillReportEditor key={`${report.sessionKey}:${report.month}:${report.id}`} month={report.month} billId={report.id} />
      </>}
    </Modal>
    <Modal open={contractEditor === 'editing'} onClose={() => setContractEditor('closed')} title="계약 관리비 수정">
      <h3>계약 관리비 수정</h3>
      {contractEditor === 'editing' && <LifeInfoForm showHomeAddress={false} onSaved={() => setContractEditor('saved')} />}
    </Modal>
  </>
}

function MonthlyBillMenu({ bill, owner, sessionKey, month, timeZone, housing, contractBlocked, onEditContract }: {
  bill: ServerBill; owner: string | undefined; sessionKey: string | null; month: string; timeZone: string
  housing: boolean; contractBlocked: boolean; onEditContract: () => void
}) {
  const [open, setOpen] = useState(false)
  return <details className={styles.fixedExpenseActions} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary aria-label={`${bill.name} 고정 지출 설정`} title="고정 지출 설정">
      <LedgerIcon name="more" size={18} />
    </summary>
    <div className={styles.fixedExpenseActionList}>
      <MonthlyBillActions bill={bill} owner={owner} sessionKey={sessionKey} month={month} timeZone={timeZone} housing={housing} menuOpen={open} />
      {bill.homeManaged && bill.active ? (
        <Button variant="line" onClick={onEditContract}>계약 관리비 수정</Button>
      ) : !housing && !bill.homeManaged && <>
        {contractBlocked ? <span>계약 기간 밖 · 수정 불가</span> : bill.paid && <span>납부 완료 · 수정 불가</span>}
        {!bill.paid && (!contractBlocked || bill.monthlyOnly) &&
          <MonthlyBillEditor owner={owner} sessionKey={sessionKey} month={month} timeZone={timeZone}
            bill={bill} menuOpen={open} canEdit={!contractBlocked} />}
      </>}
    </div>
  </details>
}
