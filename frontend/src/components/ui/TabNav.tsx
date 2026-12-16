import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { cx } from '@/lib/cx'
import styles from './TabNav.module.css'

export type TabItem = {
  to: string
  label: ReactNode
  /** true 면 주소가 정확히 같을 때만 켜짐 (하위 주소에서는 꺼짐) */
  end?: boolean
}

type Props = {
  items: TabItem[]
  label: string
}

/** 주소(URL)로 바뀌는 밑줄 탭 (마이페이지 메뉴) */
export function TabNav({ items, label }: Props) {
  return (
    <nav className={cx(styles.tabs, styles.underline)} aria-label={label}>
      {items.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cx(styles.tab, isActive && styles.on)}>
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
