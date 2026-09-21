import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteReview, createVisitReview } from '../src/lib/reviews'
import { removeReviewImages, uploadReviewImages } from '../src/lib/reviewImages'
import { flushReviewImageCleanup } from '../src/lib/reviewImageCleanup'
import type { Review, ReviewPhoto } from '../src/types/database'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
}))
vi.mock('../src/lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: mocks.from,
    rpc: mocks.rpc,
    storage: { from: () => ({ remove: mocks.remove, upload: mocks.upload }) },
  }),
}))

const photo: ReviewPhoto = {
  id: 'photo-id',
  reviewId: 'review-id',
  storagePath: 'owner/review/photo.webp',
  sortOrder: 0,
  signedUrl: null,
}
const review: Review = {
  id: 'review-id',
  restaurantId: 'restaurant-id',
  userId: 'owner',
  authorNickname: 'owner',
  rating: 4.5,
  content: '',
  visitedAt: '2026-09-20',
  createdAt: '',
  updatedAt: '',
  photos: [photo],
}

beforeEach(() => {
  mocks.rpc.mockResolvedValue({ data: [], error: null })
  mocks.remove.mockResolvedValue({ data: [], error: null })
  mocks.upload.mockResolvedValue({ data: {}, error: null })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DB-first deletion', () => {
  it('never deletes files when deleting the review fails', async () => {
    mocks.from.mockReturnValue({
      delete: () => ({
        eq: () => ({
          select: () => ({
            maybeSingle: async () => ({ data: null, error: {} }),
          }),
        }),
      }),
    })
    await expect(deleteReview(review)).rejects.toThrow('삭제하지 못했습니다')
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('never deletes files when deleting photo metadata fails', async () => {
    mocks.from.mockReturnValue({
      delete: () => ({ in: async () => ({ error: {} }) }),
    })
    await expect(removeReviewImages([photo])).rejects.toThrow(
      '기존 사진은 유지',
    )
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('reports DB deletion as successful while failed Storage cleanup remains queued', async () => {
    mocks.from.mockReturnValue({
      delete: () => ({
        eq: () => ({
          select: () => ({
            maybeSingle: async () => ({ data: { id: review.id }, error: null }),
          }),
        }),
      }),
    })
    mocks.rpc.mockResolvedValue({
      data: [{ storage_path: photo.storagePath }],
      error: null,
    })
    mocks.remove.mockResolvedValue({
      data: null,
      error: { message: 'offline' },
    })
    await expect(deleteReview(review)).resolves.toBeUndefined()
    await vi.waitFor(() => expect(mocks.remove).toHaveBeenCalled())
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      'finish_review_image_cleanup',
      expect.anything(),
    )
  })

  it('retries durable jobs and acknowledges only after Storage responds', async () => {
    mocks.rpc.mockResolvedValue({
      data: [{ storage_path: photo.storagePath }],
      error: null,
    })
    mocks.remove.mockRejectedValueOnce(new Error('offline'))
    await flushReviewImageCleanup()
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      'finish_review_image_cleanup',
      expect.anything(),
    )
    await flushReviewImageCleanup()
    expect(mocks.rpc).toHaveBeenCalledWith('finish_review_image_cleanup', {
      p_paths: [photo.storagePath],
    })
  })
})

it('turns a duplicate RPC result into an actionable message without issuing an update', async () => {
  mocks.rpc.mockReturnValue({
    single: async () => ({ data: null, error: { code: '23505' } }),
  })
  await expect(
    createVisitReview(
      {
        title: 'place',
        category: null,
        address: 'address',
        roadAddress: null,
        latitude: 37,
        longitude: 127,
        link: null,
      },
      { rating: 4.5, content: 'draft', visitedAt: '2026-09-20' },
    ),
  ).rejects.toThrow('기존 내용은 유지')
  expect(mocks.from).not.toHaveBeenCalled()
})

it('reserves an upload and queues cleanup when metadata insertion fails', async () => {
  const bitmap = { width: 10, height: 10, close: vi.fn() }
  vi.stubGlobal('window', { createImageBitmap: true })
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap))
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ fillRect: vi.fn(), drawImage: vi.fn() }),
      toBlob: (callback: BlobCallback) =>
        callback(new Blob(['RIFF1234WEBP'], { type: 'image/webp' })),
    }),
  })
  mocks.from.mockReturnValue({
    insert: () => ({
      select: () => ({ single: async () => ({ data: null, error: {} }) }),
    }),
  })
  await expect(
    uploadReviewImages(
      'owner',
      'review-id',
      [new File(['image'], 'photo.png', { type: 'image/png' })],
      [],
    ),
  ).rejects.toThrow('사진 정보를 저장하지 못했습니다')
  expect(mocks.rpc).toHaveBeenCalledWith(
    'reserve_review_image_upload',
    expect.objectContaining({ p_review_id: 'review-id' }),
  )
  expect(mocks.rpc).toHaveBeenCalledWith(
    'cancel_review_image_upload',
    expect.objectContaining({
      p_storage_path: expect.stringMatching(/^owner\/review-id\//),
    }),
  )
  expect(mocks.rpc.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.upload.mock.invocationCallOrder[0],
  )
  expect(bitmap.close).toHaveBeenCalledOnce()
})
