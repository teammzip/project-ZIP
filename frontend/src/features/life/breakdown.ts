/* 가계부 카테고리 비중(CategoryBreakdown)의 색 · 비율 규칙 */

export type BreakdownItem = { name: string; amount: number; color: string }

/** 분류 색이 따로 없을 때 큰 순서대로 돌려 쓰는 색 (시안 2026-12-02: 파랑 · 연파랑 · 빨강 · 노랑 + 청록 · 연보라) */
export const BREAKDOWN_COLORS = ['#1fb0ff', '#9cc4ff', '#ff5a52', '#ffbd1f', '#2ec4b6', '#b59cf5']

/** 비율 글자: 10% 이상은 정수, 1~10% 는 소수 한 자리, 1% 미만은 "1% 미만" */
export function shareText(share: number) {
  if (share < 1) return '1% 미만'
  if (share < 10) return `${Math.round(share * 10) / 10}%`
  return `${Math.round(share)}%`
}
