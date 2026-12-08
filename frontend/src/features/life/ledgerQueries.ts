import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { getMonthlyBills, type MonthlyBills } from './billsApi'
import { getIncomeSummary, getLedger, type LedgerRow } from './ledgerApi'
import { getSalaryMonth } from './salaryApi'
import type { IncomeType } from './types'

function incomeListKey(owner: string | undefined, sessionKey: string | null, incomeType: IncomeType) {
  return ['ledger', owner, sessionKey, 'income', incomeType] as const
}

function incomeSummaryKey(owner: string | undefined, sessionKey: string | null) {
  return ['ledger', owner, sessionKey, 'income-summary'] as const
}

export function salarySettingsKey(owner: string | undefined, sessionKey: string | null) {
  return ['salary-settings', owner, sessionKey] as const
}

export function ledgerIncomeOptions(owner: string | undefined, sessionKey: string | null, incomeType: IncomeType, month: string, timeZone: string, ready: boolean) {
  return queryOptions<LedgerRow[]>({
    queryKey: [...incomeListKey(owner, sessionKey, incomeType), timeZone, month],
    queryFn: ({ signal }) => getLedger('income', month, timeZone, incomeType, signal),
    enabled: !!owner && !!sessionKey && ready,
    gcTime: 0, staleTime: 0, refetchInterval: 60_000, retry: false,
  })
}

export function salaryMonthOptions(owner: string | undefined, sessionKey: string | null, month: string, timeZone: string, currentMonth: string) {
  const isCurrentMonth = month === currentMonth
  return queryOptions({
    queryKey: [...incomeListKey(owner, sessionKey, 'fixed'), 'salary-state', timeZone, month],
    queryFn: ({ signal }) => getSalaryMonth(month, timeZone, signal),
    enabled: !!owner && !!sessionKey,
    retry: false, gcTime: 0, staleTime: 0,
    refetchInterval: isCurrentMonth ? 60_000 : 300_000,
    refetchOnWindowFocus: !isCurrentMonth,
  })
}

export function incomeDocumentReceiptKey(owner: string | undefined, sessionKey: string | null, id: string) {
  return ['ledger', owner, sessionKey, 'income-document', id] as const
}

export function invalidateIncomeDocumentReceipt(client: QueryClient, owner: string | undefined, sessionKey: string | null, id: string) {
  return client.invalidateQueries({ queryKey: incomeDocumentReceiptKey(owner, sessionKey, id), exact: true })
}

/** 월별 수입 합계 (서버). 홈 월별 수입 그래프와 내 정보 "이번 달 수입·지출" 카드가 같은 키로 캐시를 나눠 써요 */
export function incomeSummaryOptions(owner: string | undefined, sessionKey: string | null, timeZone: string, currentMonth: string, ready: boolean) {
  return queryOptions<Record<string, number>>({
    queryKey: [...incomeSummaryKey(owner, sessionKey), timeZone, currentMonth],
    queryFn: ({ signal }) => getIncomeSummary(timeZone, signal),
    enabled: !!owner && !!sessionKey && ready,
    gcTime: 0, staleTime: 0, refetchInterval: 60_000, retry: false,
  })
}

function monthNumber(month: string) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7))
}

export function invalidateLedgerIncomeMonths(client: QueryClient, owner: string | undefined, sessionKey: string | null, incomeType: IncomeType, ...dates: string[]) {
  const months = new Set(dates.map((date) => date.slice(0, 7)))
  return Promise.all([
    client.invalidateQueries({
      queryKey: incomeListKey(owner, sessionKey, incomeType),
      predicate: ({ queryKey }) => months.has(String(queryKey.at(-1))),
    }),
    client.invalidateQueries({
      queryKey: incomeSummaryKey(owner, sessionKey),
      predicate: ({ queryKey }) => {
        const end = monthNumber(String(queryKey.at(-1)))
        // The server sums the current month and the previous 11 months.
        return [...months].some((month) => {
          const number = monthNumber(month)
          return number >= end - 11 && number <= end
        })
      },
    }),
  ])
}

export function invalidateSalaryIncome(client: QueryClient, owner: string | undefined, sessionKey: string | null) {
  return Promise.all([
    client.invalidateQueries({ queryKey: salarySettingsKey(owner, sessionKey), exact: true }),
    client.invalidateQueries({ queryKey: incomeListKey(owner, sessionKey, 'fixed') }),
    client.invalidateQueries({ queryKey: incomeSummaryKey(owner, sessionKey) }),
  ])
}

function monthlyBillsMemberKey(owner: string | undefined, sessionKey: string | null) {
  return ['monthly-bills', owner, sessionKey] as const
}

/** 그달 고정 지출 (서버, 계약 월세 · 관리비 자동 등록 포함). 홈·가계부·내 정보가 같은 키로 써요 */
export function monthlyBillsOptions(owner: string | undefined, sessionKey: string | null, timeZone: string, month: string, ready: boolean) {
  return queryOptions<MonthlyBills>({
    queryKey: [...monthlyBillsMemberKey(owner, sessionKey), timeZone, month],
    queryFn: ({ signal }) => getMonthlyBills(month, timeZone, signal),
    enabled: !!owner && !!sessionKey && ready,
    gcTime: 0, staleTime: 0, refetchInterval: 60_000,
    refetchOnWindowFocus: 'always', retry: false,
  })
}

export function invalidateMonthlyBillsMonth(client: QueryClient, owner: string | undefined, sessionKey: string | null, month: string) {
  return client.invalidateQueries({
    queryKey: monthlyBillsMemberKey(owner, sessionKey),
    predicate: ({ queryKey }) => queryKey.at(-1) === month,
  })
}

export function reportBillOptionsKey(owner: string | undefined, sessionKey: string | null) {
  return ['report-bill-options', owner, sessionKey] as const
}

export function reportBillMemoKey(sessionKey: string | null, month: string, billId: string) {
  return ['report-bill-memo', sessionKey, month, billId] as const
}

export function invalidateMonthlyBillLists(client: QueryClient, owner: string | undefined, sessionKey: string | null, month: string) {
  return Promise.all([
    invalidateMonthlyBillsMonth(client, owner, sessionKey, month),
    client.invalidateQueries({
      queryKey: reportBillOptionsKey(owner, sessionKey),
      predicate: ({ queryKey }) => queryKey.at(-1) === month,
    }),
  ])
}

export function invalidateDeletedMonthlyBill(client: QueryClient, owner: string | undefined, sessionKey: string | null, month: string, billId: string) {
  return Promise.all([
    invalidateMonthlyBillLists(client, owner, sessionKey, month),
    client.invalidateQueries({ queryKey: reportBillMemoKey(sessionKey, month, billId) }),
  ])
}

function spendMonthKey(owner: string | undefined, sessionKey: string | null, month: string) {
  return ['ledger', owner, sessionKey, 'spend', month] as const
}

export function ledgerSpendOptions(owner: string | undefined, sessionKey: string | null, month: string, timeZone: string, ready: boolean) {
  return queryOptions<LedgerRow[]>({
    queryKey: [...spendMonthKey(owner, sessionKey, month), timeZone],
    queryFn: ({ signal }) => getLedger('spend', month, timeZone, 'fixed', signal),
    enabled: !!owner && !!sessionKey && ready,
    refetchInterval: 60_000,
    retry: false,
  })
}

export function invalidateLedgerSpendMonths(client: QueryClient, owner: string | undefined, sessionKey: string | null, ...dates: string[]) {
  const months = new Set(dates.map((date) => date.slice(0, 7)))
  return Promise.all([...months].map((month) => client.invalidateQueries({ queryKey: spendMonthKey(owner, sessionKey, month) })))
}
