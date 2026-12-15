import { useLayoutEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { restaurantLink } from '../lib/restaurantNavigation'
import type { Restaurant } from '../types/database'
import { AppIcon } from './AppIcon'

interface RestaurantRowsProps {
  restaurants: Restaurant[]
  selectedId?: string
}

function RestaurantRows({ restaurants, selectedId }: RestaurantRowsProps) {
  const location = useLocation()
  return (
    <ul className="viewport-restaurant-list">
      {restaurants.map((restaurant) => {
        const hasRating =
          restaurant.reviewCount > 0 && restaurant.averageRating !== null
        return (
          <li key={restaurant.id}>
            <Link
              {...restaurantLink(restaurant.id, location, '이 지역의 기록')}
              aria-current={restaurant.id === selectedId ? 'location' : undefined}
            >
              <span className="viewport-restaurant-copy">
                <strong>
                  {restaurant.id === selectedId && <AppIcon name="pin" />}
                  {restaurant.name}
                </strong>
                <small>
                  {restaurant.category?.replace(/\s*>\s*/g, ' · ') || '음식점'}
                </small>
                <span>
                  {restaurant.roadAddress ||
                    restaurant.address ||
                    '주소 정보 없음'}
                </span>
              </span>
              <span className="viewport-restaurant-stats">
                {hasRating && <strong>전체 평균 {restaurant.averageRating?.toFixed(1)}</strong>}
                <small>후기 {restaurant.reviewCount}개</small>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

interface ViewportRestaurantListProps extends RestaurantRowsProps {
  status: 'loading' | 'success' | 'error'
}

export function ViewportRestaurantList({
  restaurants,
  selectedId,
  status,
}: ViewportRestaurantListProps) {
  return (
    <section
      className="viewport-restaurant-section"
      aria-labelledby="viewport-restaurant-title"
    >
      <header>
        <h2 id="viewport-restaurant-title">
          이 지역의 기록 <span>{restaurants.length}곳</span>
        </h2>
      </header>
      {status === 'loading' ? (
        <p className="viewport-restaurant-state">기록을 불러오는 중…</p>
      ) : restaurants.length === 0 ? (
        <p className="viewport-restaurant-state">
          지도를 움직여 친구들의 기록을 찾아보세요.
        </p>
      ) : (
        <RestaurantRows restaurants={restaurants} selectedId={selectedId} />
      )}
    </section>
  )
}

interface ViewportRestaurantSheetProps extends RestaurantRowsProps {
  onClose: () => void
  inactive: boolean
}

export function ViewportRestaurantSheet({
  restaurants,
  selectedId,
  inactive,
  onClose,
}: ViewportRestaurantSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const lastRow = useRef<HTMLAnchorElement | null>(null)

  useLayoutEffect(() => {
    if (inactive) return
    const sheet = dialog.current
    if (!sheet) return
    sheet.showModal()
    lastRow.current?.focus({ preventScroll: true })
    return () => sheet.close()
  }, [inactive])

  return (
    <dialog
      ref={dialog}
      className="viewport-sheet-backdrop"
      aria-labelledby="viewport-sheet-title"
      onCancel={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
        // WebKit can skip links during native Tab navigation.
        event.preventDefault()
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]'))
        const index = controls.findIndex((element) => element === event.target)
        const next = index + (event.shiftKey ? -1 : 1)
        controls[(next + controls.length) % controls.length].focus()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
        if (event.target instanceof Element) lastRow.current = event.target.closest('a')
      }}
    >
      <section className="viewport-sheet">
        <header>
          <h2 id="viewport-sheet-title">
            이 지역의 기록 <span>{restaurants.length}곳</span>
          </h2>
          <button
            type="button"
            aria-label="이 지역의 기록 닫기"
            onClick={onClose}
          >
            <AppIcon name="x" />
          </button>
        </header>
        <RestaurantRows restaurants={restaurants} selectedId={selectedId} />
      </section>
    </dialog>
  )
}
