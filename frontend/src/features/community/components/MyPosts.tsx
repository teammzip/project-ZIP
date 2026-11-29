import { Link, useNavigate } from 'react-router-dom'
import { useMyPosts } from '../useCommunity'
import { FeedItem } from './CommunityBoard'
import styles from './Community.module.css'

/** 내 정보 › 내가 쓴 글: 내 공개 글을 최신순으로 (동네와 상관없이). 누르면 커뮤니티의 그 글로 */
export function MyPostsList() {
  const navigate = useNavigate()
  const { posts, isLoading, isError, hasMore, loadMore, loadingMore } = useMyPosts()

  if (isLoading) return <p className={styles.empty}>불러오는 중…</p>
  if (isError) return <p className={styles.empty}>내가 쓴 글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
  if (!posts.length)
    return (
      <div className={styles.empty}>
        <p>아직 쓴 글이 없어요.</p>
        <Link to="/community">동네 이야기 보러 가기 ›</Link>
      </div>
    )
  return (
    <>
      <ul className={styles.feed}>
        {posts.map((post) => (
          <FeedItem key={post.id} post={post} showViews onOpen={() => navigate(`/community?post=${post.id}`)} />
        ))}
      </ul>
      {hasMore && (
        <button type="button" className={styles.moreBtn} onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? '불러오는 중…' : '더 보기'}
        </button>
      )}
    </>
  )
}
