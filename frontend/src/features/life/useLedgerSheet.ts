import { useState } from 'react'

/** Treat each navigation to the ledger's record form as a new request to open the sheet. */
export function useLedgerSheet(hasMemoDraft: boolean, recordRequest?: string) {
  const [open, setOpen] = useState(hasMemoDraft || !!recordRequest)
  const [previousRequest, setPreviousRequest] = useState(recordRequest)
  if (recordRequest !== previousRequest) {
    setPreviousRequest(recordRequest)
    if (recordRequest) setOpen(true)
  }
  return [open, setOpen] as const
}
