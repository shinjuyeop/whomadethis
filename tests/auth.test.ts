import { beforeEach, expect, it, vi } from 'vitest'
import { signUpWithEmail } from '../src/lib/auth'
import { authenticatedFetch } from '../src/lib/authenticatedFetch'

const mocks = vi.hoisted(() => ({ signUp: vi.fn(), getSession: vi.fn() }))
vi.mock('../src/lib/supabase', () => ({
  getSupabaseClient: () => ({ auth: mocks }),
}))
beforeEach(() => {
  vi.restoreAllMocks()
})

it('treats signup requiring email confirmation as a successful pending signup', async () => {
  mocks.signUp.mockResolvedValue({
    data: { session: null, user: { id: 'new-user' } },
    error: null,
  })
  expect(
    await signUpWithEmail('test@example.com', 'test-password', 'tester'),
  ).toEqual({ requiresEmailConfirmation: true })
})

it('retains immediate login when email confirmation is disabled', async () => {
  mocks.signUp.mockResolvedValue({
    data: { session: { access_token: 'token' } },
    error: null,
  })
  expect(
    await signUpWithEmail('test@example.com', 'test-password', 'tester'),
  ).toEqual({
    requiresEmailConfirmation: false,
    session: { access_token: 'token' },
  })
})

it('still rejects actual signup failures', async () => {
  mocks.signUp.mockResolvedValue({ data: {}, error: { code: 'weak_password' } })
  await expect(
    signUpWithEmail('test@example.com', 'weak', 'tester'),
  ).rejects.toThrow('더 안전한 비밀번호')
})

it('includes the current session token in requests to the proxy', async () => {
  mocks.getSession.mockResolvedValue({
    data: { session: { access_token: 'fresh-token' } },
    error: null,
  })
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{}'))
  await authenticatedFetch('/api/naver-search?q=test')
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/naver-search?q=test',
    expect.objectContaining({
      headers: { Authorization: 'Bearer fresh-token' },
    }),
  )
})

it('does not issue an unauthenticated request when the session has expired', async () => {
  mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{}'))
  await expect(authenticatedFetch('/api/naver-search?q=test')).rejects.toThrow(
    '다시 로그인',
  )
  expect(fetchMock).not.toHaveBeenCalled()
})
