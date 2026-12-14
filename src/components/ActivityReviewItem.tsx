import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { formatRelativeTime, formatVisitedDate } from '../lib/date'
import type { ActivityReview } from '../types/database'
import { PhotoViewer } from './PhotoViewer'
import { AppIcon } from './AppIcon'
import { ReviewRating } from './ReviewRating'

interface ActivityReviewItemProps {
  review: ActivityReview
  compact?: boolean
  hideAuthor?: boolean
  initiallyExpanded?: boolean
  onEdit?: () => void
}

export function ActivityReviewItem({
  review,
  compact = false,
  hideAuthor = false,
  initiallyExpanded = false,
  onEdit,
}: ActivityReviewItemProps) {
  const visiblePhotos = review.photos.filter((photo) => photo.signedUrl)
  const isEditable = Boolean(onEdit)
  const showAuthor = !compact && !hideAuthor
  const restaurantAddress =
    review.restaurant.roadAddress || review.restaurant.address
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(initiallyExpanded)
  const [overflows, setOverflows] = useState(false)
  const content = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const paragraph = content.current
    if (!paragraph || expanded || compact) return
    const observer = new ResizeObserver(() => {
      setOverflows(paragraph.scrollHeight > paragraph.clientHeight + 1)
    })
    observer.observe(paragraph)
    return () => observer.disconnect()
  }, [compact, expanded, review.content])

  const rating = (
    <ReviewRating authorNickname={review.authorNickname} rating={review.rating} />
  )
  const viewerPhotos = visiblePhotos.map((photo, index) => ({
    url: photo.signedUrl ?? '',
    alt: `${review.restaurant.name} 방문 사진 ${index + 1}`,
  }))

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!onEdit || (event.key !== 'Enter' && event.key !== ' ')) return
    if ((event.target as HTMLElement).closest('a, button')) return
    event.preventDefault()
    onEdit()
  }

  function handleClick(event: MouseEvent<HTMLElement>) {
    if (!onEdit || (event.target as HTMLElement).closest('a, button')) return
    onEdit()
  }

  function toggleContent() {
    const paragraph = content.current
    const scroller = paragraph?.closest('.content-page')
    if (expanded && paragraph && scroller) {
      // Keep the app header in place when collapsing a long review.
      const offset = paragraph.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      if (offset < 0) scroller.scrollTop += offset
    }
    setExpanded(!expanded)
  }

  return (
    <article
      data-review-id={review.id}
      className={`activity-item${compact ? ' activity-item--compact' : ''}${isEditable ? ' activity-item--editable' : ''}`}
      role={isEditable ? 'button' : undefined}
      tabIndex={isEditable ? 0 : undefined}
      aria-label={isEditable ? `${review.restaurant.name} 후기 수정` : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <header className="activity-heading">
        {showAuthor && (
          <div className="activity-author-row">
            <Link
              className="activity-author-link"
              to={`/profiles/${encodeURIComponent(review.userId)}`}
              state={{ backLabel: '피드' }}
            >
              <span className="activity-avatar" aria-hidden="true">{Array.from(review.authorNickname)[0]}</span>
              <span className="activity-name">{review.authorNickname}</span>
            </Link>
            {rating}
            <time dateTime={review.createdAt}>
              {formatRelativeTime(review.createdAt)}
            </time>
          </div>
        )}
        <div className="activity-restaurant-row">
          {isEditable ? (
            <span className="activity-restaurant-name">{review.restaurant.name}</span>
          ) : (
            <Link
              to={`/restaurants/${review.restaurant.id}`}
              state={{ backLabel: hideAuthor ? '프로필' : '피드' }}
            >
              <span>{review.restaurant.name}</span>
              <AppIcon name="arrow" />
            </Link>
          )}
          {!showAuthor && rating}
        </div>
      </header>

      {visiblePhotos.length > 0 && (
        <div className={`activity-photos activity-photos--${Math.min(visiblePhotos.length, 2)}`}>
          {visiblePhotos.map((photo, index) => (
            isEditable ? (
              <span className="activity-photo" key={photo.id}>
                <img
                  src={photo.signedUrl ?? undefined}
                  alt={`${review.restaurant.name} 방문 사진 ${index + 1}`}
                  loading="lazy"
                />
              </span>
            ) : (
              <button
                key={photo.id}
                type="button"
                className="activity-photo-button"
                onClick={() => setViewerIndex(index)}
                aria-label={`${review.restaurant.name} 방문 사진 ${index + 1} 크게 보기`}
              >
                <img
                  src={photo.signedUrl ?? undefined}
                  alt={`${review.restaurant.name} 방문 사진 ${index + 1}`}
                  loading="lazy"
                />
              </button>
            )
          ))}
        </div>
      )}

      {review.content && (
        <>
          <p ref={content} className={`activity-content${expanded || compact ? '' : ' activity-content--collapsed'}`}>
            {review.content}
          </p>
          {!compact && (expanded || overflows) && (
            <button
              className="activity-expand"
              type="button"
              aria-expanded={expanded}
              onClick={toggleContent}
            >
              {expanded ? '접기' : '펼쳐 보기'}
            </button>
          )}
        </>
      )}
      <footer className="activity-meta">
        {restaurantAddress && (
          <address className="activity-address">
            <Link to={`/map?restaurant=${encodeURIComponent(review.restaurant.id)}`}>
              <AppIcon name="pin" />
              <span>{restaurantAddress}</span>
            </Link>
          </address>
        )}
        <time dateTime={review.visitedAt}>{formatVisitedDate(review.visitedAt)} 방문</time>
        {isEditable && <span className="activity-edit-label">후기 수정</span>}
      </footer>

      {viewerIndex !== null && (
        <PhotoViewer
          photos={viewerPhotos}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </article>
  )
}
