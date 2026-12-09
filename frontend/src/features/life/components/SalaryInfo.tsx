import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AmountInput, Button } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { SalaryDocumentButton } from '@/features/documents/IncomeDocumentImport'
import { useHousingSurveyStore } from '@/features/onboarding/store'
import { isMockApi } from '@/lib/apiMode'
import { getErrorMessage } from '@/lib/apiClient'
import { won } from '@/lib/date'
import { saveSalary, type SalarySettings } from '../salaryApi'
import { invalidateSalaryIncome, salarySettingsKey } from '../ledgerQueries'
import { useBillingTimeZone } from '../useBillingTimeZone'
import { deviceTimeZone } from '../monthlyPeriod'
import { useSalarySettings } from '../useSalarySettings'
import common from '@/styles/common.module.css'
import styles from './SalaryInfo.module.css'

/** onOpenHome: 내 집 정보 창 열기 (월급 날짜 계산에 내 집 주소의 시간대가 필요해서 서로 오갈 수 있게) */
export function SalaryInfo({ startEditing = false, onOpenHome, onOpenRecord, onDocumentRegistered }: { startEditing?: boolean; onOpenHome?: () => void; onOpenRecord?: () => void; onDocumentRegistered?: (month: string) => void }) {
  const owner = useAuthStore((s) => s.user?.id), sessionKey = useAuthStore((s) => s.sessionKey)
  const storedSurvey = useHousingSurveyStore((s) => s.survey)
  const survey = owner && storedSurvey?.userId === owner ? storedSurvey : null
  const { choice, resolving } = useBillingTimeZone()
  const query = useSalarySettings(owner, sessionKey)
  return <section aria-label="수입 정보"><h4>수입 정보</h4>
    {isMockApi ? <><p>{survey?.incomeAutoRegister === false ? '매달 실제 수령액 기록' : survey ? `${survey.incomePeriod === 'annual' ? '연 수입' : '월 수입'} ${won(survey.income)}` : '등록된 수입 정보가 없어요.'}</p><p className={common.note}>수입 정보 수정과 월급 자동 등록은 서버 연결 모드에서 사용할 수 있어요.</p></>
      : query.data ? <SalaryForm key={`${owner}:${sessionKey}`} settings={query.data} timeZone={choice?.timeZone} resolving={resolving} startEditing={startEditing} onOpenHome={onOpenHome} onOpenRecord={onOpenRecord} onDocumentRegistered={onDocumentRegistered} />
        : query.isError ? <div role="alert"><p>{getErrorMessage(query.error, '수입 정보를 불러오지 못했어요.')}</p><Button onClick={() => void query.refetch()}>다시 조회</Button></div>
          : <p role="status">불러오는 중이에요.</p>}
    {onOpenHome && <p className={common.note}>월세 · 관리비 · 대출 같은 고정 지출은 <button type="button" className={common.link} onClick={onOpenHome}>내 집 정보 ›</button>에서 바꿔요.</p>}
  </section>
}

function SalaryForm({ settings, timeZone, resolving, startEditing, onOpenHome, onOpenRecord, onDocumentRegistered }: { settings: SalarySettings; timeZone?: string; resolving: boolean; startEditing: boolean; onOpenHome?: () => void; onOpenRecord?: () => void; onDocumentRegistered?: (month: string) => void }) {
  const owner = useAuthStore((state) => state.user?.id), sessionKey = useAuthStore((state) => state.sessionKey)
  const draft = settings.draft
  const savedAutomatic = settings.autoRegister !== false
  const [editing, setEditing] = useState(startEditing)
  const [automatic, setAutomatic] = useState(savedAutomatic)
  const [amount, setAmount] = useState(String(draft?.amount ?? settings.amount))
  const [period, setPeriod] = useState(draft?.incomePeriod ?? settings.incomePeriod)
  const [day, setDay] = useState(draft ? '' : String(settings.paymentDay))
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const pending = useRef(false), client = useQueryClient()
  const navigate = useNavigate()
  const showAutomatic = editing ? automatic : savedAutomatic
  const prepareManualRecord = async () => {
    if (!savedAutomatic) return
    if (pending.current) throw new Error('기록 방식을 저장하는 중이에요. 잠시 후 다시 시도해 주세요.')
    pending.current = true; setBusy(true); setError(''); setNotice('')
    try {
      const saved = await saveSalary({ autoRegister: false }, timeZone ?? deviceTimeZone())
      client.setQueryData(salarySettingsKey(owner, sessionKey), saved)
      await invalidateSalaryIncome(client, owner, sessionKey)
    } finally { pending.current = false; setBusy(false) }
  }
  return <div className={common.stack}>
    {!showAutomatic && <div><Button variant="line" disabled={busy} onClick={async () => {
      try {
        await prepareManualRecord()
        if (onOpenRecord) onOpenRecord()
        else navigate('/my/budget/income', { state: { openIncomeRecord: true } })
      } catch (cause) { setError(getErrorMessage(cause, '기록 방식을 저장하지 못했어요.')) }
    }}>수입 직접 입력</Button></div>}
    {!showAutomatic && <SalaryDocumentButton timeZone={timeZone ?? deviceTimeZone()} autoRegister={false} disabled={busy} beforeRegister={prepareManualRecord}
      onRegistered={(record) => { setEditing(false); setError(''); setNotice(''); onDocumentRegistered?.(record.month) }} />}
    {editing && !automatic && savedAutomatic && <p className={common.note}>직접 입력을 누르거나 문서를 최종 등록하면 실제 수령액 기록 방식으로 저장하고 계속해요. 문서 창에서 취소하면 기존 방식이 유지돼요.</p>}
    {!editing ? <><dl className={styles.details}>
      <div><dt>월급 기록 방식</dt><dd>{savedAutomatic ? '매달 같은 금액 자동 등록' : '매달 실제 수령액 기록'}</dd></div>
      {savedAutomatic && <>
        <div><dt>수입 기준</dt><dd>{(draft?.incomePeriod ?? settings.incomePeriod) === 'annual' ? '연 수입' : '월 수입'}</dd></div>
        <div><dt>수입 금액 (원)</dt><dd>{draft ? won(draft.amount) : settings.startMonth ? won(settings.amount) : '미등록'}</dd></div>
        <div className={styles.row}>
          <div><dt>받는 날짜 (매월)</dt><dd>{settings.startMonth ? `${settings.paymentDay}일` : '미등록'}</dd></div>
          {settings.incomePeriod === 'annual' && <div><dt>월 환산 금액 (원)</dt><dd>{settings.startMonth ? won(settings.monthlyAmount) : '미등록'}</dd></div>}
        </div>
      </>}
    </dl>{savedAutomatic && draft && <p className={common.note}>설문에서 입력한 금액이에요. 수령일을 설정하면 월급이 자동 등록돼요.</p>}
    <div className={common.actions}><Button variant="line" onClick={() => { setAutomatic(savedAutomatic); setAmount(String(draft?.amount ?? settings.amount)); setPeriod(draft?.incomePeriod ?? settings.incomePeriod); setDay(draft ? '' : String(settings.paymentDay)); setError(''); setNotice(''); setEditing(true) }}>수정</Button></div></> : <form className={common.form} onSubmit={async (event) => {
      event.preventDefault()
      if (pending.current || (automatic && (!timeZone || resolving))) return
      pending.current = true; setBusy(true); setError(''); setNotice('')
      try {
        const saved = await saveSalary(automatic ? { amount: Number(amount), incomePeriod: period, paymentDay: Number(day) } : { autoRegister: false },
          timeZone ?? deviceTimeZone())
        client.setQueryData(salarySettingsKey(owner, sessionKey), saved)
        setEditing(false); setNotice('월급 정보를 저장했어요.')
        await invalidateSalaryIncome(client, owner, sessionKey)
      } catch (cause) { setError(getErrorMessage(cause, '월급 정보를 저장하지 못했어요.')) }
      finally { pending.current = false; setBusy(false) }
    }}>
      <label>월급 기록 방식<select value={automatic ? 'automatic' : 'manual'} disabled={busy} onChange={(event) => setAutomatic(event.target.value === 'automatic')}>
        <option value="automatic">매달 같은 금액 자동 등록</option>
        <option value="manual">매달 실제 수령액 기록</option>
      </select></label>
      {automatic && <>
        <label>수입 기준<select value={period} disabled={busy} onChange={(e) => setPeriod(e.target.value as 'monthly' | 'annual')}><option value="monthly">월 수입</option><option value="annual">연 수입</option></select></label>
        <label>{period === 'annual' ? '연 수입' : '월 수입'} (원)<AmountInput value={amount} onValueChange={setAmount} max={period === 'annual' ? 11999999988 : 999999999} disabled={busy} /></label>
        <div className={common.two}>
          <label>받는 날짜 (매월)<input type="number" min="1" max="31" step="1" required value={day} disabled={busy} onChange={(e) => setDay(e.target.value)} /></label>
          {period === 'annual' && <label>월 환산 금액 (원)<input value={won(Math.floor(Number(amount || 0) / 12))} readOnly /></label>}
        </div>
        {!resolving && !timeZone && <p className={common.note} role="note">월급 받는 날을 계산하려면 내 집 주소(시간대)가 필요해요. {onOpenHome ? <button type="button" className={common.link} onClick={onOpenHome}>내 집 정보에서 주소 입력하기 ›</button> : '내 정보 › 내 집 정보에서 주소를 먼저 입력해 주세요.'}</p>}
      </>}
      <div className={common.actions}><Button type="submit" disabled={busy || (automatic && (resolving || !timeZone || !amount))}>{busy ? '저장 중' : '저장'}</Button><Button variant="line" disabled={busy} onClick={() => setEditing(false)}>취소</Button></div>
    </form>}
    {/* 월 수입 · 연 수입 안내를 나눔(수정 중이면 고른 기준, 아니면 저장된 기준), 한 줄에 하나씩 가운데 점으로 */}
    {showAutomatic ? <p className={common.note}>{((editing ? period : draft?.incomePeriod ?? settings.incomePeriod) === 'annual' ? [
      '설정한 달부터 매달 수령일이 지나면 연 수입을 12로 나눈 금액을 가계부 고정 수입에 자동 등록해요',
      '12로 나누고 남는 원 단위 금액은 12월에 더해요',
    ] : [
      '설정한 달부터 매달 수령일이 지나면 월 수입을 가계부 고정 수입에 자동 등록해요',
    ]).concat([
      '31일이 없는 달은 말일에 등록해요',
      '이번 달에 기록한 월급만 가계부의 수정 버튼으로 고칠 수 있어요',
      '등록된 뒤 수입 정보를 수정하면 다음 달 월급부터 적용돼요',
      '0원으로 저장하면 자동 등록을 멈춰요',
    ]).map((line, index) => <span key={line}>{index > 0 && <br />}· {line}</span>)}</p>
      : <p className={common.note}>가계부에서 매달 받은 금액과 날짜를 직접 입력하거나 급여명세서를 등록해요. 같은 달의 월급은 한 건만 등록하며, 해당 월이 끝나기 전까지 기존 기록을 수정할 수 있어요. 기록 방식을 바꿔도 이미 기록한 월급은 그대로 남아요.</p>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
  </div>
}
