import { apiClient } from '@/lib/apiClient'
import type { NotiKind, NotiTypes } from './notiTypes'

type NotificationPreference = { notiOn: boolean; notiTypes?: NotiTypes }

export async function saveNotiOn(on: boolean): Promise<boolean> {
  const input = { notiOn: on }
  const { data } = await apiClient.patch<NotificationPreference>('/me/settings/notifications', input)
  return data.notiOn
}

/** 알림 종류 하나 켜고 끄기 (PATCH 는 보낸 종류만 바꿈). 서버가 돌려준 전체 종류별 값을 돌려줘요 */
export async function saveNotiType(kind: NotiKind, on: boolean): Promise<NotiTypes | undefined> {
  const { data } = await apiClient.patch<NotificationPreference>('/me/settings/notifications', { notiTypes: { [kind]: on } })
  return data.notiTypes
}
