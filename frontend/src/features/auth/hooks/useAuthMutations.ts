import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LEGAL_VERSION } from '@/features/legal'
import { authApi } from '../api'
import type { LoginValues, SignupValues } from '../schema'
import { useAuthStore } from '../store/authStore'
import type { ChangePasswordRequest, FindIdRequest, PasswordResetRequest, PasswordResetVerifyRequest, EmailPurpose, SocialProvider, UpdateMeRequest } from '../types'

/* 화면(컴포넌트)은 이 훅만 부르고, API·저장 방식은 몰라도 되게 합니다.
 * 반환값의 isPending(요청 중), error(실패 이유)로 버튼 비활성화·에러 문구를 처리하세요. */

export function useLogin() {
  const setAuth = useAuthStore((s) => s.setAuth)
  return useMutation({
    mutationFn: async ({ loginId, password, remember }: LoginValues) => {
      const res = await authApi.login({ loginId, password, remember })
      setAuth(res.user, res.accessToken, remember)
      return res.user
    },
  })
}

export function useSignup() {
  const setAuth = useAuthStore((s) => s.setAuth)
  return useMutation({
    mutationFn: async (v: SignupValues) => {
      const res = await authApi.signup({
        username: v.username,
        password: v.password,
        nickname: v.nickname,
        email: v.email,
        emailVerificationToken: v.emailToken,
        agreeTerms: v.agreeTerms,
        agreePrivacy: v.agreePrivacy,
        agreePolicy: v.agreePolicy,
        ageOver14: v.ageOver14,
        termsVersion: LEGAL_VERSION,
      })
      setAuth(res.user, res.accessToken, true)
      return res.user
    },
  })
}

/** 이메일 인증: send(이메일) → verify(이메일, 6자리) 가 성공하면 verificationToken 을 돌려줌 */
export function useEmailVerification(purpose: EmailPurpose) {
  const send = useMutation({ mutationFn: (email: string) => authApi.sendEmailCode(email, purpose) })
  const verify = useMutation({ mutationFn: ({ email, code }: { email: string; code: string }) => authApi.verifyEmailCode(email, code, purpose) })
  return { send, verify }
}

export function useFindId() {
  return useMutation({ mutationFn: (req: FindIdRequest) => authApi.findId(req) })
}

/** 비밀번호 찾기: verify(아이디 + 이메일 인증) → reset(재설정 토큰 + 새 비밀번호) */
export function usePasswordReset() {
  const verify = useMutation({ mutationFn: (req: PasswordResetVerifyRequest) => authApi.verifyPasswordReset(req) })
  const reset = useMutation({ mutationFn: (req: PasswordResetRequest) => authApi.resetPassword(req) })
  return { verify, reset }
}

export function useChangePassword() {
  return useMutation({ mutationFn: (req: ChangePasswordRequest) => authApi.changePassword(req) })
}

export function useSocialLogin() {
  const setAuth = useAuthStore((s) => s.setAuth)
  return useMutation({
    mutationFn: async (provider: SocialProvider) => {
      const res = await authApi.startSocialLogin(provider)
      if (res) setAuth(res.user, res.accessToken, true) // 실제 API 는 페이지를 이동하므로 여기까지 안 옴
      return res?.user ?? null
    },
  })
}

export function useUpdateMe() {
  const updateUser = useAuthStore((s) => s.updateUser)
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (req: UpdateMeRequest) => {
      const sessionKey = useAuthStore.getState().sessionKey
      const before = useAuthStore.getState().user?.nickname
      const user = await authApi.updateMe(req)
      if (useAuthStore.getState().sessionKey !== sessionKey) throw new Error('로그인 상태가 바뀌었어요. 다시 시도해 주세요.')
      updateUser({ ...user, firstLogin: useAuthStore.getState().user?.firstLogin ?? user.firstLogin })
      // 커뮤니티 글 · 댓글의 닉네임은 서버가 회원 정보에서 읽어요 → 바꾸면 받아 둔 목록 · 글을 다시 받아 새 닉네임으로
      if (user.nickname !== before) void client.invalidateQueries({ queryKey: ['community'] })
      return user
    },
  })
}

/** 회원 탈퇴: 서버 계정 삭제. 성공 후 로그아웃·이 기기 데이터 삭제는 쓰는 쪽(onSuccess)에서 처리 */
export function useWithdraw() {
  return useMutation({ mutationFn: () => authApi.withdraw() })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const sessionKey = useAuthStore.getState().sessionKey
      await authApi.logout().catch(() => {}) // 서버 로그아웃이 실패해도 화면에서는 로그아웃
      const current = useAuthStore.getState()
      if (current.sessionKey && current.sessionKey !== sessionKey) return
      current.clearAuth()
      queryClient.clear() // 이전 사용자의 데이터가 남지 않게
    },
  })
}
