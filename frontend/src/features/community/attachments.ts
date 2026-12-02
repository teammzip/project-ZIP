/* 첨부 파일 규칙과 읽기 (서버와 같은 기준: 사진 JPEG · PNG만, 최대 20장, 합계 20MB — CommunityService.ATTACHMENT_MAX · ATTACHMENT_BYTES_MAX,
 * 한 장은 올릴 때 2MB 이하 — spring.servlet.multipart.max-file-size).
 * 휴대폰 사진은 한 장만으로도 2MB 를 넘어서, 고른 뒤 남은 용량을 장수로 나눠 그만큼 작게 줄여요(attachmentBudget · lib/shrinkPhoto) */
import type { Attachment } from './types'

export const MAX_ATTACHMENTS = 20
/** 글 하나의 첨부 합계 최대 크기 (서버와 같음) */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
/** 사진 한 장 업로드 최대 크기 (서버와 같음) */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024
/** 첨부는 사진만 (문서는 악성 파일 · 개인정보 노출 위험이 있어 받지 않아요) */
export const PHOTO_TYPES = ['image/jpeg', 'image/png']

const MB = 1024 * 1024
const totalSize = (files: { size: number }[]) => files.reduce((t, f) => t + f.size, 0)

/** 새로 붙일 사진 한 장에 쓸 수 있는 용량: (합계 한도 − 이미 붙인 용량) ÷ 새 장수. 한 장 최대(서버 업로드 2MB)보다 조금 작게 */
export function attachmentBudget(current: Attachment[], addingCount: number) {
  const left = MAX_ATTACHMENT_BYTES - totalSize(current)
  if (addingCount <= 0 || left <= 0) return 0
  return Math.min(MAX_PHOTO_BYTES - 64 * 1024, Math.floor(left / addingCount) - 8 * 1024)
}

/** 붙일 수 없으면 이유를, 괜찮으면 null */
export function checkAttachments(current: Attachment[], adding: File[]) {
  const wrong = adding.find((file) => !PHOTO_TYPES.includes(file.type))
  if (wrong) return `사진(JPEG · PNG)만 붙일 수 있어요: ${wrong.name}`
  if (current.length + adding.length > MAX_ATTACHMENTS) return `사진은 최대 ${MAX_ATTACHMENTS}장까지 올릴 수 있어요.`
  const big = adding.find((file) => file.size > MAX_PHOTO_BYTES)
  if (big) return `사진은 한 장에 ${MAX_PHOTO_BYTES / MB}MB 이하여야 해요: ${big.name}`
  if (totalSize(current) + totalSize(adding) > MAX_ATTACHMENT_BYTES) return `사진은 합계 ${MAX_ATTACHMENT_BYTES / MB}MB 이하여야 해요.`
  return null
}

/** 파일 → data URL (브라우저에 저장하려고) */
export const readAttachments = (files: File[]) =>
  Promise.all(
    files.map(
      (file) =>
        new Promise<Attachment>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, data: String(reader.result) })
          reader.onerror = () => reject(new Error(`파일을 읽지 못했어요: ${file.name}`))
          reader.readAsDataURL(file)
        }),
    ),
  )

export const STORAGE_FULL = '저장 공간이 부족해 저장하지 못했어요. 첨부 파일 크기를 줄이거나 예전 글을 정리해 주세요.'

/** 화면에 띄울 수 있는 사진 주소인지 (가짜 API 모드의 data URL · 서버 파일 주소만) */
export const viewablePhoto = (f: Attachment) => f.type.startsWith('image/') && (f.data.startsWith('data:') || f.data.startsWith('/api/files/'))

/** 다음 · 이전 사진 번호 (끝에서 멈춤) */
export const stepPhoto = (index: number, count: number, step: number) => Math.min(count - 1, Math.max(0, index + step))
