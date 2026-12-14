import { useCallback, useEffect, useRef, useState } from 'react'
import { FEED_PAGE_SIZE, loadFeedWindow, loadRecentReviewPage, mergeFeedPages } from '../lib/feed'
import type { ActivityReview } from '../types/database'
import { useRealtime } from './useRealtime'

type FeedStatus = 'loading' | 'ready' | 'error'

export function useFeedReviews(initialCount = FEED_PAGE_SIZE) {
  const { revision } = useRealtime()
  const [items, setItems] = useState<ActivityReview[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [status, setStatus] = useState<FeedStatus>('loading')
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const loadedCountRef = useRef(initialCount)
  const requestIdRef = useRef(0)

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current
    try {
      const page = await loadFeedWindow(loadedCountRef.current)
      if (requestId !== requestIdRef.current) return
      setItems(page.items)
      loadedCountRef.current = page.items.length
      setTotalCount(page.totalCount)
      setStatus('ready')
      setErrorMessage('')
    } catch {
      if (requestId !== requestIdRef.current) return
      setErrorMessage('최근 기록을 불러오지 못했습니다.')
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [revision, refresh])

  function reload() {
    if (!items.length) setStatus('loading')
    setErrorMessage('')
    return refresh()
  }

  const loadMore = useCallback(async () => {
    if (isLoadingMore || items.length >= totalCount) return
    const requestId = ++requestIdRef.current
    loadedCountRef.current = items.length + FEED_PAGE_SIZE
    setIsLoadingMore(true)
    setErrorMessage('')
    try {
      const page = await loadRecentReviewPage(FEED_PAGE_SIZE, items.length)
      if (requestId !== requestIdRef.current) return
      const merged = mergeFeedPages(items, page.items)
      setItems(merged)
      loadedCountRef.current = merged.length
      setTotalCount(page.totalCount)
    } catch {
      if (requestId !== requestIdRef.current) return
      loadedCountRef.current = items.length
      setErrorMessage('기록을 더 불러오지 못했습니다.')
    } finally {
      setIsLoadingMore(false)
    }
  }, [isLoadingMore, items, totalCount])

  return {
    items,
    status,
    errorMessage,
    hasMore: items.length < totalCount,
    isLoadingMore,
    reload,
    loadMore,
  }
}
