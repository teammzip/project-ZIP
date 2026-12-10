import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button, Modal } from '@/components/ui'
import { useAuthStore } from '@/features/auth'
import { getErrorMessage } from '@/lib/apiClient'
import { reviewApi, reviewKeys, useInvalidateReviews, type MyReview, type PhotoDraft } from '../reviews'
import styles from './MyReviews.module.css'
import { PlaceReviews, ReviewForm, Stars } from './PlaceReviews'

/** 장소 검색 리뷰와 같은 API를 사용하므로 여기서 수정·삭제해도 함께 반영됩니다. */
function useMyReviews() {
  const user = useAuthStore((s) => s.user)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  return useQuery({
    queryKey: reviewKeys.mine(user?.id, sessionKey),
    queryFn: () => reviewApi.mine(user ?? undefined),
    enabled: !!user,
  })
}

export function MyReviews({ className }: { className?: string }) {
  const user = useAuthStore((s) => s.user)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const query = useQuery({
    queryKey: reviewKeys.mineCount(user?.id, sessionKey),
    queryFn: () => reviewApi.mineCount(user ?? undefined),
    enabled: !!user,
  })
  return <Link to="/my/settings/reviews" className={className}>
    <small>내가 쓴 리뷰</small>
    <b>{query.isError ? '조회 실패' : query.isPending ? '조회 중' : `${query.data.count}개`}</b>
  </Link>
}

function MyReviewEditor({ review, onClose, onSaved }: { review: MyReview; onClose: () => void; onSaved: () => void }) {
  const user = useAuthStore((s) => s.user)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const invalidate = useInvalidateReviews()
  const query = useQuery({
    queryKey: reviewKeys.mineDetail(review.placeId, user?.id, sessionKey),
    queryFn: () => reviewApi.mineDetail(review.placeId, user ?? undefined),
    enabled: !!user,
    refetchOnMount: 'always',
  })
  const update = useMutation({
    mutationFn: ({ rating, body, photos }: { rating: number; body: string; photos: PhotoDraft[] }) =>
      reviewApi.update(review.placeId, rating, body, photos, user ?? undefined),
    onSuccess: () => {
      onSaved()
      void invalidate()
    },
  })

  return (
    <Modal open onClose={onClose} dismissible={!update.isPending} title={`${review.placeName} 리뷰 수정`}>
      <h3>{review.placeName}</h3>
      {query.isPending || (!query.isFetchedAfterMount && query.isFetching) ? (
        <p className={styles.muted} role="status">리뷰를 불러오는 중이에요.</p>
      ) : query.isError ? (
        <div className={styles.muted} role="alert">
          <p>{getErrorMessage(query.error, '리뷰를 불러오지 못했어요.')}</p>
          <Button variant="line" loading={query.isFetching} onClick={() => void query.refetch()}>다시 불러오기</Button>
        </div>
      ) : (
        <ReviewForm
          key={query.data.id}
          initial={query.data}
          pending={update.isPending}
          error={update.isError ? getErrorMessage(update.error, '저장하지 못했어요. 잠시 후 다시 시도해 주세요.') : ''}
          submitLabel="수정 완료"
          onSubmit={(rating, body, photos) => update.mutate({ rating, body, photos })}
          onCancel={onClose}
        />
      )}
    </Modal>
  )
}

/** 창: 수정(내 리뷰만 · 바로 수정) 또는 이 장소의 모든 리뷰 보기 */
type Opened = { review: MyReview; mode: 'edit' | 'place' }

/** 내 정보 › 내가 쓴 리뷰: 카드마다 장소 · 별점 · 날짜 · 내용과 수정 · 삭제 · 이 장소 리뷰 보기 */
export function MyReviewsList() {
  const query = useMyReviews()
  const user = useAuthStore((s) => s.user)
  const sessionKey = useAuthStore((s) => s.sessionKey)
  const invalidate = useInvalidateReviews()
  const [opened, setOpened] = useState<Opened | null>(null)
  const [deleting, setDeleting] = useState<MyReview | null>(null)
  const [message, setMessage] = useState('')
  const remove = useMutation({
    mutationFn: (review: MyReview) => reviewApi.remove(review.placeId, user ? { id: user.id, nickname: user.nickname } : undefined),
    onSuccess: () => {
      setDeleting(null)
      setMessage('리뷰를 삭제했어요.')
      void invalidate()
    },
  })

  const close = () => setOpened(null)

  return <>
    {message && <p className={styles.notice} role="status">{message}</p>}
    <section aria-label="내가 쓴 리뷰 목록">
      {query.isPending ? <p className={styles.muted} role="status">리뷰를 불러오는 중이에요.</p>
        : query.isError ? (
          <div className={styles.muted} role="alert">
            <p>{getErrorMessage(query.error, '리뷰를 불러오지 못했어요.')}</p>
            <Button variant="line" onClick={() => void query.refetch()}>다시 불러오기</Button>
          </div>
        ) : !query.data?.length ? (
          <div className={styles.muted}>
            <p>아직 작성한 장소 리뷰가 없어요.</p>
            <Link to="/map">지도에서 장소 찾아보기 ›</Link>
          </div>
        ) : (
          <ul className={styles.list}>
            {query.data.map((review) => (
              <li key={`${review.placeId}:${review.id}`} className={styles.card}>
                <div className={styles.top}>
                  <b className={styles.place}>{review.placeName}</b>
                  <time className={styles.date} dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('ko-KR')}</time>
                </div>
                <span className={styles.rating} aria-label={`별점 ${review.rating}점`}>
                  <Stars value={review.rating} /> <b>{review.rating}</b>
                </span>
                {review.body ? <p className={styles.body}>{review.body}</p> : <p className={styles.empty}>내용 없이 별점만 남겼어요.</p>}
                <div className={styles.actions}>
                  <button type="button" onClick={() => { setMessage(''); setOpened({ review, mode: 'edit' }) }}>수정</button>
                  <button type="button" className={styles.danger} onClick={() => { setMessage(''); remove.reset(); setDeleting(review) }}>삭제</button>
                  <button type="button" className={styles.more} onClick={() => setOpened({ review, mode: 'place' })}>이 장소 리뷰 보기 ›</button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </section>

    {opened?.mode === 'edit' && (
      <MyReviewEditor
        key={`${sessionKey}:${opened.review.placeId}`}
        review={opened.review}
        onClose={close}
        onSaved={() => { close(); setMessage('리뷰를 수정했어요.') }}
      />
    )}
    {opened?.mode === 'place' && (
      <Modal open onClose={close} title={`${opened.review.placeName} 장소 리뷰`}>
        <h3>{opened.review.placeName}</h3>
        <PlaceReviews placeId={opened.review.placeId} placeName={opened.review.placeName} initialShowAll />
      </Modal>
    )}

    <Modal open={!!deleting} onClose={() => setDeleting(null)} title="리뷰 삭제">
      {deleting && <>
        <p>{deleting.placeName}에 남긴 리뷰를 삭제할까요? 사진도 같이 지워지고 되돌릴 수 없어요.</p>
        {remove.isError && <p className={styles.error} role="alert">{getErrorMessage(remove.error, '삭제하지 못했어요. 잠시 후 다시 시도해 주세요.')}</p>}
        <div className={styles.confirm}>
          <Button variant="line" onClick={() => setDeleting(null)}>취소</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleting)}>삭제</Button>
        </div>
      </>}
    </Modal>
  </>
}
