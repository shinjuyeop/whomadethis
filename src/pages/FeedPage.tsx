import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import { ActivityReviewItem } from '../components/ActivityReviewItem'
import type { AuthenticatedOutletContext } from '../components/AuthenticatedApp'
import { useFeedReviews } from '../hooks/useFeedReviews'

export function FeedPage() {
  const { feedPositions, profile } = useOutletContext<AuthenticatedOutletContext>()
  const location = useLocation()
  const entry = profile.id + ':' + (location.state?.feedKey ?? location.key)
  const [saved] = useState(() => feedPositions.get(entry))
  const scroller = useRef<HTMLElement>(null)
  const restored = useRef(false)
  const {
    items,
    status,
    errorMessage,
    hasMore,
    isLoadingMore,
    reload,
    loadMore,
  } = useFeedReviews(saved?.count)

  useLayoutEffect(() => {
    const container = scroller.current
    if (!container || !saved || restored.current || status !== 'ready') return
    restored.current = true
    const anchor = Array.from(container.querySelectorAll<HTMLElement>('[data-review-id]'))
      .find((row) => row.dataset.reviewId === saved.anchorId)
    container.scrollTop = anchor
      ? anchor.getBoundingClientRect().top - container.getBoundingClientRect().top - saved.anchorOffset
      : saved.scrollTop
  }, [saved, status])

  useLayoutEffect(() => {
    const container = scroller.current
    if (!container) return
    return () => {
      const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-review-id]'))
      if (!rows.length) return
      const top = container.getBoundingClientRect().top
      const anchor = rows.find((row) => row.getBoundingClientRect().bottom > top)
      // A friend may have posted while the detail screen was open.
      feedPositions.set(entry, {
        count: rows.length,
        scrollTop: container.scrollTop,
        anchorId: anchor?.dataset.reviewId,
        anchorOffset: (anchor?.getBoundingClientRect().top ?? top) - top,
        expanded: rows.filter((row) => row.querySelector('[aria-expanded="true"]'))
          .map((row) => row.dataset.reviewId!),
      })
      if (feedPositions.size > 10) {
        const oldest = feedPositions.keys().next().value
        if (oldest) feedPositions.delete(oldest)
      }
    }
  }, [entry, feedPositions])

  return (
    <main ref={scroller} className="content-page feed-page">
      <div className="content-column">
        <header className="page-heading">
          <h1>최근 후기</h1>
        </header>

        <div aria-live="polite">
          {status === 'loading' && <div className="content-loading">최근 기록을 불러오는 중…</div>}
          {status === 'error' && items.length === 0 && (
            <div className="content-error" role="alert">
              <p>{errorMessage} 잠시 후 다시 시도해 주세요.</p>
              <button type="button" onClick={() => void reload()}>다시 시도</button>
            </div>
          )}
          {status === 'ready' && items.length === 0 && (
            <div className="empty-state">
              <strong>아직 방문 기록이 없어요.</strong>
              <p>지도에서 첫 기록을 남겨보세요.</p>
              <Link to="/map">지도 보기</Link>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="activity-list">
            {items.map((review) => (
              <ActivityReviewItem
                key={review.id}
                review={review}
                initiallyExpanded={saved?.expanded.includes(review.id)}
              />
            ))}
          </div>
        )}

        {errorMessage && items.length > 0 && <p className="load-more-error" role="alert">{errorMessage}</p>}
        {hasMore && (
          <button
            className="load-more-button"
            type="button"
            disabled={isLoadingMore}
            onClick={() => void loadMore()}
          >
            {isLoadingMore ? '불러오는 중…' : '더 보기'}
          </button>
        )}
      </div>
    </main>
  )
}
