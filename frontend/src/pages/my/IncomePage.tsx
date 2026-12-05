import { useLocation } from 'react-router-dom'
import { LedgerChips, MoneyLog } from '@/features/life'

/* 수입 내역: 고정 수입 | 기타 수입 필터 칩 */
export function IncomePage() {
  const incomeType = useLocation().pathname.endsWith('/other') ? 'other' : 'fixed'
  return (
    <>
      <LedgerChips label="수입 종류" items={[
        { to: '/my/budget/income', label: '고정 수입', end: true },
        { to: '/my/budget/income/other', label: '기타 수입' },
      ]} />
      <MoneyLog key={incomeType} kind="income" incomeType={incomeType} />
    </>
  )
}
