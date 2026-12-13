import { MyPostsList } from '@/features/community'
import { MySubPage } from './MySubPage'

/** 내 정보의 '내가 쓴 글'에서 들어오는 하위 페이지 (내가 쓴 리뷰와 같은 모양). 별도 메뉴 · 탭은 없어요 */
export function MyPostsPage() {
  return (
    <MySubPage title="내가 쓴 글" intro="동네와 상관없이 내가 쓴 커뮤니티 글을 최신순으로 모아 봐요. 글을 누르면 커뮤니티에서 열려요.">
      <MyPostsList />
    </MySubPage>
  )
}
