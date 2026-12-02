/* 가계부 세부내역(CategoryBreakdown)의 색 · 비율 규칙 */

export type BreakdownItem = { name: string; amount: number; color: string }

/** 화면마다 총액 색: 수입 파랑 · 기타 지출(변동비) 보라 · 고정 지출 청록 */
export const BREAKDOWN_ACCENT = { income: '#2f6fe4', spend: '#7b5cf0', fixed: '#14a8c4' } as const

/** 분류 색이 따로 없을 때 큰 순서대로 돌려 쓰는 또렷한 색 */
export const BREAKDOWN_COLORS = ['#7b5cf0', '#36c2dd', '#e374e8', '#7fcf3d', '#ff9f43', '#5b8def']

/** 비중이 이보다 작으면 회색 아이콘 · 막대 없음 (작은 항목이 화면을 어지럽히지 않게) */
export const SMALL_SHARE = 3

/** 비율 글자: 10% 이상은 정수, 1~10% 는 소수 한 자리, 1% 미만은 "1% 미만" */
export function shareText(share: number) {
  if (share < 1) return '1% 미만'
  if (share < 10) return `${Math.round(share * 10) / 10}%`
  return `${Math.round(share)}%`
}
