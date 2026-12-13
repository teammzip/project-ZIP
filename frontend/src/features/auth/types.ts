import type { BirthdayDisplay } from '@/lib/birthCalendar'

/* 인증 관련 타입. 백엔드와 요청/응답 모양을 맞출 때 이 파일을 기준으로 이야기하면 됩니다. */

export type SocialProvider = 'kakao' | 'google' | 'naver'

/** 내 정보. 서버의 users 표 한 줄 (DB 의 BIGINT id 는 API 에서 문자열로 줌) */
export type User = {
  id: string
  /** 로그인 아이디 (6~16자 영문 소문자·숫자). 소셜 가입자는 없을 수 있음 */
  username?: string
  /** 가입 화면에서는 인증을 거쳐 받음. 소셜 로그인은 제공 안 하면 비어 있을 수 있음 */
  email?: string | null
  nickname: string
  birth?: string | null
  birthCalendar?: 'solar' | 'lunar'
  birthLeapMonth?: boolean
  birthdayDisplay?: BirthdayDisplay
  birthdayEventId?: string
  address: string
  /** 사는 동네 (DB users.region_id → regions). name 은 구 이름, fullName 은 시 · 도를 붙인 이름("서울특별시 중구"). 주소에서 동네를 못 찾으면 없음 */
  region?: { id: string; name: string; fullName?: string } | null
  /** 가입 경로 (DB users.signup_provider 의 소문자) */
  provider: 'email' | SocialProvider
  /** 권한. ADMIN 만 관리자 화면(/admin)에 들어갈 수 있음 (DB users.role) */
  role?: 'USER' | 'ADMIN'
  /** 이용 상태 (DB users.status). 정지된 계정은 로그인 자체가 막히므로 보통 ACTIVE */
  status?: 'ACTIVE' | 'SUSPENDED'
  /** 약관·개인정보 수집에 동의한 시각 (ISO). 소셜 로그인으로 처음 들어온 사람은 null → 동의 화면(/welcome)으로 보냄 */
  agreedAt?: string | null
  /** 가입 후 처음 로그인이면 true → 앱이 "우리 집 설문" 창을 한 번 띄움. 서버는 users.last_login_at 이 NULL 이었는지로 판단 */
  firstLogin?: boolean
  bio?: string | null
  avatarFileId?: string | null
  avatarUrl?: string | null
  avatarEmoji?: string | null
  avatarColor?: string | null
  /** 서버 모드: 받은 경고 · 정지 횟수 (해제 · 만료돼도 남음) */
  warnCount?: number
  banCount?: number
  /** 서버 모드: 아직 확인하지 않은 경고 → 앱에 들어올 때 경고 안내 창 */
  unseenWarnings?: Array<{ id: string; reason: string; at: string }>
  /** 서버 모드: 동네 인증 시각 (30일 지났거나 동네가 바뀌었으면 null) */
  regionVerifiedAt?: string | null
  /** 정지 정보 (서버는 정지 중이면 로그인 자체를 막아서 늘 null) */
  suspension?: { until: string | null; permanent: boolean; reason: string; count: number } | null
}

/** POST /auth/login — loginId 는 아이디 또는 이메일 */
export type LoginRequest = {
  loginId: string
  password: string
  /** "로그인 유지" 체크 (DB auth_sessions.remember). 켜면 세션 만료가 길어짐 */
  remember?: boolean
}

/** 가입 약관 동의 (모두 필수) */
export type ConsentRequest = {
  agreeTerms: boolean
  agreePrivacy: boolean
  agreePolicy: boolean
  ageOver14: boolean
  /** 동의한 약관 버전 (features/legal 의 LEGAL_VERSION) */
  termsVersion: string
}

/** POST /auth/signup */
export type SignupRequest = ConsentRequest & {
  username: string
  password: string
  nickname: string
  email: string
  /** 이메일 인증을 마치고 받은 값 (POST /auth/email/verify 응답) */
  emailVerificationToken: string
  /** 선택 — 집 주소는 가입 뒤 주거 설문에서 받아요 */
  address?: string
}

type ProfileUpdateFields = {
  nickname?: string
  bio?: string | null
  avatarFileId?: string | null
  avatarEmoji?: string | null
  avatarColor?: string | null
}

type NoFields<Keys extends PropertyKey> = { [Key in Keys]?: never }

export type ProfileUpdateRequest = {
  [Key in keyof ProfileUpdateFields]-?: Required<Pick<ProfileUpdateFields, Key>> & ProfileUpdateFields
}[keyof ProfileUpdateFields] & NoFields<keyof ConsentRequest | 'address'>

type AccountUpdateFields = { nickname?: string | null } & NoFields<Exclude<keyof ProfileUpdateFields, 'nickname'>>
type MemberAddressUpdateRequest = AccountUpdateFields & { address: string } & NoFields<keyof ConsentRequest>
type SocialConsentUpdateRequest = AccountUpdateFields & { address?: string | null }
  & Record<Exclude<keyof ConsentRequest, 'termsVersion'>, true> & Pick<ConsentRequest, 'termsVersion'>

/** PATCH /auth/me — 프로필 수정, 회원 주소 변경, 소셜 첫 동의 중 하나 */
export type UpdateMeRequest = ProfileUpdateRequest | MemberAddressUpdateRequest | SocialConsentUpdateRequest

/** 이메일 인증 목적 (DB email_verifications.purpose 와 같음) */
export type EmailPurpose = 'SIGNUP' | 'FIND_ID' | 'RESET_PASSWORD'
/** POST /auth/email/send — 인증번호 메일 보내기 */
export type EmailSendRequest = { email: string; purpose: EmailPurpose }
/** POST /auth/email/verify — 메일로 받은 인증번호 확인 */
export type EmailVerifyRequest = EmailSendRequest & { code: string }

/** POST /auth/find-id — 닉네임 + 이메일 인증 */
export type FindIdRequest = { nickname: string; email: string; emailVerificationToken: string }
export type FindIdResponse = { username: string }
/** POST /auth/email/verify 응답 — 한 번만 쓰는 인증 토큰 (가입·아이디 찾기·재설정 요청에 함께 보냄) */
export type VerificationTokenResponse = { verificationToken: string }
/** POST /auth/password-reset/verify 응답 — 15분 안에 한 번만 쓰는 재설정 토큰 */
export type PasswordResetVerifyResponse = { resetToken: string }
/** POST /auth/refresh 응답. 새 refresh 쿠키는 Set-Cookie로만 옴 */
export type AccessTokenResponse = { accessToken: string }

/** POST /auth/password-reset/verify — 아이디 + 이메일 인증이 맞으면 재설정 토큰을 줌 */
export type PasswordResetVerifyRequest = { username: string; email: string; emailVerificationToken: string }
/** POST /auth/password-reset — 재설정 토큰으로 새 비밀번호 저장 (토큰은 한 번만 쓸 수 있음) */
export type PasswordResetRequest = { resetToken: string; newPassword: string }

/** PATCH /auth/me/password — 내 정보에서 비밀번호 변경 */
export type ChangePasswordRequest = { currentPassword: string; newPassword: string }

/** 로그인·회원가입 성공 응답 */
export type AuthResponse = {
  accessToken: string
  user: User
}

/** 실제 API 와 가짜(mock) API 가 똑같이 지켜야 하는 약속 */
export interface AuthApi {
  /** 가짜 API 모드 전용: 첫 주거 설문을 저장하거나 건너뛰면 그 계정을 "처음 로그인 아님"으로 저장. 서버 모드는 PUT /me/housing-onboarding 이 같은 일을 해서 없음 */
  finishOnboarding?(): Promise<void>
  login(req: LoginRequest): Promise<AuthResponse>
  signup(req: SignupRequest): Promise<AuthResponse>
  /** POST /auth/email/send — 이메일로 인증번호 보내기 */
  sendEmailCode(email: string, purpose: EmailPurpose): Promise<void>
  /** POST /auth/email/verify — 인증번호 확인. 맞으면 다음 요청에 함께 보낼 값을 줌 */
  verifyEmailCode(email: string, code: string, purpose: EmailPurpose): Promise<VerificationTokenResponse>
  findId(req: FindIdRequest): Promise<FindIdResponse>
  verifyPasswordReset(req: PasswordResetVerifyRequest): Promise<PasswordResetVerifyResponse>
  resetPassword(req: PasswordResetRequest): Promise<void>
  changePassword(req: ChangePasswordRequest): Promise<void>
  /** GET /auth/me — 토큰으로 내 정보 조회 (소셜 로그인 콜백에서 사용) */
  me(): Promise<User>
  logout(): Promise<void>
  /** 소셜 로그인 시작. 실제 API 는 소셜 로그인 페이지로 이동하므로 값을 돌려주지 않음 */
  startSocialLogin(provider: SocialProvider): Promise<AuthResponse | void>
  /** PATCH /auth/me — 내 정보 수정 */
  updateMe(req: UpdateMeRequest): Promise<User>
  /** DELETE /auth/me — 회원 탈퇴 (서버에 저장된 내 정보 삭제) */
  withdraw(): Promise<void>
}
