import { apiClient } from '@/lib/apiClient'
import { PHOTO_LIMIT_BYTES, shrinkPhoto } from '@/lib/shrinkPhoto'

const BILL_PHOTO_LIMIT = { bytes: PHOTO_LIMIT_BYTES, label: '2MB' }
const REPORT_PHOTO_LIMIT = { bytes: 1_000_000, label: '1MB' }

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
export type RegisteredBill = { id: string; month: string }

async function readPhoto<T>(path: string, photo: File, limit: { bytes: number; label: string }, params?: { month: string; timeZone: string }) {
  if (!photo.size || photo.size > limit.bytes || !['image/jpeg', 'image/png'].includes(photo.type)) {
    throw new Error(`${limit.label} 이하의 JPG 또는 PNG 사진을 선택해 주세요.`)
  }
  const form = new FormData()
  form.append('photo', photo)
  return (await apiClient.post<T>(path, form, { params, timeout: 45000 })).data
}

export function readBillPhoto(photo: File, month: string, timeZone: string) {
  return readPhoto<BillPreview>('/documents/bills/preview', photo, BILL_PHOTO_LIMIT, { month, timeZone })
}

export async function registerBillPhoto(draftId: string, input: BillConfirmation) {
  return (await apiClient.post<RegisteredBill>(`/documents/bills/${draftId}/register`, input)).data
}

export const INCOME_DOCUMENT_LABELS = {
  INTEREST: '이자', PENSION: '연금', RENT: '임대 수입', OTHER: '기타 고정 수입', UNKNOWN: '',
} as const
export type IncomePreview = {
  draftId: string; kind: keyof typeof INCOME_DOCUMENT_LABELS | 'SALARY'; amount: number | null; receivedDate: string | null
}
type IncomeConfirmation = { cat: string; amount: number; receivedDate: string }
export type RegisteredIncome = { id: string; month: string }
export type IncomeDocumentReceipt = { id: string; amount: number; date: string; cat: string }

export async function readIncomeDocument(file: File, timeZone: string) {
  const photo = ['image/jpeg', 'image/png'].includes(file.type)
  if (!file.size || (!photo && file.type !== 'application/pdf') || (!photo && file.size > PHOTO_LIMIT_BYTES)) {
    throw new Error('2MB 이하의 PDF·JPG·PNG 파일을 선택해 주세요.')
  }
  const upload = photo && file.size > PHOTO_LIMIT_BYTES
    ? await shrinkPhoto(file, { maxSide: 2400, maxBytes: PHOTO_LIMIT_BYTES, quality: 0.9 })
    : file
  const form = new FormData()
  form.append('file', upload)
  return (await apiClient.post<IncomePreview | { id: string; registeredMonth: string }>('/documents/incomes/preview', form, {
    params: { timeZone }, timeout: 45000,
  })).data
}

export async function registerIncomeDocument(draftId: string, input: IncomeConfirmation) {
  return (await apiClient.post<RegisteredIncome>(`/documents/incomes/${draftId}/register`, input)).data
}

export async function getIncomeDocumentReceipt(id: string, signal?: AbortSignal) {
  return (await apiClient.get<IncomeDocumentReceipt>(`/documents/incomes/${encodeURIComponent(id)}`, { signal })).data
}

export async function readReportPhoto(photo: File) {
  const upload = photo.size > REPORT_PHOTO_LIMIT.bytes
    ? await shrinkPhoto(photo, { maxSide: 2400, maxBytes: REPORT_PHOTO_LIMIT.bytes, quality: 0.9 })
    : photo
  return readPhoto<{ draftId: string; text: string }>('/documents/reports/preview', upload, REPORT_PHOTO_LIMIT)
}

export function rotateReportPhoto(photo: File, rotation: 90 | 180 | 270) {
  return shrinkPhoto(photo, { maxSide: 2400, maxBytes: REPORT_PHOTO_LIMIT.bytes, quality: 0.9, rotation })
}

export type BillReportMemo = { memoId: string | null; title: string; body: string; checklist: boolean; revision: string }
type BillReportWrite = Pick<BillReportMemo, 'title' | 'body' | 'revision'> & { draftId?: string }

export async function readBillReport(billId: string, month: string, signal?: AbortSignal) {
  return (await apiClient.get<BillReportMemo>(`/documents/reports/bills/${encodeURIComponent(billId)}`, { params: { month }, signal })).data
}

export async function saveBillReport(billId: string, month: string, input: BillReportWrite) {
  return (await apiClient.put<BillReportMemo>(`/documents/reports/bills/${encodeURIComponent(billId)}`, input, { params: { month } })).data
}
