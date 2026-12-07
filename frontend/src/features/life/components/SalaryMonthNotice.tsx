import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { getErrorMessage } from '@/lib/apiClient'
import { won } from '@/lib/date'
import { getSalaryMonth, restoreSalaryMonth } from '../salaryApi'
import { invalidateLedgerIncomeMonths } from '../ledgerQueries'
import common from '@/styles/common.module.css'

/** 설정 금액과 월별 수령 기록을 구분해 미반영 사유를 표시한다. */
export function SalaryMonthNotice({ month, timeZone, onRetry }: { month: string; timeZone: string; onRetry: () => void }) {
  const owner = useAuthStore((state) => state.user?.id)
  const session = useAuthStore((state) => state.sessionKey)
  const client = useQueryClient()
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const pending = useRef(false)
  const query = useQuery({
    queryKey: ['ledger', owner, session, 'income', 'fixed', 'salary-state', timeZone, month],
    queryFn: ({ signal }) => getSalaryMonth(month, timeZone, signal),
    enabled: !!owner && !!session, retry: false, gcTime: 0, staleTime: 0, refetchInterval: 60_000,
  })
  const state = query.data
  if (query.isPending) return null
  if (query.isError) return <p className={common.note} role="alert">월급 반영 상태를 확인하지 못했어요. <Button variant="line" onClick={() => void query.refetch()}>다시 확인</Button></p>
  if (!state || state.status === 'registered') return null
  const message = state.status === 'deleted' ? `${month} 월급을 삭제한 이력이 있어 자동 등록하지 않았어요.`
    : state.status === 'not-due' ? `월급 수령일(${state.paymentDate})이 아직 오지 않았어요. 수령일이 되면 ${won(state.amount)}을 자동 등록해요.`
      : state.status === 'not-started' ? '수입 정보의 자동 등록 시작월보다 이전 달이에요.'
        : state.status === 'stopped' ? '수입 금액이 0원으로 설정되어 월급 자동 등록이 중단되어 있어요.'
          : state.status === 'unconfigured' ? '수입 금액과 매월 받는 날짜를 저장하면 월급을 자동 등록해요.'
            : '월급이 아직 반영되지 않았어요. 다시 조회해 주세요.'
  return <div className={common.note} role="status">
    <p>{message}</p>
    {state.status === 'deleted' ? <>
      <p>다시 등록하면 현재 수입 설정 기준 {won(state.amount)} · {state.paymentDate}로 저장해요.</p>
      <Button variant="line" disabled={busy} onClick={async () => {
        if (pending.current) return
        pending.current = true; setBusy(true); setError('')
        try {
          await restoreSalaryMonth(month, timeZone)
          await invalidateLedgerIncomeMonths(client, owner, session, 'fixed', `${month}-01`)
        } catch (cause) { setError(getErrorMessage(cause, '월급을 다시 등록하지 못했어요.')) }
        finally { pending.current = false; setBusy(false) }
      }}>{busy ? '등록 중' : '삭제한 월급 다시 등록'}</Button>
    </> : state.status === 'missing' ? <Button variant="line" onClick={onRetry}>다시 조회</Button>
      : <Link to="/my/settings?section=income&edit=income" className={common.link}>수입 정보 확인</Link>}
    {error && <p role="alert">{error}</p>}
  </div>
}
