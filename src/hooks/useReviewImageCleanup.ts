import { useEffect } from 'react'
import { flushReviewImageCleanup } from '../lib/reviewImageCleanup'

export function useReviewImageCleanup(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return
    let running = false
    const retry = () => {
      if (running) return
      running = true
      void flushReviewImageCleanup().finally(() => {
        running = false
      })
    }
    retry()
    const timer = window.setInterval(retry, 60_000)
    window.addEventListener('online', retry)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', retry)
    }
  }, [userId])
}
