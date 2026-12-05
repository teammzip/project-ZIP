import { Outlet } from 'react-router-dom'
import { LedgerShell, LedgerTabs } from '@/features/life'

/* 가계부 (2026-12-05 리디자인): 제목 · 월 선택 → 월간 요약 → 생활비 요약 → 수입 내역 | 지출 내역 탭 → 탭 화면 */
export function BudgetPage() {
  return (
    <LedgerShell>
      <LedgerTabs />
      <Outlet />
    </LedgerShell>
  )
}
