import type { RegisteredBill } from '@/features/documents/api'

export const billRowId = (id: string) => `bill-${id}`

export function fixedExpensePath(bill?: RegisteredBill) {
  const path = '/my/budget/expense'
  if (!bill) return path
  const search = new URLSearchParams({ month: bill.month })
  return `${path}?${search}#${encodeURIComponent(billRowId(bill.id))}`
}
