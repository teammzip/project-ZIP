import axios from 'axios'
import { isMockApi } from '@/features/auth/api'
import type { RegisteredBill } from '@/features/documents/api'
import { apiClient, type ApiErrorBody } from '@/lib/apiClient'
import type { ChatMsg, SavedSpendCard, SpendCard } from './store'
import type { TopicSuggestion } from './topics'

/** AI 질문 응답을 기다리는 시간. 서버의 Gemini 응답 제한(30초)보다 길게 (고지서 사진 요청과 같은 45초) */
export const AI_REPLY_TIMEOUT = 45_000

/* AI 대화 서버 API (frontend/API.md 8장, DB: ai_conversations · ai_messages).
 * 브라우저는 우리 서버에만 묻고 Gemini 키는 서버에만 있어요. */
export type EntryPoint = 'HOME_MODAL' | 'AI_PAGE'
type CreateConversationRequest = { entryPoint: EntryPoint; topic?: string | null }
type CreateConversationResponse = { id: string }
/** POST 메시지 응답 중 화면이 쓰는 답변 글 (카드는 대화 다시 읽기로 받음) */
type AiReplyResponse = { reply?: { text: string } }
type ConversationListParams = { entryPoint?: EntryPoint }
export type AiAnswer = { text: string; kind: 'reply' | 'gemini-quota' | 'unavailable' }

type SavedSpendData = Pick<SpendCard, 'month' | 'total'> & Partial<Omit<SpendCard, 'month' | 'total'>>
type SavedBillReference = Pick<RegisteredBill, 'id'> & Partial<Pick<RegisteredBill, 'month'>>
type RegisteredBillCard = { type: 'LINK'; data: { to: '/my/budget/expense'; bill: SavedBillReference } }
type JsonValue = null | string | number | boolean | JsonValue[] | { [key: string]: JsonValue }
type SavedCard =
  | { type: 'SPEND_SUMMARY'; data: SavedSpendData }
  | { type: 'LINK'; data: { to: '/ai' } & TopicSuggestion }
  | { type: 'LINK'; data: { to: '/map'; nearbyKeyword: string } }
  | { type: 'LINK'; data: { to: string; label?: string } }
  | RegisteredBillCard
  | { type: string; data: JsonValue } // Older stored cards may have other fields or shapes.

type ServerMessage = {
  id: string
  role: 'USER' | 'ASSISTANT'
  text: string
  createdAt: string
  card?: SavedCard
}

type ServerMessagePage = { messages: ServerMessage[]; nextBeforeId: string | null }
type SavedMessage = ChatMsg & { id: string }
export type ConversationPage = { msgs: SavedMessage[]; nextBeforeId: string | null }

export type BillPhotoRequest = {
  month: string
  timeZone: string
  question?: string
  photo: File
}

export type BillPhotoResponse = {
  draftId: string
  preview: { name: string; tag: string; amount: number; dueDate: string }
  reply: ServerMessage
}

export type BillPhotoDecisionRequest = { register: boolean }

export type BillPhotoDecisionResponse = {
  registered: boolean
  reply: Omit<ServerMessage, 'card'> & { card?: RegisteredBillCard }
}

export async function readBillPhoto(conversationId: string, { month, timeZone, question, photo }: BillPhotoRequest): Promise<BillPhotoResponse> {
  const body = new FormData()
  body.append('photo', photo)
  if (question !== undefined) body.append('question', question)
  const { data } = await apiClient.post<BillPhotoResponse>(`/ai/conversations/${conversationId}/bill-photo`, body, {
    params: { month, timeZone },
    timeout: AI_REPLY_TIMEOUT,
  })
  return data
}

type ExchangeCard =
  | { type: 'SPEND_SUMMARY'; data: SpendCard }
  | { type: 'LINK'; data: { to: '/ai' } & TopicSuggestion }
  | { type: 'LINK'; data: { to: '/map'; nearbyKeyword: string } }

type ExchangeRequest = { text: string; reply: string; card?: ExchangeCard | null }

function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isSpendRow(value: unknown): value is [string, number] {
  return Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && isAmount(value[1])
}

function cardObject(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as Record<string, unknown>
}

function readSpendCard(value: unknown): SavedSpendCard | undefined {
  const data = cardObject(value)
  if (!data) return
  const { month, total, fixed, income, prevTotal, rows = [], top = null } = data
  if (!isAmount(month) || month < 1 || month > 12 || !isAmount(total)) return
  if (!Array.isArray(rows) || !rows.every(isSpendRow)) return
  return {
    month, total, rows, top: isSpendRow(top) ? top : null,
    fixed: isAmount(fixed) ? fixed : undefined,
    income: isAmount(income) ? income : undefined,
    prevTotal: isAmount(prevTotal) ? prevTotal : undefined,
  }
}

const toMsg = (m: ServerMessage): SavedMessage => {
  const link = m.card?.type === 'LINK' ? cardObject(m.card.data) : undefined
  const bill = link?.to === '/my/budget/expense' ? cardObject(link.bill) : undefined
  const card = m.card?.type === 'SPEND_SUMMARY' ? readSpendCard(m.card.data) : undefined
  return {
    id: m.id,
    role: m.role === 'USER' ? 'user' : 'bot',
    text: m.text,
    ...(card ? { card } : {}),
    ...(typeof bill?.id === 'string' ? {
      billRegistered: true,
      ...(typeof bill.month === 'string' ? { reportBill: { id: bill.id, month: bill.month } } : {}),
    } : {}),
    ...(link?.to === '/ai' && typeof link.topicId === 'string' && typeof link.keyword === 'string'
      ? { suggestion: { topicId: link.topicId, keyword: link.keyword } }
      : {}),
    ...(link?.to === '/map' && typeof link.nearbyKeyword === 'string' ? { nearbyKeyword: link.nearbyKeyword } : {}),
  }
}

/** 새 대화방을 만들고 id 를 돌려줌 */
export async function createConversation(entryPoint: EntryPoint, topic?: string | null): Promise<string | null> {
  if (isMockApi) return null
  try {
    const request: CreateConversationRequest = { entryPoint, topic: topic ?? null }
    const { data } = await apiClient.post<CreateConversationResponse>('/ai/conversations', request)
    return data.id
  } catch {
    return null
  }
}

/** 가장 최근 대화방과 최근 말풍선 한 페이지 (없으면 null) */
export async function loadLatestConversation(entryPoint: EntryPoint): Promise<{ id: string; msgs: ChatMsg[] } | null> {
  if (isMockApi) return null
  try {
    const [latest] = await readConversations({ entryPoint })
    if (!latest) return null
    const { msgs } = await loadConversation(latest.id)
    return { id: latest.id, msgs }
  } catch {
    return null
  }
}

const AI_UNREACHABLE: AiAnswer = { text: 'AI 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.', kind: 'unavailable' }

/** 서버의 AI 에게 묻기. 질문과 답이 대화방에 저장됨.
 * null 은 모의 API 모드에서만 돌려줘서 데모 답변을 씀. 서버 모드에서 서버에 닿지 못하면(서버 꺼짐 · 대화방을 못 만듦 · 빈 답)
 * 데모 답변으로 바꾸지 않고 연결 실패 안내를 돌려줌 (실제 AI 답처럼 보이는 가짜 답을 막기 위해) */
export async function askAi(conversationId: string | null, text: string, topic?: string, photo?: File): Promise<AiAnswer | null> {
  if (!text?.trim() && !photo) return { text: '질문을 입력해 주세요.', kind: 'unavailable' }
  if (isMockApi) return photo ? { text: '사진 분석은 서버에 연결했을 때 사용할 수 있어요.', kind: 'unavailable' } : null
  if (!conversationId) return AI_UNREACHABLE
  try {
    const path = `/ai/conversations/${conversationId}/messages`
    let body: { text: string; topic?: string } | FormData = { text, topic }
    if (photo) {
      body = new FormData()
      body.append('photo', photo)
      if (text?.trim()) body.append('text', text)
      if (topic) body.append('topic', topic)
    }
    // Gemini 응답을 기다리는 서버보다 먼저 화면 요청이 끊기지 않도록 합니다.
    const { data } = await apiClient.post<AiReplyResponse>(path, body, { timeout: AI_REPLY_TIMEOUT })
    return data.reply?.text ? { text: data.reply.text, kind: 'reply' } : AI_UNREACHABLE
  } catch (error) {
    if (axios.isAxiosError<Partial<ApiErrorBody>>(error)) {
      const status = error.response?.status
      const { message, code } = error.response?.data ?? {}
      if (photo && (status === 400 || status === 413) && message) return { text: message, kind: 'unavailable' }
      if (status === 503 && code === 'AI_QUOTA') {
        return { text: message ?? 'AI 사용량을 모두 썼어요. 잠시 뒤 다시 시도해 주세요.', kind: 'gemini-quota' }
      }
      if (status === 429) return { text: message ?? '오늘 질문 한도를 모두 썼어요. 내일 다시 물어봐 주세요.', kind: 'unavailable' }
      if (status === 502 || status === 503) return { text: message ?? 'AI가 지금 답하지 못했어요. 잠시 뒤에 다시 시도해 주세요.', kind: 'unavailable' }
    }
    return AI_UNREACHABLE
  }
}

/** 앱이 직접 답한 질문·답(정해진 분야 · 지출 요약 카드 · 데모 답변)도 같은 대화방에 저장. 실패해도 대화는 계속됨 */
export async function recordExchange(conversationId: string | null, text: string, reply: string, card?: ExchangeRequest['card']): Promise<void> {
  if (isMockApi || !conversationId || !text?.trim() || !reply?.trim()) return
  try {
    const request: ExchangeRequest = { text, reply, card }
    await apiClient.post(`/ai/conversations/${conversationId}/exchanges`, request)
  } catch {
    // 저장에 실패해도 화면의 대화는 그대로
  }
}

/** 대화 목록 한 줄 (GET /api/ai/conversations). title = 첫 질문 요약, 질문 없이 만든 대화는 null */
export type ConversationSummary = { id: string; title: string | null; topic: string | null; entryPoint: EntryPoint; updatedAt: string }

async function readConversations(params?: ConversationListParams): Promise<ConversationSummary[]> {
  return (await apiClient.get<ConversationSummary[]>('/ai/conversations', params && { params })).data
}

/** 홈과 AI 화면을 포함한 내 AI 대화 목록 (최근 20개). */
export async function listConversations(): Promise<ConversationSummary[]> {
  return isMockApi ? [] : readConversations()
}

/** 생략하면 최근 메시지, 기준 ID가 있으면 그보다 오래된 메시지 한 페이지를 반환합니다. */
export async function loadConversation(id: string, beforeId?: string, signal?: AbortSignal): Promise<ConversationPage> {
  if (isMockApi) return { msgs: [], nextBeforeId: null }
  const { data } = await apiClient.get<ServerMessagePage>(`/ai/conversations/${encodeURIComponent(id)}/messages/page`, {
    params: { beforeId },
    signal,
  })
  return { msgs: data.messages.map(toMsg), nextBeforeId: data.nextBeforeId }
}

/** 대화 한 건 삭제 (DELETE /api/ai/conversations/{id}). 실패하면 오류를 그대로 던져서 화면이 안내해요 */
export async function deleteConversation(id: string): Promise<void> {
  if (isMockApi) return
  await apiClient.delete(`/ai/conversations/${encodeURIComponent(id)}`)
}

/** 내 AI 대화를 모두 지움 (데이터 초기화). 실패하면 화면에서 재시도할 수 있다. */
export async function deleteAllConversations(): Promise<void> {
  if (isMockApi) return
  await apiClient.delete('/ai/conversations')
}
