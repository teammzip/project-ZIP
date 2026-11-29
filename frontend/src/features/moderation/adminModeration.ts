import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { isMockApi, useAuthStore } from '@/features/auth'
import { apiClient, getErrorMessage } from '@/lib/apiClient'
import { toSanctionEntry } from './rules'
import { useBanStore, type BanRecord, type SanctionEntry } from './store'

type ServerMember = {
  id: string
  nickname: string
  username: string | null
  /** 가입 방식. 소셜 가입은 username 이 없어서 화면이 이 값으로 어디로 가입했는지 보여 줘요 */
  provider: string
  joinedAt: string | null
  posts: number
  comments: number
  warns: number
  bans: number
  status: 'ACTIVE' | 'SUSPENDED'
  until: string | null
  permanent: boolean
}
type MemberPage = { items: ServerMember[]; hasNext: boolean }
type ServerSanction = { id: string; type: 'WARNING' | 'SUSPEND' | 'BAN'; days: number | null; reason: string; startsAt: string }
export type AdminStats = { members: number; suspended: number; totalBans: number; totalWarns: number; posts: number; comments: number }

export type AdminMemberFilters = {
  q: string
  status: string
  minBans: string
  minWarns: string
  sort: string
}

async function lookupAuthors(nicknames: string[], signal: AbortSignal) {
  const requests = []
  for (let offset = 0; offset < nicknames.length; offset += 100) {
    requests.push(apiClient.post<ServerMember[]>('/admin/members/lookup', { nicknames: nicknames.slice(offset, offset + 100) }, { signal }))
  }
  return (await Promise.all(requests)).flatMap(({ data }) => data)
}

const toRecord = (m: ServerMember, history: SanctionEntry[]): BanRecord => ({
  nick: m.nickname,
  uid: m.username ?? '',
  provider: m.provider,
  count: m.bans,
  warns: m.warns,
  perm: m.status === 'SUSPENDED' && m.permanent,
  until: m.status === 'SUSPENDED' && m.until ? Date.parse(m.until) : null,
  history,
})

export function useAdminModeration(filters: AdminMemberFilters, page: number, listEnabled: boolean, authorNames: string[]) {
  const local = useBanStore()
  const client = useQueryClient()
  const session = useAuthStore((s) => s.sessionKey)
  const enabled = !isMockApi && !!session
  const key = ['admin', 'moderation', session] as const
  const params = {
    page,
    sort: filters.sort || 'activity',
    q: filters.q || undefined,
    status: filters.status || undefined,
    minBans: Number(filters.minBans) || undefined,
    minWarns: Number(filters.minWarns) || undefined,
  }
  const members = useQuery({
    queryKey: [...key, 'members', params],
    queryFn: async () => (await apiClient.get<MemberPage>('/admin/members', { params })).data,
    enabled: enabled && listEnabled,
  })
  const stats = useQuery({
    queryKey: [...key, 'stats'],
    queryFn: async () => (await apiClient.get<AdminStats>('/admin/stats')).data,
    enabled,
  })
  const nicknames = [...new Set(authorNames.filter(Boolean))].sort()
  const authors = useQuery({
    queryKey: [...key, 'authors', nicknames],
    queryFn: ({ signal }) => lookupAuthors(nicknames, signal),
    enabled: enabled && nicknames.length > 0,
  })
  const [histories, setHistories] = useState<Record<string, SanctionEntry[]>>({})
  const refresh = () => client.invalidateQueries({ queryKey: key })

  const loadHistory = async (id: string) => {
    try {
      const data = (await apiClient.get<ServerSanction[]>(`/admin/members/${id}/sanctions`)).data
      const entries = [...data].reverse().map((s) => toSanctionEntry(s, s.startsAt))
      setHistories((h) => ({ ...h, [id]: entries }))
    } catch (error) {
      window.alert(getErrorMessage(error))
    }
  }
  const send = async (nick: string, id: string | undefined, work: (id: string) => Promise<unknown>) => {
    if (!id) return window.alert(`'${nick}' 회원을 서버에서 찾지 못했어요. 새로고침해 주세요.`)
    try {
      await work(id)
      await refresh()
      if (histories[id]) await loadHistory(id)
    } catch (error) {
      window.alert(getErrorMessage(error))
    }
  }

  return {
    records: isMockApi ? local.records : Object.fromEntries((authors.data ?? []).map((m) => [m.nickname, toRecord(m, [])])),
    ban: (nick: string, days: number, reason: string, id?: string) => isMockApi
      ? local.ban(nick, days, reason)
      : void send(nick, id, (target) => apiClient.post(`/admin/members/${target}/sanctions`, days ? { type: 'SUSPEND', days, reason } : { type: 'BAN', reason })),
    warn: (nick: string, reason: string, id?: string) => isMockApi
      ? local.warn(nick, reason)
      : void send(nick, id, (target) => apiClient.post(`/admin/members/${target}/sanctions`, { type: 'WARNING', reason })),
    unban: (nick: string, id?: string) => isMockApi
      ? local.unban(nick)
      : void send(nick, id, (target) => apiClient.delete(`/admin/members/${target}/sanctions/active`)),
    server: isMockApi ? null : {
      members: (members.data?.items ?? []).map((m) => ({
        id: m.id, nick: m.nickname, uid: m.username ?? '', provider: m.provider, posts: m.posts, cmts: m.comments,
        count: m.bans, warns: m.warns, active: m.status === 'SUSPENDED', joined: m.joinedAt ?? '-',
        rec: toRecord(m, histories[m.id] ?? []),
      })),
      hasNext: !!members.data?.hasNext,
      loading: members.isPending,
      error: members.isError,
      retry: () => void members.refetch(),
      stats: stats.data,
    },
    loadHistory,
    refresh,
    error: stats.isError || authors.isError,
  }
}
