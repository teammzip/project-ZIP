import { apiClient } from '@/lib/apiClient'

type RecurringSalary = { amount: number; incomePeriod: 'monthly' | 'annual'; paymentDay: number; autoRegister?: true }
export type SalaryInput = RecurringSalary | { autoRegister: false }
export type SalarySettings = Omit<RecurringSalary, 'autoRegister'> & { autoRegister: boolean; monthlyAmount: number; startMonth: string; draft?: Pick<RecurringSalary, 'amount' | 'incomePeriod'> }
export async function getSalary(signal?: AbortSignal) {
  return (await apiClient.get<SalarySettings>('/me/salary', { signal })).data
}
export async function saveSalary(input: SalaryInput, timeZone: string) {
  return (await apiClient.put<SalarySettings>('/me/salary', input, { params: { timeZone } })).data
}

export type SalaryMonth = {
  month: string
  status: 'registered' | 'manual' | 'unconfigured' | 'stopped' | 'not-started' | 'not-due' | 'deleted' | 'missing'
  paymentDate: string | null
  amount: number
}
export async function getSalaryMonth(month: string, timeZone: string, signal?: AbortSignal) {
  return (await apiClient.get<SalaryMonth>(`/me/salary/months/${month}`, { params: { timeZone }, signal })).data
}
export async function restoreSalaryMonth(month: string, timeZone: string) {
  return (await apiClient.post<SalaryMonth>(`/me/salary/months/${month}/restore`, undefined, { params: { timeZone } })).data
}
