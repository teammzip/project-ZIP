import { LegalPage } from '@/features/legal'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export function TermsPage() {
  useDocumentTitle('이용약관 | ZIP')
  return <LegalPage kind="SERVICE" />
}
