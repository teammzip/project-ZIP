import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui'
import styles from './MySubPage.module.css'

/** 내 정보에서 들어가는 하위 화면 틀: 머리(제목 | 내 정보로) + 카드(설명 + 내용). 공지사항 · 고객센터와 같은 폭 · 머리 */
export function MySubPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <h2>{title}</h2>
        <Link className={styles.link} to="/my/settings">내 정보로</Link>
      </div>
      <Card>
        <p className={styles.intro}>{intro}</p>
        {children}
      </Card>
    </div>
  )
}
