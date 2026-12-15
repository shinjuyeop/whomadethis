import { useCallback, useEffect, useRef, useState } from 'react'
import { FEED_PAGE_SIZE, loadFeedWindow, mergeFeedPages } from '../lib/feed'
import { loadProfile } from '../lib/profiles'
import { loadProfileReviewPage, loadReviewStats } from '../lib/profileReviews'
import { sharedTables } from '../lib/realtimeContext'
import type { ActivityReview, Profile, ReviewStats } from '../types/database'
import { useRealtime } from './useRealtime'

type Status = 'loading' | 'ready' | 'missing' | 'error'
const myTables = ['reviews', 'review_photos', 'restaurants'] as const

export function useProfileReviews(userId?: string) {
  const revision = useRealtime(...(userId ? sharedTables : myTables))
  const [profile, setProfile] = useState<Profile | null>(null)
  const [stats, setStats] = useState<ReviewStats | null>(null)
  const [items, setItems] = useState<ActivityReview[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [status, setStatus] = useState<Status>('loading')
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const requestId = useRef(0)
  const loadedCount = useRef(0)

  const refresh = useCallback(async () => {
    const id = ++requestId.current
    try {
      const [nextProfile, nextStats, page] = await Promise.all([
        userId ? loadProfile(userId) : null,
        loadReviewStats(userId),
        loadFeedWindow(loadedCount.current, (limit, offset) =>
          loadProfileReviewPage(userId, limit, offset)),
      ])
      if (id !== requestId.current) return
      setProfile(nextProfile)
      setStats(nextStats)
      setItems(page.items)
      loadedCount.current = page.items.length
      setTotalCount(page.totalCount)
      setStatus(userId && !nextProfile ? 'missing' : 'ready')
      setErrorMessage('')
    } catch {
      if (id !== requestId.current) return
      setStatus('error')
      setErrorMessage(userId ? '프로필을 불러오지 못했습니다.' : '내 기록을 불러오지 못했습니다.')
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh, revision])

  function reload() {
    if (!stats) setStatus('loading')
    setErrorMessage('')
    return refresh()
  }

  async function loadMore() {
    if (isLoadingMore || items.length >= totalCount) return
    const id = ++requestId.current
    loadedCount.current = items.length + FEED_PAGE_SIZE
    setIsLoadingMore(true)
    setErrorMessage('')
    try {
      const page = await loadProfileReviewPage(userId, FEED_PAGE_SIZE, items.length)
      if (id !== requestId.current) return
      const merged = mergeFeedPages(items, page.items)
      loadedCount.current = merged.length
      setItems(merged)
      setTotalCount(page.totalCount)
    } catch {
      if (id !== requestId.current) return
      loadedCount.current = items.length
      setErrorMessage('후기를 더 불러오지 못했습니다.')
    } finally {
      setIsLoadingMore(false)
    }
  }

  return {
    profile, stats, items, status, errorMessage, reload,
    hasMore: items.length < totalCount,
    isLoadingMore,
    loadMore,
  }
}
