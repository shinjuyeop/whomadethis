import { useEffect, useRef, useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router-dom'
import { BackLink } from '../components/BackLink'
import { AppIcon } from '../components/AppIcon'
import type { AuthenticatedOutletContext } from '../components/AuthenticatedApp'
import { RestaurantDetail } from '../components/RestaurantDetail'
import { ReviewEditor } from '../components/ReviewEditor'
import { useRealtime } from '../hooks/useRealtime'
import {
  restaurantToSearchResult,
  useReviewWorkflow,
} from '../hooks/useReviewWorkflow'
import { loadRestaurant } from '../lib/restaurants'
import type { Restaurant } from '../types/database'

type PageStatus = 'loading' | 'ready' | 'missing' | 'error'

export function RestaurantPage() {
  const { restaurantId = '' } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { profile } = useOutletContext<AuthenticatedOutletContext>()
  const revision = useRealtime('restaurants', 'reviews')
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [status, setStatus] = useState<PageStatus>('loading')
  const [refreshKey, setRefreshKey] = useState(0)
  const [notice, setNotice] = useState('')
  const page = useRef<HTMLElement>(null)
  const mapPath = `/map?restaurant=${encodeURIComponent(restaurantId)}`

  useEffect(() => {
    const previous = document.activeElement
    page.current?.focus({ preventScroll: true })
    return () => {
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const originalTitle = document.title
    if (restaurant) document.title = `${restaurant.name} · whomadethis`
    return () => { document.title = originalTitle }
  }, [restaurant])

  useEffect(() => {
    let active = true
    void loadRestaurant(restaurantId)
      .then((nextRestaurant) => {
        if (!active) return
        setRestaurant(nextRestaurant)
        setStatus(nextRestaurant ? 'ready' : 'missing')
      })
      .catch(() => {
        if (active) setStatus('error')
      })
    return () => {
      active = false
    }
  }, [restaurantId, revision, refreshKey])

  function updateReviews(message: string) {
    setNotice(message)
    setRefreshKey((key) => key + 1)
  }

  const workflow = useReviewWorkflow({
    userId: profile.id,
    onSaved: ({ message }) => updateReviews(message),
  })

  return (
    <main className="restaurant-page content-page" tabIndex={-1} ref={page} aria-label="가게 상세">
      <div className="restaurant-page-column">
        <nav className="detail-nav" aria-label="가게 탐색">
          <BackLink escapeToGoBack />
          {restaurant && state?.backLabel !== '지도' && (
            <Link className="detail-map-link" to={mapPath}>
              <AppIcon name="map" /> 지도 보기
            </Link>
          )}
        </nav>

        {status === 'loading' && <div className="content-loading">음식점 정보를 불러오는 중…</div>}
        {status === 'error' && (
          <div className="content-error" role="alert">
            <p>음식점 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
            <button type="button" onClick={() => {
              setStatus('loading')
              setRefreshKey((key) => key + 1)
            }}>다시 시도</button>
          </div>
        )}
        {status === 'missing' && (
          <div className="empty-state"><strong>음식점을 찾을 수 없어요.</strong></div>
        )}
        {status === 'ready' && restaurant && (
          <RestaurantDetail
            restaurant={restaurant}
            currentUserId={profile.id}
            refreshKey={refreshKey}
            notice={notice}
            onClearNotice={() => setNotice('')}
            onAddReview={() => workflow.openNew(restaurantToSearchResult(restaurant))}
            onEditReview={(review) => workflow.openEdit(restaurant, review)}
            onReviewsChanged={() => updateReviews('방문 기록을 삭제했습니다.')}
          />
        )}
      </div>

      {workflow.editor && (
        <ReviewEditor
          key={workflow.editor.review?.id ?? `${workflow.editor.target.title}-new`}
          restaurantName={workflow.editor.target.title}
          restaurantAddress={workflow.editor.target.roadAddress || workflow.editor.target.address}
          review={workflow.editor.review}
          onAddressSelect={() => {
            workflow.closeEditor()
            navigate(mapPath)
          }}
          onSubmit={workflow.submit}
          onClose={workflow.closeEditor}
        />
      )}
    </main>
  )
}
