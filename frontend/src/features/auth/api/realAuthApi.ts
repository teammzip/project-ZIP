import { apiClient, publicAuthClient } from '@/lib/apiClient'
import type {
  AuthApi, AuthResponse, EmailSendRequest, EmailVerifyRequest, FindIdResponse, PasswordResetVerifyResponse, User,
  VerificationTokenResponse,
} from '../types'

/* 실제 백엔드 API. 주소(엔드포인트)는 백엔드와 정한 뒤 여기만 고치면 됩니다. */
export const realAuthApi: AuthApi = {
  async login(req) {
    // 로그인이 몰리면 서버가 차례를 최대 10초 기다렸다가 처리해서 기본 10초보다 길게 기다려요.
    const { data } = await publicAuthClient.post<AuthResponse>('/auth/login', req, { timeout: 30_000 })
    return data
  },

  async signup(req) {
    const { data } = await publicAuthClient.post<AuthResponse>('/auth/signup', req)
    return data
  },

  async sendEmailCode(email, purpose) {
    const body: EmailSendRequest = { email, purpose }
    await publicAuthClient.post('/auth/email/send', body)
  },

  async verifyEmailCode(email, code, purpose) {
    const body: EmailVerifyRequest = { email, code, purpose }
    const { data } = await publicAuthClient.post<VerificationTokenResponse>('/auth/email/verify', body)
    return data
  },

  async findId(req) {
    const { data } = await publicAuthClient.post<FindIdResponse>('/auth/find-id', req)
    return data
  },

  async verifyPasswordReset(req) {
    const { data } = await publicAuthClient.post<PasswordResetVerifyResponse>('/auth/password-reset/verify', req)
    return data
  },

  async resetPassword(req) {
    await publicAuthClient.post('/auth/password-reset', req)
  },

  async changePassword(req) {
    await apiClient.patch('/auth/me/password', req)
  },

  async me() {
    const { data } = await apiClient.get<User>('/auth/me')
    return data
  },

  async logout() {
    await apiClient.post('/auth/logout', undefined, { withCredentials: true })
  },

  async startSocialLogin(provider) {
    // 백엔드가 소셜 로그인 후 /oauth/callback#token=... 으로 돌려보내 주면 OAuthCallbackPage 가 마무리합니다.
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    window.location.href = `${base}/oauth2/authorization/${provider}`
  },

  async updateMe(req) {
    const { data } = await apiClient.patch<User>('/auth/me', req)
    return data
  },

  async withdraw() {
    await apiClient.delete('/auth/me')
  },
}
