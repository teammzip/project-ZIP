import { apiClient } from '@/lib/apiClient'

export const BILL_NAMES = {
  ELECTRICITY: '전기요금', GAS: '가스요금', WATER: '수도요금', MANAGEMENT: '관리비',
} as const
export type BillKind = keyof typeof BILL_NAMES

type BillPreview = {
  draftId: string
  kind: BillKind | ''
  amount: number | null
  dueDate: string | null
  issuer: string | null
  billingMonth: string | null
}
type BillConfirmation = { month: string; kind: BillKind; name: string; amount: number; dueDate: string }

async function readPhoto<T>(path: string, photo: File, params?: { month: string; timeZone: string }) {
  if (!photo.size || photo.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(photo.type)) {
    throw new Error('2MB 이하의 JPG 또는 PNG 사진을 선택해 주세요.')
  }
  const form = new FormData()
  form.append('photo', photo)
  return (await apiClient.post<T>(path, form, { params, timeout: 45000 })).data
}

export function readBillPhoto(photo: File, month: string, timeZone: string) {
  return readPhoto<BillPreview>('/documents/bills/preview', photo, { month, timeZone })
}

export async function registerBillPhoto(draftId: string, input: BillConfirmation) {
  return (await apiClient.post<{ id: string; month: string }>(`/documents/bills/${draftId}/register`, input)).data
}

export function readReportPhoto(photo: File) {
  return readPhoto<{ draftId: string; text: string }>('/documents/reports/preview', photo)
}

export async function saveReportPhoto(draftId: string, title: string, body: string) {
  return (await apiClient.post<{ id: string }>(`/documents/reports/${draftId}/save`, { title, body })).data
}
