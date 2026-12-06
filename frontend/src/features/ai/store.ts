import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createAccountStorage } from '@/lib/accountStorage'
import type { RegisteredBill } from '@/features/documents/api'
import type { TopicSuggestion } from './topics'

/* ---------- 홈 "AI와 대화" 대화 기록 (회원별 localStorage 'zip-ai-chat:user:<id>', 최근 40개) ---------- */

/** 지출 요약 카드: 보낸 그때의 숫자를 담아 둠 */
export type SpendCard = {
  month: number
  total: number
  prevTotal?: number
  income?: number
  fixed: number
  rows: Array<[string, number]>
  top: [string, number] | null
}

// Older saved summaries can lack a fixed expense total.
export type SavedSpendCard = Omit<SpendCard, 'fixed'> & { fixed?: number }

export type ChatMsg = { role: 'bot' | 'user'; text: string; card?: SavedSpendCard; billRegistered?: boolean; reportBill?: RegisteredBill; suggestion?: TopicSuggestion; nearbyKeyword?: string }

export const GREETING = '안녕하세요! 자취하면서 궁금한 걸 편하게 물어보세요. 😊\n분리배출, 냉장고 요리, 곰팡이, 보증금·계약, 공과금, 이번 달 지출 요약까지 도와드려요.'
const MAX = 40

type ChatState = {
  msgs: ChatMsg[]
  /** 서버에 저장 중인 대화방 id (서버를 안 쓰거나 아직 안 만들었으면 null) */
  conversationId: string | null
  push: (m: ChatMsg) => void
  setConversationId: (id: string | null) => void
  /** 서버에서 불러온 대화로 바꿈 */
  load: (id: string, saved: ChatMsg[]) => void
  reset: () => void
}

const account = createAccountStorage<ChatState>('zip-ai-chat')

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      msgs: [{ role: 'bot', text: GREETING }],
      conversationId: null,
      push: (m) => set((s) => ({ msgs: [...s.msgs, m].slice(-MAX) })),
      setConversationId: (id) => set({ conversationId: id }),
      load: (id, saved) => set({ conversationId: id, msgs: [{ role: 'bot', text: GREETING } as ChatMsg, ...saved].slice(-MAX) }),
      reset: () => set({ msgs: [{ role: 'bot', text: GREETING }], conversationId: null }),
    }),
    { name: 'zip-ai-chat', storage: account.storage, version: 1 },
  ),
)

account.bind(() => useChatStore.setState({ msgs: [{ role: 'bot', text: GREETING }], conversationId: null }), () => useChatStore.persist.rehydrate())
