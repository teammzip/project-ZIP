import { Outlet } from 'react-router-dom'
import { LedgerChips } from '@/features/life'

/* 지출 내역: 고정 지출(월세·공과금) | 기타 지출(식비·생활용품 등) 필터 칩 */
const CHIPS = [
  { to: '/my/budget/expense', label: '고정 지출', end: true },
  { to: '/my/budget/expense/spend', label: '기타 지출' },
]

export function ExpensePage() {
  return (
    <>
      <LedgerChips label="지출 종류" items={CHIPS} />
      <Outlet />
    </>
  )
}
