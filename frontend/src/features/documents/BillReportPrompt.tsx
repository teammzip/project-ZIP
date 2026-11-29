import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui'
import common from '@/styles/common.module.css'
import type { RegisteredBill } from './api'

export function BillReportPrompt({ bill }: { bill: RegisteredBill }) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  const search = new URLSearchParams({ report: '1', month: bill.month, bill: bill.id })
  return <section aria-label="수기 신고서 작성 여부" className={common.stack}>
    <p role="status">수기 신고서를 작성할까요?</p>
    <div className={common.actions}>
      <Link className={common.link} to={`/ai?${search}`} onClick={() => setDismissed(true)}>작성하기</Link>
      <Button variant="line" onClick={() => setDismissed(true)}>나중에</Button>
    </div>
  </section>
}
