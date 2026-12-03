import { apiClient } from '@/lib/apiClient'
import type { NotiKind, NotiTypes } from './notiTypes'

type NotificationPreference = { notiOn: boolean; notiTypes: NotiTypes }
type NotificationPreferenceInput =
  | { notiOn: boolean; notiTypes?: Partial<NotiTypes> }
  | { notiOn?: boolean; notiTypes: Partial<NotiTypes> }

function patchNotificationPreference(input: NotificationPreferenceInput) {
  return apiClient.patch<NotificationPreference>('/me/settings/notifications', input)
}

export async function saveNotiOn(on: boolean): Promise<boolean> {
  const { data } = await patchNotificationPreference({ notiOn: on })
  return data.notiOn
}

/** 알림 종류 하나 켜고 끄기 (PATCH 는 보낸 종류만 바꿈). 서버가 돌려준 전체 종류별 값을 돌려줘요 */
export async function saveNotiType(kind: NotiKind, on: boolean): Promise<NotiTypes> {
  const { data } = await patchNotificationPreference({ notiTypes: { [kind]: on } })
  return data.notiTypes
}
