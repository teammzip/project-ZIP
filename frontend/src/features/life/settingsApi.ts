import { apiClient } from '@/lib/apiClient'

type NotificationPreference = { notiOn: boolean }

export async function saveNotiOn(on: boolean): Promise<boolean> {
  const input: NotificationPreference = { notiOn: on }
  const { data } = await apiClient.patch<NotificationPreference>('/me/settings/notifications', input)
  return data.notiOn
}
