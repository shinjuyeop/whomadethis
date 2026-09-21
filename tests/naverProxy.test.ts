import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { executeNaverProxy, type NaverEndpoint } from '../server/naverProxy'
import searchHandler from '../api/naver-search'
import geocodeHandler from '../api/naver-geocode'
import reverseHandler from '../api/naver-reverse-geocode'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  quota: vi.fn(),
  createClient: vi.fn(),
  rpc: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }))
const env = {
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'test-public-key',
  NAVER_API_HUB_CLIENT_ID: 'test-search-id',
  NAVER_API_HUB_CLIENT_SECRET: 'test-search-secret',
  NAVER_MAP_CLIENT_ID: 'test-map-id',
  NAVER_MAP_CLIENT_SECRET: 'test-map-secret',
}
const request = {
  method: 'GET',
  headers: { authorization: 'Bearer test-user-jwt' },
  query: { q: '식당', address: '서울시', latitude: '37', longitude: '127' },
}

beforeEach(() => {
  mocks.getUser.mockResolvedValue({
    data: { user: { id: 'user', is_anonymous: false } },
    error: null,
  })
  mocks.quota.mockResolvedValue({
    data: { allowed: true, retry_after: 0 },
    error: null,
  })
  mocks.rpc.mockReturnValue({ single: mocks.quota })
  mocks.createClient.mockReturnValue({
    auth: { getUser: mocks.getUser },
    rpc: mocks.rpc,
  })
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [] }))),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe.each<NaverEndpoint>(['search', 'geocode', 'reverse-geocode'])(
  '%s proxy protection',
  (endpoint) => {
    it('rejects missing credentials before any Auth or upstream request', async () => {
      const result = await executeNaverProxy(
        endpoint,
        { ...request, headers: {} },
        env,
      )
      expect(result.status).toBe(401)
      expect(mocks.createClient).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    })
    it('rejects invalid sessions without consuming quota or calling NAVER', async () => {
      mocks.getUser.mockResolvedValue({
        data: { user: null },
        error: { status: 401 },
      })
      expect((await executeNaverProxy(endpoint, request, env)).status).toBe(401)
      expect(mocks.rpc).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    })
    it('rejects anonymous Supabase users', async () => {
      mocks.getUser.mockResolvedValue({
        data: { user: { is_anonymous: true } },
        error: null,
      })
      expect((await executeNaverProxy(endpoint, request, env)).status).toBe(401)
      expect(fetch).not.toHaveBeenCalled()
    })
    it('honors the shared quota and includes Retry-After', async () => {
      mocks.quota.mockResolvedValue({
        data: { allowed: false, retry_after: 42 },
        error: null,
      })
      expect(await executeNaverProxy(endpoint, request, env)).toMatchObject({
        status: 429,
        headers: { 'Retry-After': '42' },
      })
      expect(fetch).not.toHaveBeenCalled()
    })
    it('fails closed if the quota database is unavailable', async () => {
      mocks.quota.mockResolvedValue({
        data: null,
        error: { message: 'private details' },
      })
      const result = await executeNaverProxy(endpoint, request, env)
      expect(result.status).toBe(503)
      expect(JSON.stringify(result)).not.toContain('private details')
      expect(fetch).not.toHaveBeenCalled()
    })
    it('rejects unsupported methods', async () => {
      expect(
        await executeNaverProxy(endpoint, { ...request, method: 'POST' }, env),
      ).toMatchObject({ status: 405, headers: { Allow: 'GET' } })
      expect(mocks.createClient).not.toHaveBeenCalled()
    })
  },
)

it('validates the user JWT and consumes quota before a successful search', async () => {
  expect((await executeNaverProxy('search', request, env)).status).toBe(200)
  expect(mocks.getUser).toHaveBeenCalledWith('test-user-jwt')
  expect(mocks.createClient).toHaveBeenCalledWith(
    env.VITE_SUPABASE_URL,
    env.VITE_SUPABASE_PUBLISHABLE_KEY,
    expect.objectContaining({
      global: expect.objectContaining({
        headers: { Authorization: 'Bearer test-user-jwt' },
      }),
    }),
  )
  expect(mocks.rpc).toHaveBeenCalledWith('consume_naver_api_quota')
  expect(fetch).toHaveBeenCalledOnce()
})

it('reports Auth service outages as retryable, not an invalid login', async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { status: 503 },
  })
  expect((await executeNaverProxy('search', request, env)).status).toBe(503)
  expect(fetch).not.toHaveBeenCalled()
})

it('forwards authenticated geocoding requests after quota validation', async () => {
  vi.mocked(fetch).mockResolvedValue(
    new Response(
      JSON.stringify({ status: 'OK', addresses: [{ x: '127.0', y: '37.0' }] }),
    ),
  )
  expect(await executeNaverProxy('geocode', request, env)).toMatchObject({
    status: 200,
    body: { latitude: 37, longitude: 127 },
  })
  expect(mocks.rpc).toHaveBeenCalledWith('consume_naver_api_quota')
  expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain(
    '/map-geocode/v2/geocode',
  )
})

it('forwards authenticated reverse geocoding requests after quota validation', async () => {
  vi.mocked(fetch).mockResolvedValue(
    new Response(
      JSON.stringify({
        results: [
          {
            region: {
              area1: { name: '서울특별시' },
              area2: { name: '종로구' },
            },
          },
        ],
      }),
    ),
  )
  expect(
    await executeNaverProxy('reverse-geocode', request, env),
  ).toMatchObject({ status: 200, body: { label: '서울특별시 종로구' } })
  expect(mocks.rpc).toHaveBeenCalledWith('consume_naver_api_quota')
  expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain(
    '/map-reversegeocode/v2/gc',
  )
})

it.each([searchHandler, geocodeHandler, reverseHandler])(
  'protects the production entrypoint',
  async (handler) => {
    const response = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn() }
    response.status.mockReturnValue(response)
    await handler({ ...request, headers: {} }, response)
    expect(response.status).toHaveBeenCalledWith(401)
    expect(response.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store')
    expect(fetch).not.toHaveBeenCalled()
  },
)
