import type { ReactNode } from 'react'
import { categoryIconKey, type CategoryIconName } from '../ledgerSummary'

/* 가계부 선 아이콘 (24 격자 · currentColor). 아이콘 라이브러리 없이 NavIcon 처럼 직접 그림 */

const CATEGORY: Record<CategoryIconName, ReactNode> = {
  salary: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" /></>,
  bank: <path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />,
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />,
  work: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  gift: <><rect x="3.5" y="9" width="17" height="11" rx="1.5" /><path d="M2.5 9h19M12 9v11M12 9c-1.5-3-5-3.5-5-1.2C7 9 9 9 12 9zm0 0c1.5-3 5-3.5 5-1.2C17 9 15 9 12 9z" /></>,
  plus: <><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></>,
  refund: <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" />,
  food: <path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7a2 2 0 0 1-2 2M8 3v6M17 21V3c-2.2 1.2-3 3.6-3 7v4h3" />,
  cart: <><path d="M3 4h2.5l2.2 11h10.6l2-8H6.4" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></>,
  bus: <><rect x="5" y="3.5" width="14" height="14" rx="2.5" /><path d="M5 11h14M8 17.5V20M16 17.5V20" /><circle cx="8.5" cy="14.3" r=".6" /><circle cx="15.5" cy="14.3" r=".6" /></>,
  health: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20zM8.5 12h2l1-2 1.5 4 1-2h1.5" />,
  culture: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M3.5 9.5h17M8 5l1.5 4.5M13 5l1.5 4.5" /></>,
  bolt: <path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" />,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  repeat: <path d="M17 2.5l3 3-3 3M4 11.5v-1a5 5 0 0 1 5-5h11M7 21.5l-3-3 3-3M20 12.5v1a5 5 0 0 1-5 5H4" />,
  building: <path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 10h4a1 1 0 0 1 1 1v10M2.5 21h19M8 8h3M8 12h3M8 16h3" />,
  tag: <><path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-6.9 6.9a1.5 1.5 0 0 1-2.1 0z" /><circle cx="8" cy="8" r="1.4" /></>,
}

export type LedgerIconName = 'wallet' | 'income' | 'expense' | 'sparkles' | 'gear' | 'left' | 'right' | 'calendar' | 'more' | 'plus' | 'memo' | 'grip' | 'edit' | 'trash'

const UI: Record<LedgerIconName, ReactNode> = {
  wallet: <><path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3" /><path d="M3 6.5A1.5 1.5 0 0 0 4.5 8H20a1 1 0 0 1 1 1v3h-4a2 2 0 0 0 0 4h4" /></>,
  income: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v9M8 12.5l4 4 4-4" /></>,
  expense: <><circle cx="12" cy="12" r="8.5" /><path d="M12 16.5v-9M8 11.5l4-4 4 4" /></>,
  sparkles: <path d="M10 3.5l1.6 4.4L16 9.5l-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6zM18 13.5l.8 2.2 2.2.8-2.2.8L18 19.5l-.8-2.2-2.2-.8 2.2-.8z" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  more: <><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  memo: <path d="M5 4h10l4 4v12H5zM14.5 4v4.5H19M8.5 12.5h7M8.5 16h5" />,
  // 카테고리 관리: 끌어서 순서 바꾸기 손잡이 · 이름 수정 · 삭제
  grip: <path d="M5 8h14M5 12h14M5 16h14" />,
  edit: <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14 7l3 3" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
}

const svg = (children: ReactNode, size: number) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

/** 화면 부품 아이콘 (지갑 · 화살표 · 톱니 등) */
export function LedgerIcon({ name, size = 20 }: { name: LedgerIconName; size?: number }) {
  return svg(UI[name], size)
}

/** 분류 이름에 맞는 아이콘 (식비 → 수저, 교통 → 버스 …) */
export function CategoryIcon({ name, size = 18 }: { name: string; size?: number }) {
  return svg(CATEGORY[categoryIconKey(name)], size)
}
