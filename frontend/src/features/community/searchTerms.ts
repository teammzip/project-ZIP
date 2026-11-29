/* 인기 검색어: 최근 7일 동안 많이 검색한 순 (서버 PopularSearchTerms 와 같은 규칙).
 * - 검색어를 "확정"할 때만 셈: Enter · 검색 결과에서 글 열기 · 인기 검색어 누르기 (타이핑 중간 글자는 세지 않음)
 * - 서버 모드: 서버가 셈 (누가 검색했는지는 저장 안 함). 가짜 API 모드: 이 브라우저에 검색어 · 날짜만 저장
 * - 지금 공개 글로 검색되는 말만 보여 주고, 8개가 안 되면 기본 단어로 채움 */
import { useQuery } from '@tanstack/react-query'
import { isMockApi } from '@/features/auth'
import { todayStr } from '@/lib/date'
import { searchLocalPosts } from './postSearch'
import { communityApi } from './server'
import type { Post } from './types'

/** 검색 기록이 적을 때 채우는 기본 단어 (예전 고정 목록) */
export const DEFAULT_TERMS = ['세탁방', '배수구', '냉장고', '이사', '약국', '분리배출', '월세', '곰팡이']
export const SHOW = 8
const WINDOW_DAYS = 7
const LOCAL_KEY = 'zip-search-terms'

/** 서버와 같게: 앞뒤 공백 빼기 · 연속 공백 하나로 · 영문 소문자. 비거나 40자 넘으면 null */
export function normalizeTerm(raw: string) {
  const term = raw.trim().replace(/\s+/g, ' ').toLowerCase()
  return term && term.length <= 40 ? term : null
}

/** 기록 순위(많이 검색한 순)에 기본 단어를 이어 붙여 최대 8개 (겹치는 말은 한 번만) */
export function withDefaults(ranked: string[]) {
  return [...new Set([...ranked, ...DEFAULT_TERMS])].slice(0, SHOW)
}

type LocalEntry = { term: string; day: string }

function readLocal(): LocalEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((e) => typeof e?.term === 'string' && typeof e?.day === 'string') : []
  } catch {
    return []
  }
}

/** "YYYY-MM-DD" 에서 n 일 전 */
function daysBefore(day: string, n: number) {
  const d = new Date(`${day}T00:00:00`)
  d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 가짜 API 모드: 최근 7일 기록을 많이 검색한 순으로 (이 브라우저 글로 검색되는 말만) */
export function rankLocal(entries: LocalEntry[], posts: Post[], today: string) {
  const since = daysBefore(today, WINDOW_DAYS - 1)
  const counts = new Map<string, number>()
  for (const e of entries) if (e.day >= since && e.day <= today) counts.set(e.term, (counts.get(e.term) ?? 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([term]) => term)
    .filter((term) => searchLocalPosts(posts, term, 'latest').length > 0)
    .slice(0, SHOW)
}

/** 이번 화면에서 이미 보낸 검색어 (같은 말을 여러 번 보내지 않게. 서버도 회원당 하루 한 번만 셈) */
const sent = new Set<string>()

/** 확정한 검색어 한 번 세기. 실패해도 검색은 그대로라 조용히 넘어감 */
export function recordSearchTerm(raw: string) {
  const term = normalizeTerm(raw)
  if (!term || sent.has(term)) return
  sent.add(term)
  if (!isMockApi) {
    void communityApi.recordSearchTerm(term).catch(() => sent.delete(term))
    return
  }
  try {
    const today = todayStr()
    const kept = readLocal().filter((e) => e.day >= daysBefore(today, 30)) // 30일 지난 기록은 버림 (서버와 같음)
    if (!kept.some((e) => e.term === term && e.day === today)) kept.push({ term, day: today })
    localStorage.setItem(LOCAL_KEY, JSON.stringify(kept))
  } catch {
    // 저장소를 못 쓰면 세지 않음
  }
}

/** 인기 검색어 8개 (기록이 적으면 기본 단어로 채움) */
export function usePopularTerms(localPosts: Post[]) {
  const server = useQuery({
    queryKey: ['community', 'search-terms'],
    queryFn: ({ signal }) => communityApi.searchTerms(signal),
    enabled: !isMockApi,
    staleTime: 5 * 60_000,
  })
  const ranked = isMockApi ? rankLocal(readLocal(), localPosts, todayStr()) : (server.data ?? [])
  return withDefaults(ranked)
}
