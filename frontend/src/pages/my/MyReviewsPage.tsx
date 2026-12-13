import { MyReviewsList } from '@/features/map/components/MyReviews'
import { MySubPage } from './MySubPage'

/** 내 정보의 '내가 쓴 리뷰'에서 진입하는 하위 페이지. 별도 메뉴·탭은 추가하지 않습니다. */
export function MyReviewsPage() {
  return (
    <MySubPage title="내가 쓴 리뷰" intro="내가 남긴 장소 리뷰를 모아 봐요. 여기서 바로 고치거나 지울 수 있고, 그 장소의 다른 리뷰도 볼 수 있어요.">
      <MyReviewsList />
    </MySubPage>
  )
}
