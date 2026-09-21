import { getSupabaseClient } from './supabase'

export async function authenticatedFetch(url: string): Promise<Response> {
  const { data, error } = await getSupabaseClient().auth.getSession()
  if (error || !data.session) throw new Error('다시 로그인해 주세요.')
  return fetch(url, {
    headers: { Authorization: `Bearer ${data.session.access_token}` },
    signal: AbortSignal.timeout(25_000),
  })
}
