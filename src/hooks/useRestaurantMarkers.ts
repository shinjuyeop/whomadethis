import { useEffect, useRef } from 'react'
import type { Restaurant } from '../types/database'

interface MarkerEntry {
  marker: NaverMarkerInstance
  listener: NaverMapsEventListener
  restaurant: Restaurant
  selected: boolean
}

function restaurantIcon(maps: NaverMapsNamespace, restaurant: Restaurant, selected: boolean): NaverHtmlIcon {
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.restaurantId = restaurant.id
  button.className = selected ? 'restaurant-marker restaurant-marker--selected' : 'restaurant-marker'
  button.setAttribute('aria-label', `${restaurant.name} 후기 보기`)
  return {
    content: button.outerHTML,
    anchor: new maps.Point(22, selected ? 40 : 22),
  }
}

export function useRestaurantMarkers(
  map: NaverMapInstance | null,
  restaurants: Restaurant[],
  selectedId: string | undefined,
  onSelect: (restaurant: Restaurant) => void,
) {
  const entriesRef = useRef(new Map<string, MarkerEntry>())
  const onSelectRef = useRef(onSelect)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    if (!map) return
    const entries = entriesRef.current
    return () => {
      for (const { marker, listener } of entries.values()) {
        try {
          window.naver?.maps?.Event.removeListener(listener)
          marker.setMap(null)
        } catch {
          // The map may already be tearing down; stale overlays are discarded
          // with its container in that case.
        }
      }
      entries.clear()
    }
  }, [map])

  useEffect(() => {
    const maps = window.naver?.maps
    if (!map || !maps) return

    const entries = entriesRef.current
    const restaurantIds = new Set(restaurants.map(({ id }) => id))
    for (const [restaurantId, entry] of entries) {
      if (restaurantIds.has(restaurantId)) continue
      maps.Event.removeListener(entry.listener)
      entry.marker.setMap(null)
      entries.delete(restaurantId)
    }

    for (const restaurant of restaurants) {
      const selected = restaurant.id === selectedId
      const existing = entries.get(restaurant.id)
      if (existing) {
        if (existing.selected !== selected || existing.restaurant.name !== restaurant.name) {
          existing.marker.setIcon(restaurantIcon(maps, restaurant, selected))
          existing.marker.setZIndex(selected ? 1 : 0)
          existing.selected = selected
        }
        const locationChanged =
          existing.restaurant.latitude !== restaurant.latitude ||
          existing.restaurant.longitude !== restaurant.longitude
        existing.restaurant = restaurant
        if (locationChanged) {
          existing.marker.setPosition(
            new maps.LatLng(restaurant.latitude, restaurant.longitude),
          )
        }
        continue
      }

      const marker = new maps.Marker({
        map,
        position: new maps.LatLng(
          restaurant.latitude,
          restaurant.longitude,
        ),
        title: restaurant.name,
        icon: restaurantIcon(maps, restaurant, selected),
        zIndex: selected ? 1 : 0,
      })
      const entry: MarkerEntry = {
        marker,
        restaurant,
        selected,
        listener: maps.Event.addListener(marker, 'click', () => {
          const current = entriesRef.current.get(restaurant.id)
          if (current) onSelectRef.current(current.restaurant)
        }),
      }
      entries.set(restaurant.id, entry)
    }
  }, [map, restaurants, selectedId])
}
