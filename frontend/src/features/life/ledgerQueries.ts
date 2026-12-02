import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { getMonthlyBills, type MonthlyBills } from './billsApi'
import { getIncomeSummary, getLedger, type LedgerRow } from './ledgerApi'

/** 월별 수입 합계 (서버). 홈 월별 수입 그래프와 내 정보 "이번 달 수입·지출" 카드가 같은 키로 캐시를 나눠 써요 */
export function incomeSummaryOptions(owner: string | undefined, sessionKey: string | null, timeZone: string, currentMonth: string, ready: boolean) {
  return queryOptions<Record<string, number>>({
    queryKey: ['ledger', owner, sessionKey, 'income-summary', timeZone, currentMonth],
    queryFn: ({ signal }) => getIncomeSummary(timeZone, signal),
    enabled: !!owner && !!sessionKey && ready,
    gcTime: 0, staleTime: 0, refetchInterval: 60_000, retry: false,
  })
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
