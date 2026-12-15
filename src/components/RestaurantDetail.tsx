import { useEffect, useState } from 'react'
import { deleteReview, loadRestaurantReviews } from '../lib/reviews'
import { naverMapSearchLinks } from '../lib/naverMapSearch'
import type { Restaurant, Review } from '../types/database'
import { useRealtime } from '../hooks/useRealtime'
import { AppIcon } from './AppIcon'
import { PhotoViewer } from './PhotoViewer'
import { ReviewAuthor } from './ReviewAuthor'

interface RestaurantDetailProps {
  restaurant: Restaurant
  currentUserId: string
  refreshKey: number
  notice: string
  onClearNotice: () => void
  onAddReview: () => void
  onEditReview: (review: Review) => void
  onReviewsChanged: () => void
}

type DetailStatus = 'loading' | 'ready' | 'error'

function NaverMapLink({ restaurant }: { restaurant: Restaurant }) {
  const { app, web } = naverMapSearchLinks(restaurant, window.location.origin, navigator)
  const [showWebLink, setShowWebLink] = useState(false)

  // Let the tap open the app directly. Offer the web link without a timed redirect
  // that could fire while iOS is waiting for confirmation or on return to WMT.
  return (
    <div className="naver-map-links">
      <a
        href={app ?? web}
        target={app ? undefined : '_blank'}
        rel="noopener noreferrer"
        onClick={app ? () => setShowWebLink(true) : undefined}
      >
        네이버 지도에서 열기 <AppIcon name="external" />
      </a>
      {showWebLink && (
        <a href={web} target="_blank" rel="noopener noreferrer">
          웹에서 열기 <AppIcon name="external" />
        </a>
      )}
    </div>
  )
}

export function RestaurantDetail({
  restaurant,
  currentUserId,
  refreshKey,
  notice,
  onClearNotice,
  onAddReview,
  onEditReview,
  onReviewsChanged,
}: RestaurantDetailProps) {
  const revision = useRealtime('reviews', 'review_photos', 'profiles')
  const [reviews, setReviews] = useState<Review[]>([])
  const [status, setStatus] = useState<DetailStatus>('loading')
  const [message, setMessage] = useState('')
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    void loadRestaurantReviews(restaurant.id)
      .then((loadedReviews) => {
        if (!active) return
        setReviews(loadedReviews)
        setMessage('')
        setStatus('ready')
      })
      .catch(() => {
        if (!active) return
        setMessage('방문 기록을 불러오지 못했습니다.')
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [refreshKey, restaurant.id, revision, retry])

  async function handleDelete(review: Review) {
    if (!window.confirm('이 방문 기록과 사진을 삭제할까요?')) return

    setDeletingReviewId(review.id)
    setMessage('')
    try {
      await deleteReview(review)
      onReviewsChanged()
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : '방문 기록을 삭제하지 못했습니다.',
      )
    } finally {
      setDeletingReviewId(null)
    }
  }

  const address = restaurant.roadAddress?.trim() || restaurant.address
  const category = restaurant.category?.split('>').at(-1)?.trim()
  const currentUserReview = reviews.find(
    (review) => review.userId === currentUserId,
  )
  const photoEntries = reviews.flatMap((review) =>
    review.photos.flatMap((photo, index) =>
      photo.signedUrl
        ? [
            {
              id: photo.id,
              url: photo.signedUrl,
              alt: `${review.authorNickname}의 방문 사진 ${index + 1}`,
            },
          ]
        : [],
    ),
  )
  const viewerPhotos = photoEntries.map(({ url, alt }) => ({ url, alt }))

  return (
    <section className="restaurant-detail" aria-labelledby="restaurant-detail-title">
      <header className="restaurant-detail-header">
        <h1 id="restaurant-detail-title">{restaurant.name}</h1>
        <div className="restaurant-facts">
          {restaurant.averageRating !== null && restaurant.reviewCount > 0 && (
            <strong>전체 평균 {restaurant.averageRating.toFixed(1)}</strong>
          )}
          {category && <span>{category}</span>}
        </div>
        {address && <address>{address}</address>}
        <NaverMapLink restaurant={restaurant} />
      </header>

      <section className="review-list-section" aria-labelledby="reviews-title">
        <div className="review-list-heading">
          <h2 id="reviews-title">후기 <span>{restaurant.reviewCount}</span></h2>
          <button
            type="button"
            className="detail-add-review"
            onClick={() => currentUserReview ? onEditReview(currentUserReview) : onAddReview()}
            disabled={status !== 'ready' || deletingReviewId !== null}
          >
            {currentUserReview ? '내 후기 수정' : '후기 남기기'}
          </button>
        </div>
        {notice && (
          <div className="detail-notice" role="status">
            <span>{notice}</span>
            <button type="button" onClick={onClearNotice}>확인</button>
          </div>
        )}
        {status === 'ready' && message && <p className="detail-state" role="alert">{message}</p>}
        {status === 'loading' && <p className="detail-state">불러오는 중…</p>}
        {status === 'error' && (
          <div className="inline-error detail-state" role="alert">
            <p>{message}</p>
            <button type="button" onClick={() => {
              setStatus('loading')
              setRetry((key) => key + 1)
            }}>
              다시 시도
            </button>
          </div>
        )}
        {status === 'ready' && reviews.length === 0 && (
          <p className="detail-state">아직 이곳에 후기가 없어요. 첫 후기를 남겨보세요.</p>
        )}
        {status === 'ready' && reviews.length > 0 && (
          <ul className="review-list">
            {reviews.map((review) => {
              const isOwner = review.userId === currentUserId
              return (
                <li key={review.id} className="review-item">
                  <ReviewAuthor review={review} source="restaurant" />
                  {review.content && <p>{review.content}</p>}
                  {review.photos.length > 0 && (
                    <div className="review-photo-grid">
                      {review.photos.map((photo, index) =>
                        photo.signedUrl ? (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => {
                              const index = photoEntries.findIndex(
                                (entry) => entry.id === photo.id,
                              )
                              if (index >= 0) setViewerIndex(index)
                            }}
                            aria-label={`${review.authorNickname}의 방문 사진 ${index + 1} 크게 보기`}
                          >
                            <img
                              src={photo.signedUrl}
                              alt={`${review.authorNickname}의 방문 사진 ${index + 1}`}
                              loading="lazy"
                            />
                          </button>
                        ) : (
                          <span key={photo.id} className="photo-placeholder">
                            사진을 불러올 수 없어요
                          </span>
                        ),
                      )}
                    </div>
                  )}
                  {isOwner && (
                    <button
                      className="review-delete"
                      type="button"
                      onClick={() => void handleDelete(review)}
                      disabled={deletingReviewId !== null}
                    >
                      {deletingReviewId === review.id ? '삭제 중…' : '내 후기 삭제'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {viewerIndex !== null && (
        <PhotoViewer
          photos={viewerPhotos}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </section>
  )
}
