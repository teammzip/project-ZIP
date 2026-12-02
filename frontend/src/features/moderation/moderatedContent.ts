/** 운영자가 숨기거나 지운 내 글 · 댓글 · 장소 리뷰 (GET /api/me/moderated-content, 받은 경고 · 정지 내역 창의 아래 칸) */
export type ModeratedContent = {
  type: 'POST' | 'COMMENT' | 'REVIEW'
  action: 'HIDDEN' | 'DELETED'
  text: string
  /** 장소 리뷰만 */
  placeName: string | null
  /** 글이면 그 글, 댓글이면 댓글이 달린 글, 리뷰는 null */
  postId: string | null
  /** postId 의 글이 지금 보여 열 수 있는지 */
  postVisible: boolean
  reason: string | null
  at: string | null
}

const KIND: Record<ModeratedContent['type'], string> = { POST: '글', COMMENT: '댓글', REVIEW: '장소 리뷰' }

export const moderatedKind = (item: Pick<ModeratedContent, 'type'>) => KIND[item.type]

export const moderatedAction = (item: Pick<ModeratedContent, 'action'>) => (item.action === 'HIDDEN' ? '숨김' : '삭제')

/** 열 수 있는 글 주소. 숨기거나 지운 글은 열 수 없어서, 댓글이 달린 글이 아직 보일 때만 */
export function moderatedLink(item: Pick<ModeratedContent, 'type' | 'postId' | 'postVisible'>) {
  return item.type === 'COMMENT' && item.postId && item.postVisible ? `/community?post=${encodeURIComponent(item.postId)}` : null
}
