import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Card, Modal } from '@/components/ui'
import { deleteAllConversations, useChatStore } from '@/features/ai'
import { LoginBadge, LoginMethod, PasswordChangeForm, useAuthStore, useLogout, useUpdateMe, useWithdraw } from '@/features/auth'
import { useCommunityStore, useMyPostCount, useReportStore } from '@/features/community'
import { LegalLinks } from '@/features/legal'
import { BudgetSummaryCard, LifeInfoForm, LifeStats, NotiSwitch, NotiTypeSettings, PersonalInfoCard, RegionVerifyDialog, SalaryInfo, useLifeStore, useLifeSummary, useSalarySummary, useRegionVerify, verifyExpiry, withoutCalendarSync } from '@/features/life'
import { useMapStore } from '@/features/map'
import { useMemoStore, withoutMemoSync } from '@/features/memo'
import { SanctionHistoryDialog, useMySanctions } from '@/features/moderation'
import { useLoanStore } from '@/features/loan'
import { useHousingContract } from '@/features/onboarding/useHousingContract'
import { createProfilePatch, ProfileEditor, ProfileHero, useProfileStore } from '@/features/profile'
import { canStore } from '@/features/profile/store'
import { isMockApi } from '@/features/auth/api'
import { getErrorMessage } from '@/lib/apiClient'
import { remove } from '@/lib/storage'
import common from '@/styles/common.module.css'
import styles from './SettingsPage.module.css'

/** 이 기기에 저장된 앱 기록(일정·가계부·알림·커뮤니티 글·AI 대화·메모·프로필·설정)을 처음 상태로 */
function resetLocalAppData() {
  useLoanStore.getState().resetCurrentUser()
  withoutCalendarSync(() => useLifeStore.getState().reset()) // 이 기기 사본만 비움 (서버 일정은 지우지 않고 다시 받음)
  useCommunityStore.getState().reset()
  useReportStore.getState().reset()
  useChatStore.getState().reset()
  withoutMemoSync(() => useMemoStore.getState().reset()) // 이 기기 사본만 비움 (서버 메모는 지우지 않고 다시 받음)
  useProfileStore.getState().reset()
  useMapStore.getState().resetAll()
}

const TILES = [
  { to: '/my/calendar', ico: '📅', label: '일정' },
  { to: '/my/budget', ico: '💰', label: '가계부' },
  { to: '/my/memo', ico: '📝', label: '메모' },
  { to: '/community', ico: '💬', label: '동네 이야기' },
]

type Sheet = 'profile' | 'personal' | 'life' | 'verify' | 'password' | 'sanctions' | 'reset' | 'withdraw' | null

/* 내 정보
 * - PC(1100px 이상): 왼쪽 = 프로필 · 수입·지출 카드 / 오른쪽 = 이번 달 요약 · 바로 가기 · 계정·설정
 * - 모바일: 위에서부터 한 줄로
 * 프로필 편집 · 동네 인증 · 생활 정보 · 비밀번호 변경은 창으로 열고, 로그아웃 · 초기화 · 탈퇴는 카드 밖 맨 아래 작은 글씨 */
export function SettingsPage() {
  const { isMonthly } = useHousingContract()
  const user = useAuthStore((s) => s.user)
  const { region, verified, left } = useRegionVerify()
  const expiry = verifyExpiry(verified, left)
  const postCount = useMyPostCount()
  const lifeSummary = useLifeSummary()
  const salarySummary = useSalarySummary()
  const updateMe = useUpdateMe()
  const logout = useLogout()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const salaryOpen = searchParams.get('section') === 'income'
  const editSalary = searchParams.get('edit') === 'income'
  const setSalaryOpen = (open: boolean) => {
    const next = new URLSearchParams(searchParams)
    if (open) {
      next.set('section', 'income')
      next.delete('sheet') // 내 집 정보 창(?sheet=home)에서 넘어올 때 그 창은 닫기
    } else {
      next.delete('section')
      if (editSalary) next.delete('edit')
    }
    setSearchParams(next, { replace: true })
  }
  // 알림(경고 · 운영 조치)에서 /my/settings?sheet=sanctions 로 들어오면 내역 창을 바로 열어요
  const sanctionsOpen = sheet === 'sanctions' || searchParams.get('sheet') === 'sanctions'
  // 가계부 월세 · 관리비의 "내 집 정보에서 수정" 링크는 /my/settings?sheet=home 으로 와서 내 집 정보 창을 바로 열어요
  const homeOpen = sheet === 'life' || searchParams.get('sheet') === 'home'
  const personalOpen = sheet === 'personal' || searchParams.get('sheet') === 'personal'
  const closeSheetParam = () => {
    setSheet(null)
    if (!searchParams.has('sheet')) return
    const next = new URLSearchParams(searchParams)
    next.delete('sheet')
    setSearchParams(next, { replace: true })
  }
  const closeSanctions = closeSheetParam
  const [toast, setToast] = useState('')
  const [notiOpen, setNotiOpen] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')
  const name = user?.nickname ?? '자취생'
  // 받은 경고 · 정지가 있으면 계정 · 설정에 내역 줄을 보여 줌
  const sanctions = useMySanctions(user?.nickname)
  const close = () => setSheet(null)
  const openHome = () => setSheet('life')
  const closeHome = closeSheetParam
  const notify = (text: string) => {
    setToast(text)
    setTimeout(() => setToast((t) => (t === text ? '' : t)), 1800)
  }
  const closeReset = () => {
    if (resetting) return
    setResetError('')
    close()
  }
  const resetData = async () => {
    if (resetting) return
    const session = useAuthStore.getState().sessionKey
    setResetting(true)
    setResetError('')
    try {
      await deleteAllConversations()
      if (useAuthStore.getState().sessionKey !== session) return
      resetLocalAppData()
      close()
      notify('처음 상태로 되돌렸어요.')
    } catch (error) {
      setResetError(getErrorMessage(error, '데이터를 초기화하지 못했어요. 다시 시도해 주세요.'))
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.side}>
        <ProfileHero name={name} region={region} regionVerified={verified} badge={<LoginBadge />} onEdit={() => setSheet('profile')} />
        <BudgetSummaryCard />
      </div>

      <div className={styles.main}>
        <LifeStats postCount={postCount} />

        <Card title="나의 자취 관리">
          <div className={styles.tiles}>
            {TILES.map((t) => (
              <Link key={t.to} to={t.to} className={styles.tile}>
                <span aria-hidden="true">{t.ico}</span>
                {t.label}
              </Link>
            ))}
          </div>
        </Card>

        <Card title="계정 · 설정">
          <ul className={styles.list}>
            <li>
              <LoginMethod />
            </li>
            {user?.provider === 'email' && (
              <li>
                <button type="button" className={styles.row} onClick={() => setSheet('password')}>
                  <span className={styles.ico}>🔒</span>
                  <span className={styles.grow}>비밀번호 변경</span>
                  <i className={styles.chev} aria-hidden="true" />
                </button>
              </li>
            )}
            <li>
              <button type="button" className={styles.row} onClick={() => setSheet('personal')}>
                <span className={styles.ico}>👤</span>
                <span className={styles.grow}>
                  내 정보<small>이름 · 생년월일 · 나이 · 계정 정보</small>
                </span>
                <i className={styles.chev} aria-hidden="true" />
              </button>
            </li>
            <li>
              <button type="button" className={styles.row} onClick={() => openHome()}>
                <span className={styles.ico}>🏠</span>
                <span className={styles.grow}>
                  내 집 정보<small>{lifeSummary}</small>
                </span>
                <i className={styles.chev} aria-hidden="true" />
              </button>
            </li>
            <li>
              <button type="button" className={styles.row} onClick={() => setSheet('verify')}>
                <span className={styles.ico}>📍</span>
                <span className={styles.grow}>동네 인증<small>{region || '우리 동네를 먼저 정해 주세요'} · {verified ? `인증 유효기간 ${left}일 남음` : '인증하면 동네생활에 글을 쓸 수 있어요'}</small></span>
                {expiry?.soon ? <span className={styles.warnTag}>만료 {expiry.label}</span> : verified ? <span className={styles.okTag}>인증 완료</span> : <span className={styles.needTag}>인증하기</span>}
              </button>
            </li>
            <li>
              <button type="button" className={styles.row} onClick={() => setSalaryOpen(true)}>
                <span className={styles.ico}>💵</span>
                <span className={styles.grow}>수입 정보<small>{salarySummary}</small></span>
                <i className={styles.chev} aria-hidden="true" />
              </button>
            </li>
            <li>
              {/* 줄을 누르면 종류별 알림 목록이 펼쳐지고, 오른쪽 스위치는 전체 켜기 · 끄기 */}
              <div className={styles.row}>
                <button type="button" className={styles.expand} aria-expanded={notiOpen} aria-controls="noti-types" onClick={() => setNotiOpen((open) => !open)}>
                  <span className={styles.ico}>🔔</span>
                  <span className={styles.grow}>
                    알림 받기<small>{notiOpen ? '받을 알림을 종류별로 골라요 · 오른쪽 스위치는 전체' : isMonthly ? '일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 안내 — 눌러서 종류별로 고르기' : '일정 · 댓글 · 공지 · 문의 답변 · 운영 안내 — 눌러서 종류별로 고르기'}</small>
                  </span>
                  <i className={notiOpen ? `${styles.chev} ${styles.chevOpen}` : styles.chev} aria-hidden="true" />
                </button>
                <NotiSwitch
                  onChange={(on) => notify(on ? '알림을 켰어요.' : '알림을 껐어요.')}
                  onError={(message) => notify(`알림 설정을 저장하지 못해 원래대로 돌렸어요. ${message}`)}
                />
              </div>
              {notiOpen && (
                <div id="noti-types">
                  <NotiTypeSettings
                    isMonthly={isMonthly}
                    onChange={(label, on) => notify(`${label} 알림을 ${on ? '켰어요' : '껐어요'}.`)}
                    onError={(message) => notify(`알림 설정을 저장하지 못해 원래대로 돌렸어요. ${message}`)}
                  />
                </div>
              )}
            </li>
            {sanctions && (
              <li>
                <button type="button" className={styles.row} onClick={() => setSheet('sanctions')}>
                  <span className={styles.ico}>⚠️</span>
                  <span className={styles.grow}>
                    받은 경고 · 정지 내역<small>경고 {sanctions.warns}회 · 정지 {sanctions.bans}회</small>
                  </span>
                  <i className={styles.chev} aria-hidden="true" />
                </button>
              </li>
            )}
          </ul>
          {updateMe.isError && <p className={styles.error}>{getErrorMessage(updateMe.error)}</p>}
        </Card>

        <Card title="고객센터">
          <Link to="/my/settings/notices" className={styles.row}>
            <span className={styles.ico}>📢</span>
            <span className={styles.grow}>공지사항<small>서비스 안내와 소식을 확인할 수 있어요.</small></span>
            <i className={styles.chev} aria-hidden="true" />
          </Link>
          <Link to="/my/settings/support" className={styles.row}>
            <span className={styles.ico}>🎧</span>
            <span className={styles.grow}>문의하기 · 내 문의 내역<small>문의 내용과 답변을 확인할 수 있어요.</small></span>
            <i className={styles.chev} aria-hidden="true" />
          </Link>
        </Card>

        {/* 카드 밖 맨 아래 작은 글씨 */}
        <div className={styles.bottom}>
          <div className={styles.foot}>
            <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
              로그아웃
            </button>
            <button type="button" onClick={() => setSheet('reset')}>
              데이터 초기화
            </button>
            <button type="button" className={styles.danger} onClick={() => setSheet('withdraw')}>
              회원 탈퇴
            </button>
          </div>
          <LegalLinks className={styles.legal} />
        </div>
      </div>

      <ProfileEditor open={sheet === 'profile'} onClose={close} name={name} onSaveProfile={async (nickname, look) => {
        if (isMockApi) {
          if (!canStore(look)) throw new Error('저장 공간이 부족해요. 더 작은 사진을 골라 주세요.')
          if (nickname !== name) await updateMe.mutateAsync({ nickname })
          useProfileStore.getState().save(look)
        } else {
          const sessionKey = useAuthStore.getState().sessionKey
          const patch = await createProfilePatch(nickname, look, sessionKey)
          if (!sessionKey || useAuthStore.getState().sessionKey !== sessionKey) throw new Error('로그인 상태가 바뀌었어요. 다시 시도해 주세요.')
          await updateMe.mutateAsync(patch)
        }
      }} onSaved={() => notify('프로필을 바꿨어요.')} />

      <Modal open={personalOpen} onClose={closeSheetParam} title="내 정보">
        {personalOpen && <PersonalInfoCard />}
      </Modal>

      <Modal open={salaryOpen} onClose={() => setSalaryOpen(false)} title="수입 정보">
        {salaryOpen && <SalaryInfo key={String(editSalary)} startEditing={editSalary} onOpenHome={() => { setSalaryOpen(false); openHome() }} />}
      </Modal>

      <Modal open={homeOpen} onClose={closeHome} title="내 집 정보">
        <h3 className={styles.sheetTitle}>내 집 정보</h3>
        <LifeInfoForm
          onSaved={() => {
            closeHome()
            notify('저장됐어요.')
          }}
        />
        {/* 내 집 정보 ↔ 수입 정보를 서로 오갈 수 있게 (월급 받는 날 계산에 내 집 주소의 시간대를 씀) */}
        <p className={common.note}>
          월급 · 연봉은 <button type="button" className={common.link} onClick={() => { closeHome(); setSalaryOpen(true) }}>수입 정보 ›</button>에서 바꿔요.
        </p>
      </Modal>

      <SanctionHistoryDialog nick={user?.nickname} open={sanctionsOpen} onClose={closeSanctions} />


      <RegionVerifyDialog open={sheet === 'verify'} onClose={close} onVerified={() => notify('동네 인증을 마쳤어요.')} />

      <Modal open={sheet === 'password'} onClose={close} title="비밀번호 변경">
        <h3 className={styles.sheetTitle}>비밀번호 변경</h3>
        <PasswordChangeForm />
      </Modal>

      <Modal open={sheet === 'reset'} onClose={closeReset} title="데이터 초기화">
        <div className={styles.dialog}>
          <h3>데이터를 초기화할까요?</h3>
          <p>이 기기에 저장된 앱 기록을 처음 상태로 되돌려요.</p>
          {!isMockApi && <p>서버의 AI 대화도 모두 삭제돼요. 삭제한 대화는 다른 기기에서도 볼 수 없어요.</p>}
          {resetError && <p role="alert" className={styles.error}>{resetError}</p>}
          <div className={styles.dialogActions}>
            <Button variant="line" disabled={resetting} onClick={closeReset}>
              취소
            </Button>
            <Button variant="danger" loading={resetting} onClick={() => void resetData()}>
              초기화하기
            </Button>
          </div>
        </div>
      </Modal>

      <WithdrawDialog open={sheet === 'withdraw'} onClose={close} />

      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

/** 회원 탈퇴 확인 창: 동의에 체크해야 "탈퇴하기"가 눌림. 끝나면 닫을 수 없고 처음 화면으로만 갈 수 있음 */
function WithdrawDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const withdraw = useWithdraw()
  const [agree, setAgree] = useState(false)
  const done = withdraw.isSuccess

  const confirm = () =>
    withdraw.mutate(undefined, {
      onSuccess: () => {
        resetLocalAppData()
        useLifeStore.persist.clearStorage()
        useMemoStore.persist.clearStorage()
        useChatStore.persist.clearStorage()
        for (const key of ['zip-life', 'zip-posts', 'zip-reports', 'zip-ai-chat', 'zip-memos', 'zip-profile', 'zip-map']) remove(key)
      },
    })
  const finish = () => {
    clearAuth()
    navigate('/start', { replace: true })
  }
  const close = () => {
    setAgree(false)
    withdraw.reset()
    onClose()
  }

  return (
    <Modal open={open} onClose={close} title={done ? '탈퇴 완료' : '회원 탈퇴 확인'} dismissible={!done}>
      <div className={styles.dialog}>
        <h3>{done ? '탈퇴가 완료됐어요' : '정말 탈퇴할까요?'}</h3>
        <p>
          {done
            ? '이용해 주셔서 감사합니다. 저장된 정보를 모두 삭제했어요. 언제든 다시 가입할 수 있어요.'
            : '탈퇴하면 계정과 이 기기에 저장된 일정, 가계부(수입·지출), 알림 상태, 커뮤니티 글, AI 대화, 메모, 프로필, 설정이 모두 삭제되고 되돌릴 수 없어요.'}
        </p>
        {!done && (
          <label className={styles.agree}>
            <input type="checkbox" className={common.checkbox} checked={agree} onChange={(e) => setAgree(e.target.checked)} />위 내용을 확인했고, 탈퇴에 동의해요
          </label>
        )}
        {withdraw.isError && <p className={styles.error}>{getErrorMessage(withdraw.error)}</p>}
        <div className={styles.dialogActions}>
          {done ? (
            <Button onClick={finish}>처음 화면으로</Button>
          ) : (
            <>
              <Button variant="line" onClick={close}>
                취소
              </Button>
              <Button className={styles.solidDanger} disabled={!agree} loading={withdraw.isPending} onClick={confirm}>
                탈퇴하기
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
