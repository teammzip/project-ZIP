/* 알림 종류별 받기 (서버 user_settings.noti_* V12 · NotificationKind 와 같은 이름).
 * 내 정보 › 알림 받기를 펼치면 종류마다 언제 오는지와 스위치를 보여 줘요. 전체 스위치가 꺼져 있으면 종류와 관계없이 아무 알림도 오지 않아요. */

export type NotiKind = 'event' | 'rent' | 'comment' | 'notice' | 'support' | 'moderation'
export type NotiTypes = Record<NotiKind, boolean>

export type NotiKindInfo = {
  key: NotiKind
  ico: string
  label: string
  /** 언제 · 누구에게 오는지 */
  when: string
  /** 알림을 누르면 열리는 화면 */
  opens: string
  /** 월세 계약일 때만 오는 알림 */
  monthlyOnly?: boolean
}

export const NOTI_KINDS: NotiKindInfo[] = [
  { key: 'event', ico: '📅', label: '일정 · 기념일', when: '끝내지 않은 일정 · 기념일 3일 전 오전 9시부터 (매년 반복 기념일은 해마다). 알림함이나 홈을 열 때 만들어져요. 일정을 끝내거나 지우거나 날짜를 바꾸면 안 읽은 알림도 고쳐지거나 사라져요.', opens: '일정 화면의 그 날짜' },
  { key: 'rent', ico: '💸', label: '월세 납부', when: '이번 달 월세를 아직 안 냈으면 납부일 3일 전 ~ 당일, 달마다 한 번. 앱을 열지 않아도 서버가 만들어요. 납부하거나 내 집 정보를 바꾸면 안 읽은 알림을 정리하거나 금액 · 기한을 고쳐요.', opens: '가계부', monthlyOnly: true },
  { key: 'comment', ico: '💬', label: '댓글 · 답글', when: '다른 사람이 내 글에 댓글을 달거나 내 댓글에 답글을 달 때 (운영자 댓글 포함). 내가 단 댓글로는 오지 않아요.', opens: '동네생활 그 글' },
  { key: 'notice', ico: '📢', label: '새 공지', when: '운영자가 공지를 쓰면서 "알림 보내기"를 켠 경우만', opens: '공지사항' },
  { key: 'support', ico: '🎧', label: '문의 답변', when: '운영자가 내 문의에 답변을 달 때', opens: '고객센터 그 문의' },
  { key: 'moderation', ico: '⚠️', label: '운영 안내', when: '경고를 받거나, 운영자가 내 글 · 댓글 · 장소 리뷰를 지우거나 신고로 숨길 때 (경고는 이 알림과 별개로 다음 접속 때 안내 창으로도 보여요)', opens: '받은 경고 · 정지 내역 (숨긴 댓글은 그 글)' },
]

export const ALL_NOTI_TYPES_ON: NotiTypes = { event: true, rent: true, comment: true, notice: true, support: true, moderation: true }

/** 저장된 값이 없거나 일부만 있으면 나머지는 켜진 것으로 */
export function withDefaults(types?: Partial<NotiTypes> | null): NotiTypes {
  return { ...ALL_NOTI_TYPES_ON, ...(types ?? {}) }
}

/** 모든 알림에 공통인 규칙 (알림 받기 펼친 목록 아래에 보여 줌) */
export const NOTI_COMMON_RULES = [
  '"알림 받기"를 끄면 위 종류와 관계없이 아무 알림도 만들지 않아요.',
  '내가 한 일로는 나에게 알림이 오지 않아요.',
  '알림은 사이트를 열어 둔 동안 1분마다, 다른 앱을 보다 돌아오면 바로 새로 받아요. 휴대폰 푸시 · 메일 알림은 아직 없어요.',
  '종류를 끄면 그 뒤로 새 알림만 만들지 않아요. 이미 받은 알림은 알림함에 남아요 (일정 알림은 앞으로 올 안 읽은 알림을 정리해요).',
  '알림은 알릴 시각에서 90일이 지나면 지워져요.',
]
