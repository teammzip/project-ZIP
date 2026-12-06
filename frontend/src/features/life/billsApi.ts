import { apiClient } from '@/lib/apiClient'

export type ServerBill = {
  id: string; name: string; tag: string; month: string
  amount: number; defaultAmount: number; paid: boolean; paidAt: string | null
  homeManaged?: boolean; active: boolean; snapshot: boolean; dueDate: string | null; memo: string
  monthlyOnly?: boolean
  terminationDate?: string | null
  memoId?: string; memoTitle?: string
}
type MonthlyBillUpdate = { amount: number; dueDate: string; memo?: string; memoId?: string }
type MonthlyBillCreate = MonthlyBillUpdate & { name?: string; tag: string }
export async function registerMonthlyBill(month: string, timeZone: string, input: MonthlyBillCreate) {
  return (await apiClient.post<ServerBill>('/bills/monthly', input, { params: { month, timeZone } })).data
}
export async function updateMonthlyBill(id: string, month: string, timeZone: string, input: MonthlyBillUpdate) {
  return (await apiClient.patch<ServerBill>(`/bills/monthly/${id}`, input, { params: { month, timeZone } })).data
}
export type MonthlyBills = {
  month: string; currentMonth: string; timeZone: string
  periodFrom: string; periodThrough: string; queriedAt: string
  contractKind: 'monthly' | 'jeonse' | null; managementIncluded: boolean
  contractPeriod: { from: string | null; through: string | null; outside: boolean; currentOutside: boolean }
  autoRegistrationRequired?: boolean
  housingItems: (ServerBill & { source: 'rent' | 'interest' })[]
  items: (ServerBill & { homeManaged: boolean })[]
}
export async function getMonthlyBills(month: string, timeZone: string, signal?: AbortSignal) {
  const bills = await readMonthlyBills(month, timeZone, signal)
  // Older servers omit the flag and still need the automatic registration request.
  if (bills.autoRegistrationRequired === false) return bills
  await apiClient.post('/bills/monthly/auto-register', null, { params: { month, timeZone }, signal })
  return readMonthlyBills(month, timeZone, signal)
}
export async function readMonthlyBills(month: string, timeZone: string, signal?: AbortSignal) {
  const { data } = await apiClient.get<MonthlyBills>('/bills/monthly', { params: { month, timeZone }, signal })
  return data
}

export async function deleteMonthlyBill(id: string, month: string, timeZone: string) {
  await apiClient.delete(`/bills/monthly/${id}`, { params: { month, timeZone } })
}
export async function setMonthlyBillPaid(id: string, month: string, timeZone: string, paid: boolean) {
  await apiClient.put(`/bills/monthly/${encodeURIComponent(id)}/payment`, { paid }, { params: { month, timeZone } })
}
export async function terminateMonthlyBill(id: string, timeZone: string, effectiveDate: string) {
  await apiClient.post(`/bills/monthly/${encodeURIComponent(id)}/termination`, { effectiveDate }, { params: { timeZone } })
}
