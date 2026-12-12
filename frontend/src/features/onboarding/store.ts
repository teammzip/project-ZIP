import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { BirthdayDisplay } from '@/lib/birthCalendar'

/* 첫 로그인 설문의 브라우저 캐시. 서버 연결 모드의 계약·수입 설정은 API 응답을 기준으로 조회한다.
 * 모의 모드는 이 저장소를 사용한다. 금액은 모두 원 단위. */

export type ContractKind = 'monthly' | 'jeonse'
export type IncomePeriod = 'monthly' | 'annual'

export type HousingSurvey = {
  /** 설문을 저장한 회원. 예전 데이터에는 없을 수 있음 */
  userId?: string
  /** 1. 생년월일 'YYYY-MM-DD' */
  birth: string
  birthCalendar?: 'solar' | 'lunar'
  birthLeapMonth?: boolean
  birthdayDisplay?: BirthdayDisplay
  /** 2. 간략한 주소 */
  address: string
  /** 주소 검색에서 선택한 행정구역의 중심 좌표. 기존 설문에는 없을 수 있음. */
  addressPoint?: { lat: number; lon: number }
  /** 3. 계약 유형 */
  kind: ContractKind
  /** 3-1 월세: 보증금 / 월세 / 월세에 관리비가 포함인지 / 포함이 아니면 관리비 */
  deposit: number
  rent: number
  mgmtIncluded: boolean
  /** 3-1(포함 아님) · 3-2 전세 공통: 매달 관리비 */
  mgmtFee: number
  /** 3-2 전세: 계약금 / 대출 여부 / 대출 금액 */
  contractFee: number
  hasLoan: boolean
  loanAmount: number
  /** 전세 대출 이자 자동 기록 설정. 기존 설문에는 없으므로 선택 항목. */
  loanAnnualRate?: number
  loanPaymentDay?: number
  loanStartDate?: string
  /** 4. 선택한 기간의 수입 (원) */
  income: number
  incomePeriod: IncomePeriod
  incomePaymentDay?: number
  /** false이면 실제 수령액을 매달 기록하며 월급을 자동 생성하지 않는다. */
  incomeAutoRegister?: boolean
  /** 설문을 끝낸 시각 (ISO) */
  answeredAt: string
}

type State = {
  survey: HousingSurvey | null
  save: (s: HousingSurvey) => void
}

export const useHousingSurveyStore = create<State>()(
  persist(
    (set) => ({
      survey: null,
      save: (survey) => set({ survey }),
    }),
    {
      name: 'zip-housing-survey',
      version: 4,
      migrate: (persisted, version) => {
        if (version !== 3) return { survey: null }
        const old = (persisted as { survey?: Omit<HousingSurvey, 'incomePeriod'> } | null)?.survey
        if (!old) return { survey: null }
        return { survey: {
          ...old,
          deposit: Math.round(old.deposit * 10000),
          rent: Math.round(old.rent * 10000),
          mgmtFee: Math.round(old.mgmtFee * 10000),
          contractFee: Math.round(old.contractFee * 10000),
          loanAmount: Math.round(old.loanAmount * 10000),
          income: Math.round(old.income * 10000),
          incomePeriod: 'monthly' as const,
        } }
      },
    },
  ),
)
