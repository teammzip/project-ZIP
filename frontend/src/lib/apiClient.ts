import axios, { isAxiosError, type InternalAxiosRequestConfig } from 'axios'

const options = {
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10_000,
}
export const apiClient = axios.create(options)
export const publicAuthClient = axios.create({ ...options, withCredentials: true })

/** 백엔드 실패 응답 본문 (backend ApiErrorResponse · openapi.yaml Error). code 는 화면이 분기할 때만 옴 */
export type ApiErrorBody = { message: string; code?: string }

type Session = { key: string | null; token: string | null }
type AuthBinding = {
  getSession: () => Session
  refresh: (session: Session) => Promise<void>
  onUnauthorized: () => void
  onSuspended: (message: string) => void
}
type AuthRequest = InternalAxiosRequestConfig & { zipSession?: string; zipRetried?: boolean }

let auth: AuthBinding | undefined
let pending: { key: string; promise: Promise<void> } | undefined

export function bindAuth(binding: AuthBinding) {
  auth = binding
}

export function shouldRefreshAccessToken(token: string) {
  try {
    const payload = token.split('.')[1]
    if (!payload) return false
    const { exp } = JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/')))
    return typeof exp === 'number' && Number.isFinite(exp) && exp * 1000 <= Date.now() + 5_000
  } catch {
    return false
  }
}

function refreshSession(binding: AuthBinding, key: string, token: string) {
  if (pending?.key === key) return pending.promise
  const promise = binding.refresh({ key, token }).catch((failure: unknown) => {
    if (binding.getSession().key === key && isAxiosError<ApiErrorBody>(failure)) {
      if (failure.response?.status === 401) binding.onUnauthorized()
      if (failure.response?.status === 403 && failure.response.data?.code === 'SUSPENDED') {
        binding.onSuspended(failure.response.data.message ?? '이용이 정지된 계정이에요.')
      }
    }
    throw failure
  }).finally(() => { if (pending?.promise === promise) pending = undefined })
  pending = { key, promise }
  return promise
}

apiClient.interceptors.request.use((config: AuthRequest) => {
  const binding = auth
  const session = binding?.getSession()
  if (config.zipRetried && session?.key !== config.zipSession) throw new Error('로그인 상태가 변경됐어요.')
  if (!binding || !session?.key || !session.token) return config
  const { key, token } = session
  config.zipSession = key
  config.headers.set('Authorization', `Bearer ${token}`)
  if (!config.zipRetried && !config.signal?.aborted && shouldRefreshAccessToken(token)) {
    // Capture the session synchronously, including for writes queued behind refresh.
    const originalAdapter = config.adapter ?? apiClient.defaults.adapter
    config.adapter = async (request) => {
      request.adapter = originalAdapter
      let current = binding.getSession()
      if (current.key !== key) throw new Error('로그인 상태가 변경됐어요.')
      if (current.token === token) await refreshSession(binding, key, token)
      current = binding.getSession()
      if (current.key !== key || !current.token) throw new Error('로그인 상태가 변경됐어요.')
      if (request.signal?.aborted) throw new axios.CanceledError()
      request.headers.set('Authorization', `Bearer ${current.token}`)
      return axios.getAdapter(originalAdapter)(request)
    }
  }
  return config
}, (error) => { throw error }, { synchronous: true })

apiClient.interceptors.response.use(
  (res) => res,
  async (error: unknown) => {
    if (!auth || !isAxiosError<ApiErrorBody>(error)) throw error
    const binding = auth
    const request = error.config as AuthRequest | undefined
    const session = binding.getSession()
    if (!request || !session.key || !session.token || request.zipSession !== session.key) throw error
    const status = error.response?.status
    if (status === 403 && error.response?.data?.code === 'SUSPENDED') {
      binding.onSuspended(error.response.data.message ?? '이용이 정지된 계정이에요.')
    }
    // Spring Security rejects expired bearer tokens before the request reaches the handler.
    if (status !== 401 || !error.response?.headers['www-authenticate']) throw error
    const usedCurrentToken = request.headers.get('Authorization') === `Bearer ${session.token}`
    if (request.zipRetried) {
      if (usedCurrentToken) binding.onUnauthorized()
      throw error
    }
    if (usedCurrentToken) await refreshSession(binding, session.key, session.token)
    return apiClient.request({ ...request, zipRetried: true } as AuthRequest)
  },
)

/** POST /api/files 응답 (backend ProfileFileService.Uploaded). 프로필 사진 · 커뮤니티 · 장소 리뷰 사진이 같이 씀 */
export type UploadedFile = { id: string; name: string; type: string; size: number; url: string }

/** 사진 한 장을 올리고 서버가 준 파일 정보를 돌려줌 (multipart 필드 이름은 file). name 은 Blob 에 이름이 없을 때 */
export async function uploadFile(file: Blob, name?: string): Promise<UploadedFile> {
  const form = new FormData()
  if (name) form.append('file', file, name)
  else form.append('file', file)
  return (await apiClient.post<UploadedFile>('/files', form)).data
}

/* 에러를 화면에 보여줄 한 줄 문장으로 바꿈.
 * 백엔드는 실패 응답을 { "message": "..." } 형태로 주기로 맞추면 그 문장이 그대로 보입니다. */
export function getErrorMessage(error: unknown, fallback = '잠시 후 다시 시도해 주세요.'): string {
  if (isAxiosError<Partial<ApiErrorBody>>(error)) {
    if (error.response?.data?.message) return error.response.data.message
    if (!error.response) return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.'
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}
