import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router-dom'
import type { AuthenticatedOutletContext } from '../components/AuthenticatedApp'
import { AppIcon } from '../components/AppIcon'
import { NaverMap } from '../components/NaverMap'
import { RestaurantSearch } from '../components/RestaurantSearch'
import { ReviewEditor } from '../components/ReviewEditor'
import {
  ViewportRestaurantList,
  ViewportRestaurantSheet,
} from '../components/ViewportRestaurantList'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useAuthorMapFilter } from '../hooks/useAuthorMapFilter'
import { useReviewWorkflow } from '../hooks/useReviewWorkflow'
import { useRestaurants } from '../hooks/useRestaurants'
import { isLikelyRoadAddress } from '../lib/addressSearch'
import { normalizeRestaurantIdentity } from '../lib/naverSearch'
import { restaurantLink } from '../lib/restaurantNavigation'
import {
  RestaurantSelectionError,
  resolveRestaurantCoordinates,
} from '../lib/restaurants'
import { loadRestaurantReviews } from '../lib/reviews'
import type { Restaurant } from '../types/database'
import type { MapViewport } from '../types/map'
import type {
  LocatedRestaurantSearchResult,
  RestaurantSearchResult,
} from '../types/naverSearch'
import { RestaurantPage } from './RestaurantPage'

// Retain the live map only when the user opened this restaurant from it.
// A direct visit to a restaurant must not load the SDK or request location.
export function PlacesPage() {
  const { restaurantId } = useParams()
  const location = useLocation()
  const [mapSearch, setMapSearch] = useState(() => restaurantId ? null : location.search)
  // A reload on the detail URL drops the in-memory map, but history survives.
  if (!restaurantId && mapSearch === null) setMapSearch(location.search)

  return (
    <>
      {mapSearch !== null && <MapPage search={mapSearch} inactive={Boolean(restaurantId)} />}
      {restaurantId && <RestaurantPage key={restaurantId} />}
    </>
  )
}

function MapPage({ search, inactive }: { search: string; inactive: boolean }) {
  const { profile } = useOutletContext<AuthenticatedOutletContext>()
  const location = useLocation()
  const navigate = useNavigate()
  const isMobile = useMediaQuery('(max-width: 767px)')
  const params = new URLSearchParams(search)
  const requestedRestaurantId = params.get('restaurant')
  const requestedAuthorId = params.get('author')
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(
    requestedRestaurantId,
  )
  const [selectedSearchResult, setSelectedSearchResult] =
    useState<LocatedRestaurantSearchResult | null>(null)
  const searchLocationRequestRef = useRef(0)
  const [searchResetKey, setSearchResetKey] = useState(0)
  const [viewport, setViewport] = useState<MapViewport | null>(null)
  const [visibleRestaurants, setVisibleRestaurants] = useState<Restaurant[]>([])
  const [hasSearchResults, setHasSearchResults] = useState(false)
  const [isViewportSheetOpen, setIsViewportSheetOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const { restaurants, status, errorMessage, refresh } = useRestaurants()
  const authorFilter = useAuthorMapFilter(requestedAuthorId)
  const displayedRestaurants = useMemo(() => {
    if (!requestedAuthorId) return restaurants
    if (authorFilter.status !== 'ready') return []
    const restaurantIds = new Set(authorFilter.restaurantIds)
    return restaurants.filter((restaurant) => restaurantIds.has(restaurant.id))
  }, [authorFilter.restaurantIds, authorFilter.status, requestedAuthorId, restaurants])
  const selectedRestaurant =
    restaurants.find((restaurant) => restaurant.id === selectedRestaurantId) ??
    null
  const workflow = useReviewWorkflow({
    userId: profile.id,
    onSaved: async ({ restaurantId, message }) => {
      let nextMessage = message
      try {
        await refresh()
      } catch {
        nextMessage += ' 지도 정보는 잠시 후 다시 확인해 주세요.'
      }
      setSelectedRestaurantId(restaurantId)
      setSelectedSearchResult(null)
      setNotice(nextMessage)
    },
  })

  useEffect(() => {
    if (inactive) searchLocationRequestRef.current += 1
  }, [inactive])

  function openMarker(restaurant: Restaurant) {
    const { to, state } = restaurantLink(restaurant.id, location)
    navigate(to, { state })
  }

  const handleMapClick = useCallback(() => {
    searchLocationRequestRef.current += 1
    setSelectedRestaurantId(null)
    setSelectedSearchResult(null)
    setSearchResetKey((key) => key + 1)
    setHasSearchResults(false)
  }, [])

  const handleViewportChange = useCallback((nextViewport: MapViewport) => {
    setViewport(nextViewport)
  }, [])

  const handleVisibleRestaurantsChange = useCallback(
    (nextRestaurants: Restaurant[]) => {
      setVisibleRestaurants(nextRestaurants)
      if (nextRestaurants.length === 0) setIsViewportSheetOpen(false)
    },
    [],
  )

  const handleSearchResultsVisibilityChange = useCallback((visible: boolean) => {
    setHasSearchResults(visible)
  }, [])

  const handleClearSearchLocation = useCallback(() => {
    searchLocationRequestRef.current += 1
    setSelectedRestaurantId(null)
    setSelectedSearchResult(null)
  }, [])

  async function handleSearchLocate(result: RestaurantSearchResult) {
    const requestId = searchLocationRequestRef.current + 1
    searchLocationRequestRef.current = requestId
    setSelectedRestaurantId(null)
    setSelectedSearchResult(null)
    setIsViewportSheetOpen(false)
    setNotice('')

    try {
      const coordinate = await resolveRestaurantCoordinates(result)
      if (requestId !== searchLocationRequestRef.current) return
      setSelectedSearchResult({ ...result, ...coordinate, kind: 'search' })
    } catch (error) {
      if (requestId !== searchLocationRequestRef.current) return
      throw error instanceof RestaurantSelectionError
        ? error
        : new RestaurantSelectionError(
            '이 장소의 위치를 확인하지 못했습니다.',
          )
    }
  }

  async function handleAddressLocate(address: string) {
    const requestId = searchLocationRequestRef.current + 1
    searchLocationRequestRef.current = requestId
    setSelectedRestaurantId(null)
    setSelectedSearchResult(null)
    setIsViewportSheetOpen(false)
    setNotice('')

    const isRoadAddress = isLikelyRoadAddress(address)
    const target: RestaurantSearchResult = {
      title: '등록할 위치',
      category: null,
      address: isRoadAddress ? null : address,
      roadAddress: isRoadAddress ? address : null,
      latitude: null,
      longitude: null,
      link: null,
    }

    try {
      const coordinate = await resolveRestaurantCoordinates(target)
      if (requestId !== searchLocationRequestRef.current) return
      setSelectedSearchResult({ ...target, ...coordinate, kind: 'manual' })
    } catch (error) {
      if (requestId !== searchLocationRequestRef.current) return
      throw error instanceof RestaurantSelectionError
        ? error
        : new RestaurantSelectionError(
            '입력한 주소의 위치를 확인하지 못했습니다.',
          )
    }
  }

  const handleSearchResultPositionChange = useCallback(
    (coordinate: { latitude: number; longitude: number }) => {
      setSelectedSearchResult((current) =>
        current?.kind === 'manual'
          ? { ...current, ...coordinate }
          : current,
      )
    },
    [],
  )

  function handleManualReview() {
    if (selectedSearchResult?.kind !== 'manual') return
    workflow.openManual({
      ...selectedSearchResult,
      title: '',
    })
  }

  function findRestaurant(result: RestaurantSearchResult) {
    const resultKey = normalizeRestaurantIdentity(
      result.title,
      result.roadAddress || result.address,
    )
    return restaurants.find(
      (restaurant) => restaurant.sourceKey === resultKey,
    )
  }

  async function handleSearchReview(result: RestaurantSearchResult) {
    const requestId = ++searchLocationRequestRef.current
    const existingRestaurant = findRestaurant(result)
    if (!existingRestaurant) {
      workflow.openNew(result)
      return
    }

    setSelectedSearchResult(null)
    setSelectedRestaurantId(existingRestaurant.id)
    setNotice('')
    try {
      const reviews = await loadRestaurantReviews(existingRestaurant.id)
      if (requestId !== searchLocationRequestRef.current) return
      const currentUserReview = reviews.find(
        (review) => review.userId === profile.id,
      )
      if (currentUserReview) {
        workflow.openEdit(existingRestaurant, currentUserReview)
      } else {
        workflow.openNew(result)
      }
    } catch {
      if (requestId !== searchLocationRequestRef.current) return
      setNotice('기존 후기를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    }
  }

  return (
    <main className="map-page" inert={inactive}>
      <div className="map-layout">
        <aside className="map-sidebar" aria-label="음식점 검색과 선택 정보">
          <RestaurantSearch
            key={searchResetKey}
            viewport={viewport}
            manualLocation={
              selectedSearchResult?.kind === 'manual'
                ? selectedSearchResult
                : null
            }
            onLocate={handleSearchLocate}
            findRestaurant={findRestaurant}
            onLocateAddress={handleAddressLocate}
            onReview={handleSearchReview}
            onManualReview={handleManualReview}
            onClearLocation={handleClearSearchLocation}
            onResultsVisibilityChange={handleSearchResultsVisibilityChange}
          />

          {requestedAuthorId && (
            <div
              className={`map-author-filter map-author-filter--${authorFilter.status}`}
              role="status"
            >
              <div>
                <span>작성자 지도</span>
                <strong>
                  {authorFilter.status === 'loading'
                    ? '기록을 불러오는 중…'
                    : authorFilter.profile
                      ? `${authorFilter.profile.nickname}님의 기록만 표시`
                      : authorFilter.status === 'missing'
                        ? '프로필을 찾을 수 없어요'
                        : '기록을 불러오지 못했어요'}
                </strong>
                {authorFilter.status === 'ready' && (
                  <small>{displayedRestaurants.length}곳</small>
                )}
              </div>
              <Link to="/map">전체 지도</Link>
            </div>
          )}

          {selectedRestaurant && !hasSearchResults && (
            <Link
              className="map-place-link"
              {...restaurantLink(selectedRestaurant.id, location)}
            >
              <AppIcon name="pin" />
              <strong>{selectedRestaurant.name}</strong>
              후기 {selectedRestaurant.reviewCount}개
              <AppIcon name="arrow" />
            </Link>
          )}

          {notice && (
            <div className="home-notice" role="status">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')} aria-label="알림 닫기">
                <AppIcon name="x" />
              </button>
            </div>
          )}

          <div
            className={`restaurant-load-status restaurant-load-status--${status}`}
            aria-live="polite"
          >
            {status === 'loading' && <p>장소를 불러오는 중…</p>}
            {status === 'error' && (
              <div className="inline-error" role="alert">
                <p>{errorMessage}</p>
                <button type="button" onClick={() => void refresh().catch(() => undefined)}>
                  다시 시도
                </button>
              </div>
            )}
            {status === 'success' && !requestedAuthorId && restaurants.length === 0 && (
              <p>첫 기록을 남기면 지도에 장소가 나타나요.</p>
            )}
            {status === 'success' && !requestedAuthorId && restaurants.length > 0 && (
              <p>친구들이 남긴 장소 {restaurants.length}곳</p>
            )}
            {status === 'success' && requestedAuthorId && authorFilter.status === 'ready' && (
              <p>
                {authorFilter.profile?.nickname}님이 기록한 장소{' '}
                {displayedRestaurants.length}곳
              </p>
            )}
          </div>

          {!isMobile && !hasSearchResults && (
            <ViewportRestaurantList
              restaurants={visibleRestaurants}
              status={status}
            />
          )}
        </aside>

        <section className="map-canvas" aria-label="친구들의 맛집 지도">
          <NaverMap
            restaurants={displayedRestaurants}
            selectedRestaurant={selectedRestaurant}
            selectedSearchResult={selectedSearchResult}
            focusRestaurants={
              requestedAuthorId && authorFilter.status === 'ready'
                ? displayedRestaurants
                : null
            }
            skipInitialLocation={Boolean(
              requestedRestaurantId || requestedAuthorId || selectedRestaurantId,
            )}
            onSelectRestaurant={openMarker}
            onSearchResultPositionChange={handleSearchResultPositionChange}
            onMapClick={handleMapClick}
            onViewportChange={handleViewportChange}
            onVisibleRestaurantsChange={handleVisibleRestaurantsChange}
          />
          {isMobile && visibleRestaurants.length > 0 && (
            <button
              type="button"
              className="viewport-list-trigger"
              aria-label="이 지역의 기록 보기"
              aria-expanded={isViewportSheetOpen}
              onClick={() => setIsViewportSheetOpen(true)}
            >
              이 지역 {visibleRestaurants.length}곳
            </button>
          )}
        </section>
      </div>

      {isMobile && isViewportSheetOpen && visibleRestaurants.length > 0 && (
        <ViewportRestaurantSheet
          restaurants={visibleRestaurants}
          inactive={inactive}
          onClose={() => setIsViewportSheetOpen(false)}
        />
      )}

      {workflow.editor && (
        <ReviewEditor
          key={workflow.editor.review?.id ?? `${workflow.editor.target.title}-new`}
          restaurantName={workflow.editor.target.title}
          restaurantAddress={
            workflow.editor.target.roadAddress || workflow.editor.target.address
          }
          review={workflow.editor.review}
          isManualLocation={workflow.editor.isManualLocation}
          onAddressSelect={workflow.closeEditor}
          onSubmit={workflow.submit}
          onClose={workflow.closeEditor}
        />
      )}
    </main>
  )
}
