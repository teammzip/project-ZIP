import { useRef, useState } from 'react'
import { Button } from '@/components/ui'
import type { RegisteredBill } from '@/features/documents/api'
import { BillReportPrompt } from '@/features/documents/BillReportPrompt'
import { BillReportEditor } from '@/features/documents/ReportDocumentImport'
import common from '@/styles/common.module.css'

type Mode = 'ask' | 'closed' | 'editing'

export function BillReportFollowUp({ bill, initialMode = 'closed' }: { bill: RegisteredBill; initialMode?: Mode }) {
  const [mode, setMode] = useState(initialMode)
  const control = useRef<HTMLButtonElement>(null)
  const changeMode = (next: 'closed' | 'editing') => {
    setMode(next)
    requestAnimationFrame(() => control.current?.focus())
  }

  if (mode === 'ask') return <BillReportPrompt bill={bill} onWrite={() => changeMode('editing')} onLater={() => changeMode('closed')} />
  if (mode === 'closed') return <Button ref={control} variant="line" onClick={() => changeMode('editing')}>수기 신고서 열기</Button>

  return <section aria-label="고지서 수기 신고서 편집" className={common.stack}>
    <Button ref={control} variant="line" onClick={() => changeMode('closed')}>신고서 닫기</Button>
    <BillReportEditor month={bill.month} billId={bill.id} />
  </section>
}
