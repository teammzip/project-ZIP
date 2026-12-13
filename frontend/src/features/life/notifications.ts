import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useHousingContract } from '@/features/onboarding/useHousingContract'
import { apiClient } from '@/lib/apiClient'
import { isMockApi } from '@/lib/apiMode'
import { relTime } from '@/lib/date'
import { buildMockRentNoti, buildNotis, type Noti } from './derive'
import { withDefaults } from './notiTypes'
import { useLifeStore } from './store'
import { useVisibleCalendarEvents } from './visibleCalendarEvents'

/* 서버 알림은 id 앞에 's'를 붙이고 읽음 · 삭제를 서버에 저장해요.
 * 목업 모드의 일정 · 월세 알림은 브라우저에서 계산하고 읽음 · 삭제를 zip-life에 저장해요. */

/** GET /notifications (unreadCount: 읽지 않은 알림 수, 빨간 점 기준) */
type NotificationListResponse = { items: ServerNoti[]; unreadCount: number }

type ServerNoti = {
  id: string
  /** TRASH: 2026-11-28 에 없앤 쓰레기 배출 알림. 그 전에 만들어진 알림이 알림함에 남아 있어 표시용으로 남김 */
  type: 'EVENT' | 'TRASH' | 'RENT' | 'BILL' | 'COMMUNITY' | 'SYSTEM'
  title: string
  body: string | null
  link: string | null
  refId: string | null
  notifyAt: string
  read: boolean
}

const KEY = ['notifications'] as const
const SERVER = 's'
const ICONS: Record<ServerNoti['type'], string> = { EVENT: '📌', TRASH: '♻️', RENT: '💸', BILL: '🧾', COMMUNITY: '💬', SYSTEM: '📢' }

/** 일정은 알림의 날짜, 월세는 납부 대상 월, 공지는 공지 번호로 이동해요.
 * sanctions(경고 · 운영자가 지우거나 숨긴 글 · 리뷰)는 내 정보의 "받은 경고 · 정지 내역" 창을 열어요. */
export const linkTo = (n: Pick<ServerNoti, 'type' | 'link' | 'refId'>) =>
  n.link === 'sanctions' ? '/my/settings?sheet=sanctions'
  : n.link === 'community' ? (n.refId ? `/community?post=${n.refId}` : '/community')
  : n.link === 'support' ? `/my/settings/support${n.refId ? `/${n.refId}` : ''}`
  : n.link === 'notice' ? `/my/settings/notices${n.refId ? `/${n.refId}` : ''}`
  : n.type === 'EVENT' && n.link && /^calendar:\d{4}-\d{2}-\d{2}$/.test(n.link)
    ? `/my/calendar?date=${n.link.slice(9)}`
  : n.link === 'budget' && n.type === 'RENT' && n.refId && /^\d{4}(0[1-9]|1[0-2])$/.test(n.refId)
    ? `/my/budget/expense?month=${n.refId.slice(0, 4)}-${n.refId.slice(4)}`
  : n.type === 'RENT' && n.link && /^budget:\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(n.link)
    ? `/my/budget/expense?month=${n.link.slice(7, 14)}`
  : undefined

const serverId = (id: string) => (id.startsWith(SERVER) ? id.slice(SERVER.length) : null)

/** 읽음 처리한 알림 중 경고 알림(link = sanctions, refId = 경고 번호)의 경고 번호. ids 가 null 이면 전부 */
export const warningRefs = (items: Array<Pick<ServerNoti, 'id' | 'link' | 'refId'>>, ids: string[] | null) =>
  new Set(items.filter((n) => n.link === 'sanctions' && n.refId && (ids === null || ids.includes(n.id))).map((n) => n.refId as string))

/** 서버는 경고 알림을 읽으면 그 경고도 확인한 것으로 저장해요. 이 화면의 경고 안내 창도 바로 닫히게 로그인 정보에서 빼요 */
function forgetSeenWarnings(refs: Set<string>) {
  if (!refs.size) return
  const { user, updateUser } = useAuthStore.getState()
  const unseen = user?.unseenWarnings ?? []
  if (user && unseen.some((w) => refs.has(w.id))) updateUser({ ...user, unseenWarnings: unseen.filter((w) => !refs.has(w.id)) })
}

function useServerNotis() {
  const userId = useAuthStore((s) => s.user?.id)
  return useQuery({
    queryKey: [...KEY, userId],
    queryFn: async () => (await apiClient.get<NotificationListResponse>('/notifications')).data,
    enabled: !isMockApi && !!userId,
    staleTime: 30_000,
    refetchInterval: 60_000, // 새 댓글 알림이 화면을 새로고침하지 않아도 들어오게
    refetchOnWindowFocus: true, // 휴대폰에서 다른 앱을 보다 돌아오면 바로 새로 받음
  })
}

/** 알림 목록 + 안 읽은 개수.
 * badge: 화면 곳곳(종 · 메뉴 · 마이페이지 탭 · 알림함 머리)에 보일 숫자. "알림 받기"를 끄면 어디서나 0.
 * notiOn: 꺼져 있으면 홈 알림 칸은 비우고 알림함은 "꺼져 있어요" 안내와 함께 지난 알림만 보여 줌 */
export function useNotis() {
  const { kind } = useHousingContract()
  const events = useVisibleCalendarEvents()
  const { settings, notiRead, notiDeleted, rentPaid } = useLifeStore(useShallow((s) => ({ settings: s.settings, notiRead: s.notiRead, notiDeleted: s.notiDeleted, rentPaid: s.rentPaid })))
  const server = useServerNotis()
  // 가짜 API 모드: 알림을 끄면 일정 · 월세 알림도 만들지 않음 (서버와 같게). 종류별로 끈 것도 만들지 않음
  const types = withDefaults(settings.notiTypes)
  const calculated = isMockApi && settings.notiOn && types.event ? buildNotis(events) : []
  if (isMockApi && settings.notiOn && types.rent) {
    const mockRent = buildMockRentNoti(settings, rentPaid, kind)
    if (mockRent) calculated.push(mockRent)
  }
  const local = calculated.filter((n) => !notiDeleted?.[n.id]) // 저장된 예전 데이터엔 notiDeleted 가 없을 수 있음
  const remote: Noti[] = (server.data?.items ?? []).map((n) => ({
    id: SERVER + n.id,
    ico: ICONS[n.type] ?? '🔔',
    t: n.title,
    s: n.body ?? '',
    time: relTime(Date.parse(n.notifyAt)),
    to: linkTo(n),
  }))
  const read: Record<string, boolean> = { ...notiRead }
  for (const n of server.data?.items ?? []) if (n.read) read[SERVER + n.id] = true
  const notis = [...remote, ...local]
  const unread = isMockApi ? notis.filter((n) => !read[n.id]).length : (server.data?.unreadCount ?? 0)
  const badge = settings.notiOn ? unread : 0
  return { notis, notiRead: read, unread, badge, notiOn: settings.notiOn, showDot: badge > 0 }
}

/** 읽음 · 지우기: 서버 알림은 서버에, 나머지는 이 브라우저에 */
export function useNotiActions() {
  const client = useQueryClient()
  const markLocal = useLifeStore((s) => s.markRead)
  const deleteLocal = useLifeStore((s) => s.deleteNotis)
  const split = (ids: string[]) => ({
    remote: ids.map(serverId).filter((id): id is string => !!id),
    local: ids.filter((id) => !serverId(id)),
  })
  const refresh = () => client.invalidateQueries({ queryKey: KEY })
  const cached = () => client.getQueriesData<{ items: ServerNoti[] }>({ queryKey: KEY }).flatMap(([, data]) => data?.items ?? [])
  return {
    markRead: async (ids: string[]) => {
      const { remote, local } = split(ids)
      if (local.length) markLocal(local)
      if (remote.length) {
        await apiClient.patch('/notifications/read', { ids: remote })
        forgetSeenWarnings(warningRefs(cached(), remote))
        await refresh()
      }
    },
    /** 모두 읽음: 서버는 받은 100개가 아니라 내 알림 전부 (ids 를 비워 보내면 전부), 이 브라우저 알림은 보이는 것 전부 */
    markAllRead: async (localIds: string[]) => {
      const local = localIds.filter((id) => !serverId(id))
      if (local.length) markLocal(local)
      if (!isMockApi) {
        await apiClient.patch('/notifications/read', { ids: [] })
        forgetSeenWarnings(warningRefs(cached(), null))
        await refresh()
      }
    },
    /** 읽은 알림 지우기 */
    deleteNotis: async (ids: string[]) => {
      const { remote, local } = split(ids)
      if (local.length) deleteLocal(local)
      if (remote.length) {
        await apiClient.delete('/notifications', { params: { ids: remote.join(',') } })
        await refresh()
      }
    },
  }
}
