import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth'
import { useHousingSurveyStore } from '@/features/onboarding/store'
import { isMockApi } from '@/lib/apiMode'
import { won } from '@/lib/date'
import { salarySettingsKey } from './ledgerQueries'
import { getSalary } from './salaryApi'

export function useSalarySettings(owner: string | undefined, sessionKey: string | null) {
  return useQuery({
    queryKey: salarySettingsKey(owner, sessionKey),
    queryFn: ({ signal }) => getSalary(signal),
    enabled: !isMockApi && !!owner && !!sessionKey,
    staleTime: 0,
    retry: false,
  })
}

/** 내 정보의 수입 정보 줄은 수입 정보 창과 같은 조회를 쓴다. */
export function useSalarySummary() {
  const owner = useAuthStore((s) => s.user?.id)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const storedSurvey = useHousingSurveyStore((s) => s.survey)
  const query = useSalarySettings(owner, sessionKey)
  if (isMockApi) {
    const survey = owner && storedSurvey?.userId === owner ? storedSurvey : null
    if (survey?.incomeAutoRegister === false) return '매달 실제 수령액 기록'
    return survey?.income ? `${survey.incomePeriod === 'annual' ? '연' : '월'} 수입 ${won(survey.income)}` : '월 수입 · 연 수입 · 매월 받는 날짜'
  }
  const s = query.data
  if (!s) return query.isError ? '수입 정보를 불러오지 못했어요' : '월 수입 · 연 수입 · 매월 받는 날짜'
  if (s.autoRegister === false) return '매달 실제 수령액 기록'
  if (s.draft) return `${s.draft.incomePeriod === 'annual' ? '연' : '월'} 수입 ${won(s.draft.amount)} · 받는 날짜를 정하면 자동 등록돼요`
  if (!s.startMonth || !s.amount) return '아직 등록하지 않았어요 · 눌러서 입력'
  return `자동 등록 · ${s.incomePeriod === 'annual' ? '연' : '월'} 수입 ${won(s.amount)} · 매월 ${s.paymentDay}일`
}
