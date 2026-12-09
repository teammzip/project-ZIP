import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { won } from '@/lib/date'
import { salaryMonthOptions } from '../ledgerQueries'
import common from '@/styles/common.module.css'

/** 설정 금액과 월별 수령 기록을 구분해 미반영 사유를 표시한다. */
export function SalaryMonthNotice({ month, timeZone, currentMonth, onRetry }: { month: string; timeZone: string; currentMonth: string; onRetry: () => void }) {
  const owner = useAuthStore((state) => state.user?.id)
  const session = useAuthStore((state) => state.sessionKey)
  const query = useQuery(salaryMonthOptions(owner, session, month, timeZone, currentMonth))
  const state = query.data
  if (query.isPending) return null
  if (query.isError) return <p className={common.note} role="alert">월급 반영 상태를 확인하지 못했어요. <Button variant="line" onClick={() => void query.refetch()}>다시 확인</Button></p>
  if (!state || state.status === 'registered') return null
  if (state.status === 'manual') return <p className={common.note} role="status">{month} 월급을 아직 기록하지 않았어요. 수입 기록하기에서 실제 받은 금액을 입력하거나 급여명세서를 등록해 주세요.</p>
  const message = state.status === 'deleted' ? `${month} 월급을 삭제한 이력이 있어 자동 등록하지 않았어요.`
    : state.status === 'not-due' ? `월급 수령일(${state.paymentDate})이 아직 오지 않았어요. 수령일이 되면 ${won(state.amount)}을 자동 등록해요.`
      : state.status === 'not-started' ? '수입 정보의 자동 등록 시작월보다 이전 달이에요.'
        : state.status === 'stopped' ? '수입 금액이 0원으로 설정되어 월급 자동 등록이 중단되어 있어요.'
          : state.status === 'unconfigured' ? '수입 금액과 매월 받는 날짜를 저장하면 월급을 자동 등록해요.'
            : '월급이 아직 반영되지 않았어요. 다시 조회해 주세요.'
  return <div className={common.note} role="status">
    <p>{message}</p>
    {state.status === 'deleted' ? <p>수입 정보를 다시 저장해도 이 달의 월급은 자동 등록되지 않아요. 수입 기록하기에서 월급을 선택하거나 문서를 등록해 다시 등록할 수 있어요.</p>
      : state.status === 'missing' ? <Button variant="line" onClick={onRetry}>다시 조회</Button>
      : <p>거래 내역 상단의 수입 정보에서 기록 방식을 확인해 주세요.</p>}
  </div>
}
