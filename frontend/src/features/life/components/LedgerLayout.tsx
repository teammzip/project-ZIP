import type { CSSProperties, ReactNode } from 'react'
import { Modal } from '@/components/ui'
import { cx } from '@/lib/cx'
import { won } from '@/lib/date'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { dayHeading } from '../ledgerSummary'
import { CategoryIcon, LedgerIcon } from './LedgerIcons'
import s from './ledger.module.css'

/** 탭 아래 본문: 카테고리 분석(왼쪽 60%) + 기록 폼(오른쪽 40%) → 거래 내역(전체 폭, children).
 * 모바일(900px 이하)은 분석 → "＋ 기록" 버튼(누르면 아래에서 올라오는 창에 폼) → 거래 내역 */
export function LedgerSplit({ before, analysis, formTitle, form, sheetOpen, onSheetOpenChange, children }: {
  before?: ReactNode
  analysis: ReactNode
  formTitle: string
  form: ReactNode
  sheetOpen: boolean
  onSheetOpenChange: (open: boolean) => void
  children?: ReactNode
}) {
  const narrow = useMediaQuery('(max-width: 900px)')
  return <div className={s.body}>
    {before}
    <div className={s.split}>
      <section className={cx(s.panel, s.analysisPanel)} aria-label="카테고리 분석">{analysis}</section>
      {!narrow && <section className={cx(s.panel, s.formPanel)} aria-label={formTitle}>
        <h3 className={s.panelTitle}>{formTitle}</h3>
        {form}
      </section>}
    </div>
    {narrow && <button type="button" className={s.sheetOpen} aria-haspopup="dialog" onClick={() => onSheetOpenChange(true)}>
      <LedgerIcon name="plus" size={18} />{formTitle}
    </button>}
    {narrow && <Modal open={sheetOpen} onClose={() => onSheetOpenChange(false)} title={formTitle} className={s.sheet}>
      <h3 className={s.panelTitle}>{formTitle}</h3>
      {form}
    </Modal>}
    {children}
  </div>
}

/** 분석 칸 머리: 제목 + 작은 설명 + 오른쪽 링크 */
export function LedgerPanelHead({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return <div className={s.panelHead}>
    <div>
      <h3 className={s.panelTitle}>{title}</h3>
      {sub && <p className={s.panelSub}>{sub}</p>}
    </div>
    {action}
  </div>
}

/** 거래 내역 판: 제목 + 날짜별 묶음 목록(children) */
export function LedgerHistory({ title = '거래 내역', count, action, children }: { title?: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return <section className={cx(s.panel, s.history)} aria-label={title}>
    <div className={s.panelHead}>
      <h3 className={s.panelTitle}>{title}{count ? <small className={s.panelCount}>{count}건</small> : null}</h3>
      {action}
    </div>
    {children}
  </section>
}

/** 날짜 머리 줄(날짜 · 그날 합계) + 그날 항목들.
 * 목록을 겹치지 않고 한 목록 안에 머리 줄을 끼워 넣음: 목록의 항목(listitem) = 거래 한 건 (머리 줄은 presentation).
 * 화면 읽기 · 테스트에서 "선택 월 ○○" 목록의 항목 수가 거래 수와 같게 (2026-12-05) */
export function LedgerDay({ date, total, sign, children }: { date: string | null; total: number; sign: '+' | '−'; children: ReactNode }) {
  return <>
    <li role="presentation" className={s.dayHead}>
      <span>{dayHeading(date)}</span>
      <span className={s.dayTotal}>{sign}{won(total)}</span>
    </li>
    {children}
  </>
}

/** '2026-12-04' → '12월 4일' (다른 모양은 그대로) */
const shortDate = (date?: string | null) => date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일` : date

/** 거래 한 줄:분류 아이콘 · 이름 · (분류 · 수입/지출 · 날짜) · 메모/링크 · 금액(수입 파랑 +, 지출 코랄 −) · 설정 메뉴(children) */
export function LedgerItem({ id, current, category, color, title, type, date, amount, sign, details, children }: {
  id?: string
  current?: boolean
  category: string
  color?: string
  title: ReactNode
  type: string
  date?: string | null
  amount: number
  sign: '+' | '−'
  details?: ReactNode
  children?: ReactNode
}) {
  return <li id={id} tabIndex={id ? -1 : undefined} aria-current={current || undefined} className={s.item}>
    <span className={s.itemIcon} style={color ? { '--c': color } as CSSProperties : undefined}><CategoryIcon name={category} /></span>
    <div className={s.itemBody}>
      <b className={s.itemTitle}>{title}</b>
      <span className={s.itemMeta}>{[title === category ? null : category, type, shortDate(date)].filter(Boolean).join(' · ')}</span>
      {details}
    </div>
    <b className={cx(s.itemAmount, sign === '+' ? s.plus : s.minus)}>{sign}{won(amount)}</b>
    {children}
  </li>
}
