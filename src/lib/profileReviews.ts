import type { ReviewStats } from '../types/database'
import {
  hydrateActivityReviewRows,
  type ActivityReviewPage,
  type ActivityReviewRow,
} from './activityReviews'
import { getSupabaseClient } from './supabase'

interface UserReviewStatsRow {
  visited_restaurant_count: number
  review_count: number
  photo_count: number
  average_rating: number | null
}

interface UserRestaurantRow {
  restaurant_id: string
}

// Without a user ID the database uses the signed-in account.
export async function loadReviewStats(userId?: string): Promise<ReviewStats> {
  const client = getSupabaseClient()
  const query = userId
    ? client.rpc('get_user_review_stats', { p_user_id: userId })
    : client.rpc('get_my_review_stats')
  const { data, error } = await query.single()
  if (error || !data) {
    throw new Error('방문 통계를 불러오지 못했습니다.')
  }

  const row = data as UserReviewStatsRow
  return {
    visitedRestaurantCount: Number(row.visited_restaurant_count),
    reviewCount: Number(row.review_count),
    photoCount: Number(row.photo_count),
    averageRating:
      row.average_rating === null ? null : Number(row.average_rating),
  }
}

export async function loadProfileReviewPage(
  userId: string | undefined,
  limit: number,
  offset: number,
): Promise<ActivityReviewPage> {
  const client = getSupabaseClient()
  const params = { p_limit: limit, p_offset: offset }
  const { data, error } = userId
    ? await client.rpc('list_user_reviews', { ...params, p_user_id: userId })
    : await client.rpc('list_my_reviews', params)
  if (error) {
    throw new Error('후기를 불러오지 못했습니다.')
  }

  return hydrateActivityReviewRows((data ?? []) as ActivityReviewRow[])
}

export async function loadUserRestaurantIds(userId: string): Promise<string[]> {
  const { data, error } = await getSupabaseClient().rpc(
    'list_user_restaurant_ids',
    { p_user_id: userId },
  )
  if (error) {
    throw new Error('작성자의 지도 기록을 불러오지 못했습니다.')
  }

  return ((data ?? []) as UserRestaurantRow[]).map((row) => row.restaurant_id)
}
