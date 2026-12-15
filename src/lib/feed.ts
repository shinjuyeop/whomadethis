import {
  hydrateActivityReviewRows,
  type ActivityReviewPage,
  type ActivityReviewRow,
} from './activityReviews'
import { getSupabaseClient } from './supabase'

export const FEED_PAGE_SIZE = 20

// A new post can move the last row of one page to the start of the next.
export function mergeFeedPages(
  current: ActivityReviewPage['items'],
  next: ActivityReviewPage['items'],
) {
  const known = new Set(current.map((review) => review.id))
  return [...current, ...next.filter((review) => !known.has(review.id))]
}

// All three review lists cap each response at 100 rows.
export async function loadFeedWindow(
  count: number,
  loadPage: (limit: number, offset: number) => Promise<ActivityReviewPage> = loadRecentReviewPage,
): Promise<ActivityReviewPage> {
  const limit = Math.max(FEED_PAGE_SIZE, count)
  const page = await loadPage(Math.min(100, limit), 0)
  while (page.items.length < Math.min(limit, page.totalCount)) {
    const next = await loadPage(Math.min(100, limit - page.items.length), page.items.length)
    if (!next.items.length) break
    const items = mergeFeedPages(page.items, next.items)
    if (items.length === page.items.length) break
    page.items = items
    page.totalCount = next.totalCount
  }
  return page
}

export async function loadRecentReviewPage(
  limit = FEED_PAGE_SIZE,
  offset = 0,
): Promise<ActivityReviewPage> {
  const { data, error } = await getSupabaseClient().rpc(
    'list_recent_reviews',
    { p_limit: limit, p_offset: offset },
  )
  if (error) {
    throw new Error('최근 기록을 불러오지 못했습니다.')
  }

  return hydrateActivityReviewRows((data ?? []) as ActivityReviewRow[])
}
