import { Link } from 'react-router-dom'
import { Card } from '@/components/ui'
import { MyPostsList } from '@/features/community'
import common from '@/styles/common.module.css'

/** 내 정보의 '내가 쓴 글'에서 들어오는 하위 페이지 (내가 쓴 리뷰와 같은 모양). 별도 메뉴 · 탭은 없어요 */
export function MyPostsPage() {
  return (
    <Card title="내가 쓴 글">
      <Link to="/my/settings" className={common.link}>
        ← 내 정보로 돌아가기
      </Link>
      <p>동네와 상관없이 내가 쓴 커뮤니티 글을 최신순으로 모아 봐요. 글을 누르면 커뮤니티에서 열려요.</p>
      <MyPostsList />
    </Card>
  )
}
