import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { BirthdayDisplayField } from '@/components/BirthdayDisplayField'
import { useAuthStore } from '@/features/auth'
import { authApi, isMockApi } from '@/features/auth/api'
import { refreshCalendarEvents } from '@/features/life/calendarSync'
import { useLifeStore } from '@/features/life/store'
import { useHousingSurveyStore } from '@/features/onboarding/store'
import { apiClient, getErrorMessage } from '@/lib/apiClient'
import { useAge } from '@/lib/useAge'
import { birthdayDisplayLabels, birthdayRepeat, birthToSolar, type BirthdayDisplay, type CalendarType } from '@/lib/birthCalendar'
import common from '@/styles/common.module.css'
import styles from './Profile.module.css'

type ProfileInfo = { birthCalendar?: CalendarType; birthLeapMonth?: boolean; birthdayDisplay?: BirthdayDisplay; birthdayEventId?: string; birthdayEventTitle?: string; nickname: string; birth: string | null; email: string | null; username: string | null }

/** 편집 창을 열 때 서버의 본인 등록 정보를 조회한다. */
export function ProfilePersonalInfo({ onNicknameSaved }: { onNicknameSaved?: (name: string) => void }) {
  const user = useAuthStore((s) => s.user)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const survey = useHousingSurveyStore((s) => s.survey)
  const events = useLifeStore((s) => s.events)
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState('')
  const [birth, setBirth] = useState('')
  const [birthCalendar, setBirthCalendar] = useState<CalendarType>('solar')
  const [birthLeapMonth, setBirthLeapMonth] = useState(false)
  const [birthdayDisplay, setBirthdayDisplay] = useState<BirthdayDisplay>('off')
  const [birthdayEventId, setBirthdayEventId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [today] = useState(() => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10))
  const query = useQuery({
    queryKey: ['profile-info', user?.id, sessionKey],
    enabled: !!user && !!sessionKey && !isMockApi,
    queryFn: async ({ signal }) => (await apiClient.get<ProfileInfo>('/me/profile-info', { signal })).data,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const mySurvey = user && survey?.userId === user.id ? survey : null
  const info = isMockApi ? {
    birth: user?.birth !== undefined ? user.birth : mySurvey?.birth,
    birthCalendar: user?.birth !== undefined ? user.birthCalendar : mySurvey?.birthCalendar,
    birthLeapMonth: user?.birth !== undefined ? user.birthLeapMonth : mySurvey?.birthLeapMonth,
    birthdayDisplay: user?.birth !== undefined ? user.birthdayDisplay : mySurvey?.birthdayDisplay,
    birthdayEventId: user?.birthdayEventId,
    birthdayEventTitle: events.find((event) => String(event.id) === user?.birthdayEventId)?.title,
    nickname: user?.nickname, email: user?.email, username: user?.username,
  } : query.data
  const anniversaries = editing ? events.filter((event) => event.anniv && event.yearly && !event.profileBirthday) : []
  const { age } = useAge(editing ? birth : info?.birth ?? '', editing ? birthCalendar : info?.birthCalendar, editing ? birthLeapMonth : info?.birthLeapMonth)
  const save = async () => {
    if (pending || !user || !sessionKey) return
    const name = nickname.trim()
    if ([...name].length < 2 || [...name].length > 12) return setError('닉네임은 2~12자로 입력해 주세요.')
    if (birth) {
      const solar = birthToSolar(birth, birthCalendar, birthLeapMonth)
      if (!solar || solar > today || solar < '0001-01-01') return setError('생년월일은 미래가 아닌 올바른 날짜로 입력해 주세요.')
    }
    if (birthdayDisplay !== 'off' && !birthdayRepeat(birth, birthCalendar, birthLeapMonth, birthdayDisplay)) return setError('생년월일과 생일 표시 기준을 확인해 주세요.')
    const input = { nickname: name, birth, birthdayDisplay, birthdayEventId, ...(birthCalendar === 'lunar' ? { birthCalendar, birthLeapMonth } : {}) }
    setPending(true); setError(''); setMessage('')
    try {
      const saved = isMockApi
        ? { ...(await authApi.updateMe({ nickname: name })), birth: birth || null, birthCalendar: birth ? birthCalendar : undefined, birthLeapMonth: birth ? birthLeapMonth : undefined, birthdayDisplay, birthdayEventId }
        : (await apiClient.patch<ProfileInfo>('/me/profile-info', input)).data
      const current = useAuthStore.getState()
      if (current.sessionKey !== sessionKey || current.user?.id !== user.id) return
      current.updateUser({ ...current.user, nickname: saved.nickname ?? name, birth: saved.birth, birthCalendar: saved.birthCalendar, birthLeapMonth: saved.birthLeapMonth, birthdayDisplay: saved.birthdayDisplay, birthdayEventId: saved.birthdayEventId })
      if (!isMockApi) {
        queryClient.setQueryData(['profile-info', user.id, sessionKey], saved)
        refreshCalendarEvents()
        void queryClient.invalidateQueries({ queryKey: ['notifications'] })
      }
      onNicknameSaved?.(saved.nickname ?? name)
      setEditing(false); setMessage('개인 정보를 저장했어요.')
    } catch (cause) { setError(getErrorMessage(cause, '개인 정보를 저장하지 못했어요.')) }
    finally { setPending(false) }
  }
  return <section className={styles.personalInfo} aria-label="내 개인 정보">
    <div className={styles.personalInfoHeader}>
      <h4>내 개인 정보</h4>
      {info && !editing && <button className={styles.personalInfoEdit} type="button" aria-label="내 개인 정보 수정" onClick={() => {
        setNickname(info.nickname ?? ''); setBirth(info.birth ?? ''); setBirthCalendar(info.birthCalendar ?? 'solar'); setBirthLeapMonth(info.birthLeapMonth ?? false)
        setBirthdayDisplay(info.birthdayDisplay ?? 'off'); setBirthdayEventId(info.birthdayEventId ?? ''); setError(''); setMessage(''); setEditing(true)
      }}>수정</button>}
    </div>
    <p className={common.note}>등록된 이름과 생년월일, 계정 정보를 확인할 수 있어요.</p>
    {!isMockApi && query.isPending && <p role="status">등록 정보를 불러오는 중이에요.</p>}
    {query.isError && <p className={common.formError} role="alert">{getErrorMessage(query.error, '등록 정보를 불러오지 못했어요.')} <button type="button" onClick={() => void query.refetch()}>다시 시도</button></p>}
    {info && <dl>
      <dt><label htmlFor="personal-nickname">이름(닉네임)</label></dt>
      <dd>{editing ? <input id="personal-nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} disabled={pending} autoFocus /> : info.nickname || '미등록'}</dd>
      <dt>양력·음력</dt><dd>{editing ? <><select className={common.input} aria-label="생년월일 양력·음력" value={birthCalendar} disabled={pending} onChange={(e) => { setBirthCalendar(e.target.value as CalendarType); setBirthLeapMonth(false) }}><option value="solar">양력</option><option value="lunar">음력</option></select>{birthCalendar === 'lunar' && <label><input type="checkbox" checked={birthLeapMonth} disabled={pending} onChange={(e) => setBirthLeapMonth(e.target.checked)} />윤달</label>}</> : info.birthCalendar === 'lunar' ? '음력' + (info.birthLeapMonth ? ' (윤달)' : '') : '양력'}</dd>
      <dt><label htmlFor="personal-birth">생년월일</label></dt>
      <dd>{editing ? <input id="personal-birth" type={birthCalendar === 'lunar' ? 'text' : 'date'} placeholder="YYYY-MM-DD" value={birth} onChange={(e) => { setBirth(e.target.value); if (!e.target.value) setBirthdayDisplay('off') }} min="0001-01-01" max={birthCalendar === 'solar' ? today : undefined} disabled={pending} /> : info.birth || '미등록'}</dd>
      <dt>나이</dt><dd>{age === null ? '생년월일 미등록 또는 확인 필요' : `만 ${age}세`}</dd>
      {!editing && <><dt>내 생일 표시</dt><dd>{birthdayDisplayLabels[info.birthdayDisplay ?? 'off']}</dd></>}
      <dt>이메일</dt><dd>{info.email || '미등록'}</dd>
      <dt>아이디</dt><dd>{info.username || '소셜 로그인 계정'}</dd>
    </dl>}
    {editing && <div>
      <BirthdayDisplayField birth={birth} calendar={birthCalendar} leap={birthLeapMonth} value={birthdayDisplay} onChange={setBirthdayDisplay} disabled={pending} />
      {birthdayDisplay !== 'off' && (anniversaries.length > 0 || birthdayEventId) && <div className={common.form}>
        <label>기존 내 생일 기념일 연결 (선택)<select value={birthdayEventId} onChange={(e) => setBirthdayEventId(e.target.value)} disabled={pending}>
          <option value="">자동 확인</option>
          {birthdayEventId && !anniversaries.some((event) => String(event.id) === birthdayEventId) && <option value={birthdayEventId}>{info?.birthdayEventTitle ?? '연결된 기념일'}</option>}
          {anniversaries.map((event) => <option key={event.id} value={event.id}>{event.title} · {event.originalDate ?? event.date}</option>)}
        </select></label>
        <p className={common.note}>이미 내 생일을 다른 이름으로 등록했다면 선택해 주세요. 달력에는 내 생일이 한 번만 보여요.</p>
      </div>}
      <p className={common.note}>음력은 1900-01-01 ~ 2050-11-18의 실제 날짜를 입력해 주세요. 나이는 출생 당시 양력 날짜로 계산해요. 생년월일을 비우면 미등록으로 저장돼요. 가입 이메일과 아이디는 변경할 수 없어요.</p>
      <div className={styles.personalInfoActions}>
        <button className={styles.personalInfoSave} type="button" onClick={save} disabled={pending} aria-busy={pending}>저장</button>
        <button className={styles.personalInfoCancel} type="button" onClick={() => { setEditing(false); setError('') }} disabled={pending}>취소</button>
      </div>
    </div>}
    {error && <p className={common.formError} role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
