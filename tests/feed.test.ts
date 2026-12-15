import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadFeedWindow, loadRecentReviewPage, mergeFeedPages } from '../src/lib/feed'
import { loadProfileReviewPage, loadReviewStats } from '../src/lib/profileReviews'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../src/lib/supabase', () => ({
  getSupabaseClient: () => ({ rpc }),
}))

function rows(offset: number, count: number, total: number) {
  return {
    data: Array.from({ length: count }, (_, index) => ({
      id: String(offset + index),
      total_count: total,
      photos: [],
    })),
    error: null,
  }
}

beforeEach(() => {
  rpc.mockReset()
})

describe('feed restoration', () => {
  it.each([
    [undefined, 'list_my_reviews', {}],
    ['friend', 'list_user_reviews', { p_user_id: 'friend' }],
  ] as const)('keeps more than 100 reviews on refresh for %s', async (id, fn, params) => {
    rpc.mockResolvedValueOnce(rows(0, 100, 140))
      .mockResolvedValueOnce(rows(100, 20, 140))
    const page = await loadFeedWindow(120, (limit, offset) =>
      loadProfileReviewPage(id, limit, offset))
    expect(rpc.mock.calls).toEqual([
      [fn, { ...params, p_limit: 100, p_offset: 0 }],
      [fn, { ...params, p_limit: 20, p_offset: 100 }],
    ])
    expect(page.items).toHaveLength(120)
    expect(page.totalCount).toBe(140)
  })

  it('distinguishes a missing average from a score in profile statistics', async () => {
    const stats = { visited_restaurant_count: 0, review_count: 0, photo_count: 0 }
    rpc.mockReturnValueOnce({ single: async () => ({ data: { ...stats, average_rating: null } }) })
      .mockReturnValueOnce({ single: async () => ({ data: { ...stats, average_rating: '4.2' } }) })
    expect((await loadReviewStats()).averageRating).toBeNull()
    expect((await loadReviewStats('friend')).averageRating).toBe(4.2)
    expect(rpc.mock.calls).toEqual([
      ['get_my_review_stats'],
      ['get_user_review_stats', { p_user_id: 'friend' }],
    ])
  })

  it('loads a full first page after a previously short feed', async () => {
    rpc.mockResolvedValueOnce(rows(0, 6, 6))
    const page = await loadFeedWindow(3)
    expect(rpc).toHaveBeenCalledWith('list_recent_reviews', { p_limit: 20, p_offset: 0 })
    expect(page.items).toHaveLength(6)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('restores past the 100-row RPC limit without loading the entire feed', async () => {
    rpc.mockResolvedValueOnce(rows(0, 100, 201))
      .mockResolvedValueOnce(rows(100, 27, 201))
    const page = await loadFeedWindow(127)
    expect(rpc).toHaveBeenNthCalledWith(1, 'list_recent_reviews', { p_limit: 100, p_offset: 0 })
    expect(rpc).toHaveBeenNthCalledWith(2, 'list_recent_reviews', { p_limit: 27, p_offset: 100 })
    expect(page.totalCount).toBe(201)
    expect(page.items).toHaveLength(127)
    expect(page.items[120].id).toBe('120')
  })

  it('keeps one copy of a review when a new post shifts a page boundary', async () => {
    rpc.mockResolvedValueOnce(rows(0, 20, 40))
      .mockResolvedValueOnce(rows(19, 20, 41))
    const first = await loadFeedWindow(20)
    const second = await loadRecentReviewPage(20, 20)
    const merged = mergeFeedPages(first.items, second.items)
    expect(merged.map((item) => item.id)).toEqual(
      Array.from({ length: 39 }, (_, index) => String(index)),
    )
  })

  it('stops if the next page disappears while restoring', async () => {
    rpc.mockResolvedValueOnce(rows(0, 100, 110))
      .mockResolvedValueOnce(rows(100, 0, 0))
    const page = await loadFeedWindow(110)
    expect(page.items).toHaveLength(100)
    expect(rpc).toHaveBeenCalledTimes(2)
  })
})
