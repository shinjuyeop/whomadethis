import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { requestPasswordReset, signUpWithEmail, updatePassword } from '../src/lib/auth'
import { authenticatedFetch } from '../src/lib/authenticatedFetch'

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  getSession: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
}))
vi.mock('../src/lib/supabase', () => ({
  getSupabaseClient: () => ({ auth: mocks }),
}))
beforeEach(() => {
  vi.restoreAllMocks()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

it('sends recovery mail back to the password page on the current app origin', async () => {
  vi.stubGlobal('window', { location: { origin: 'https://whomadethis.example' } })
  mocks.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })

  await requestPasswordReset(' friend@example.com ')

  expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith('friend@example.com', {
    redirectTo: 'https://whomadethis.example/reset-password',
  })
})

it('does not reveal whether an email belongs to an account', async () => {
  vi.stubGlobal('window', { location: { origin: 'https://whomadethis.example' } })
  mocks.resetPasswordForEmail.mockResolvedValue({ error: { code: 'user_not_found' } })

  await expect(requestPasswordReset('unknown@example.com')).resolves.toBeUndefined()
})

it('reports delivery rate limits instead of claiming the recovery mail was sent', async () => {
  vi.stubGlobal('window', { location: { origin: 'https://whomadethis.example' } })
  mocks.resetPasswordForEmail.mockResolvedValue({ error: { code: 'over_email_send_rate_limit' } })

  await expect(requestPasswordReset('friend@example.com')).rejects.toThrow('요청이 많습니다')
})

it('changes the password of the authenticated user without trimming it', async () => {
  mocks.updateUser.mockResolvedValue({ data: { user: { id: 'recovered-user' } }, error: null })

  await updatePassword(' new password ')

  expect(mocks.updateUser).toHaveBeenCalledWith({ password: ' new password ' })
})

it.each([
  ['same_password', '기존 비밀번호와 다른'],
  ['weak_password', '더 안전한 비밀번호'],
  ['session_not_found', '복구 메일을 다시 요청'],
  ['reauthentication_needed', '복구 메일을 다시 요청'],
])('reports password update failure %s without showing success', async (code, message) => {
  mocks.updateUser.mockResolvedValue({ error: { code } })

  await expect(updatePassword('replacement-password')).rejects.toThrow(message)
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
