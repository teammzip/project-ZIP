import { LegalPage } from '@/features/legal'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export function PrivacyPage() {
  useDocumentTitle('개인정보 처리방침 | ZIP')
  return <LegalPage kind="PRIVACY" />
}
