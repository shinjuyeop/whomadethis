import { useEffect, useState } from 'react'
import { loadRestaurants } from '../lib/restaurants'
import type { Restaurant } from '../types/database'
import { useRealtime } from './useRealtime'

type LoadStatus = 'loading' | 'success' | 'error'

export function useRestaurants() {
  const revision = useRealtime('restaurants', 'reviews')
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [refreshKey, setRefreshKey] = useState(0)

  function refresh() {
    setStatus('loading')
    setRefreshKey((key) => key + 1)
  }

  useEffect(() => {
    let active = true
    void loadRestaurants()
      .then((result) => {
        if (!active) return
        setRestaurants(result)
        setStatus('success')
      })
      .catch(() => {
        if (active) setStatus('error')
      })

    return () => { active = false }
  }, [refreshKey, revision])

  return { restaurants, status, refresh }
}
