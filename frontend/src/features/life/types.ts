/* 생활 관리(일정·가계부·알림·설정) 데이터 모양. 백엔드를 붙일 때 이 타입을 기준으로 API 를 맞추면 됩니다.
 * (DB: db/schema.sql 의 2. 마이페이지 · 생활 관리, 3. 가계부)
 * 할 일은 따로 두지 않고 일정에 "완료" 체크로 합쳤어요 */
import type { CalendarDate } from '@/lib/birthCalendar'
import type { NotiTypes } from './notiTypes'

/** 공과금 한 항목. paidMonth = 마지막으로 납부 체크한 달('YYYY-MM'): 이번 달과 같으면 납부 완료,
 * 달이 바뀌면 저절로 미납으로 돌아감 (그래서 '새 달 시작' 버튼이 필요 없음) */
export type Bill = { id: number; name: string; amount: number; tag: string; paidMonth: string | null; paidMonths?: Record<string, boolean> }

/** 고정 지출 항목에 붙일 수 있는 태그. 태그별로 합계를 따로 계산함 */
export const BILL_TAGS = ['공과금', '통신', '구독', '관리비', '기타'] as const

export type CalEvent = CalendarDate & {
  id: number | string
  /** 실제 양력 YYYY-MM-DD. 음력 입력은 originalDate에 보존. */
  date: string
  /** HH:MM, 빈 문자열이면 종일 */
  time: string
  title: string
  /** 할 일처럼 끝냈는지 */
  done?: boolean
  /** 일정 카테고리 (집 관리 · 청소·빨래 … · 미분류). 없으면 분류 안 함 */
  category?: string
  /** 기념일 (생일 · 기념일 …). 끝낼 "할 일"이 아니라서 완료 체크 · 남은 일 개수에 안 들어감 */
  anniv?: boolean
  /** 생일 기념일: 이 경우에만 양력·음력 선택을 제공 */
  birthday?: boolean
  /** 내 정보에서 계산한 읽기 전용 생일 */
  profileBirthday?: boolean
  /** 선택한 역법을 기준으로 기념일을 매년 반복 (달력에는 그 해마다 보임, 저장은 한 번만) */
  yearly?: boolean
}

/** 일정 카테고리: 이름 · 그림 · 기본 항목 버튼 (이름 변경 · 추가 · 삭제는 "카테고리 관리") */
/** color: 사용자가 고른 색(#rrggbb). 없으면 카테고리 순서대로 정해짐 */
export type EventCategory = { name: string; ico: string; items: string[]; color?: string }

/** 사용자가 직접 만든 항목 버튼 (직접 입력한 일정이 카테고리 아래 버튼으로도 저장됨) */
export type CustomPreset = { id: string; title: string; category: string }

/** 요일별 쓰레기 배출을 달력에 보여 주는 읽기 전용 일정 (저장하지 않고 매번 계산) */
export type TrashEvent = { id: string; date: string; time: string; title: string; detail: string; kind: 'trash' }

/** 수입·기타 지출 기록 (모양이 같음) */
export type IncomeType = 'fixed' | 'other'
export type MoneyRecord = { id: number; date: string; cat: string; amount: number; memo: string; incomeType?: IncomeType; memoId?: string; memoTitle?: string }

/** 동네 인증: 어느 동네를 언제 인증했는지 (VERIFY_DAYS 일 동안 유효, 우리 동네를 바꾸면 다시 인증) */
export type RegionVerify = { region: string; at: number; userId: string }

/** 날씨·지도가 함께 사용하는 회원별 지역과 좌표. */
export type RegionLocation = {
  userId: string
  region: string
  source: 'survey' | 'verified' | 'manual'
  point?: { lat: number; lon: number }
}

export type LifeSettings = {
  /** 회원별 실제 거주 주소. 동네 서비스에 사용하는 region과 별도로 보관한다. */
  homeAddresses?: Record<string, string>
  /** 우리 동네 (커뮤니티·지도 범위) 예: '서울 마포구' */
  region: string
  regionLocation?: RegionLocation
  /** 매월 월세 납부일 (1~31) */
  rentDay: number
  /** 월세 (만원 단위) */
  rent: number
  notiOn: boolean
  /** 종류별 알림 받기 (없으면 모두 켜짐, notiTypes.ts) */
  notiTypes?: NotiTypes
  /** 입주한 달 'YYYY-MM' (거주 기간 계산) */
  moveIn: string
  /** 계약 끝나는 달 'YYYY-MM' (계약 남은 기간 계산) */
  contractEnd: string
}
