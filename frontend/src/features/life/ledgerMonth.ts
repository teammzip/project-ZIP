import { createContext, useContext } from 'react'
import type { BillingTimeZone } from './billingTimeZone'

/** 가계부에서 고른 달 (머리의 월 선택이 바꾸고, 요약 · 분석 · 기록 · 목록이 모두 이 달을 씀). LedgerShell 이 내려 줘요 */
export type LedgerMonthValue = {
  month: string
  currentMonth: string
  timeZone: string
  /** 서버: 우선순위 시간대가 확정되고 월 계산이 그 시간대로 맞춰졌는지 (모의 모드는 항상 true) */
  ready: boolean
  choice?: BillingTimeZone
  /** 달 고르기 (미래 · 잘못된 값은 무시). 주소의 ?month= 를 바꿔서 알림 링크 · 새로고침에도 유지돼요 */
  choose: (month: string) => void
  /** 탭 링크에 붙일 검색어 ('?month=2026-10' 또는 '') */
  search: string
}

export const LedgerMonthContext = createContext<LedgerMonthValue | null>(null)

export function useLedgerMonth() {
  const value = useContext(LedgerMonthContext)
  if (!value) throw new Error('가계부 화면(LedgerShell) 안에서만 월을 읽을 수 있어요.')
  return value
}
