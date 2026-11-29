import type { Bill } from './types'

/** 서버 고정 지출 목록의 납부 비율 (반올림 %, 항목이 없으면 0). 내 정보 "공과금 납부" 칸에서 써요 */
export function billPaidRate(bills: { paid: boolean }[]): number {
  return bills.length ? Math.round((bills.filter((b) => b.paid).length / bills.length) * 100) : 0
}

/** 기존 단일 월 기록도 읽되, 월별 기록에 저장된 체크 해제를 우선한다. */
export function billPaidInMonth(bill: Bill, month: string): boolean {
  return bill.paidMonths?.[month] ?? bill.paidMonth === month
}

export function updateBillPayment(bill: Bill, month: string, paid: boolean, currentMonth: string): Bill {
  const paidMonths = { ...(bill.paidMonth ? { [bill.paidMonth]: true } : {}), ...bill.paidMonths, [month]: paid }
  return { ...bill, paidMonths, paidMonth: paidMonths[currentMonth] ? currentMonth : null }
}
