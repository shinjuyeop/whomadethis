import { createClient } from '@supabase/supabase-js'
import { executeNaverGeocode } from './naver-geocode-core.js'
import { executeNaverReverseGeocode } from './naver-reverse-geocode-core.js'
import { executeNaverSearch } from './naver-search-core.js'

export type NaverEndpoint = 'search' | 'geocode' | 'reverse-geocode'
export interface ProxyRequest {
  method?: string
  headers: { authorization?: string | string[] }
  query: Record<string, string | string[] | undefined>
}
export interface ProxyResponse {
  setHeader(name: string, value: string): unknown
  status(statusCode: number): ProxyResponse
  json(body: unknown): unknown
}
interface ProxyResult {
  status: number
  body: unknown
  headers?: Record<string, string>
}
type ProxyEnvironment = Record<string, string | undefined>

function errorResult(
  status: number,
  code: string,
  message: string,
): ProxyResult {
  return { status, body: { error: { code, message } } }
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export async function executeNaverProxy(
  endpoint: NaverEndpoint,
  request: ProxyRequest,
  env: ProxyEnvironment,
): Promise<ProxyResult> {
  if (request.method !== 'GET') {
    return {
      ...errorResult(405, 'METHOD_NOT_ALLOWED', 'GET 요청만 지원합니다.'),
      headers: { Allow: 'GET' },
    }
  }
  const authorization = request.headers.authorization
  const token =
    typeof authorization === 'string'
      ? /^Bearer ([^\s]+)$/i.exec(authorization)?.[1]
      : undefined
  if (!token) return errorResult(401, 'AUTH_REQUIRED', '로그인이 필요합니다.')

  const url = env.VITE_SUPABASE_URL?.trim()
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) {
    return errorResult(
      503,
      'AUTH_NOT_CONFIGURED',
      '서비스 연결 설정을 확인해 주세요.',
    )
  }

  try {
    // Verify with Auth; never trust unverified JWT claims from the browser.
    const client = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: { Authorization: `Bearer ${token}` },
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(8_000) }),
      },
    })
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user || data.user.is_anonymous) {
      if (error && (!error.status || error.status >= 500)) {
        return errorResult(
          503,
          'AUTH_UNAVAILABLE',
          '로그인 확인을 잠시 후 다시 시도해 주세요.',
        )
      }
      return errorResult(401, 'INVALID_SESSION', '다시 로그인해 주세요.')
    }
    const quota = await client
      .rpc('consume_naver_api_quota')
      .single<{ allowed: boolean; retry_after: number }>()
    if (quota.error || !quota.data || typeof quota.data.allowed !== 'boolean') {
      return errorResult(
        503,
        'QUOTA_UNAVAILABLE',
        '검색 서비스를 잠시 후 다시 이용해 주세요.',
      )
    }
    if (!quota.data.allowed) {
      const retryAfter = Number(quota.data.retry_after)
      return {
        ...errorResult(
          429,
          'RATE_LIMITED',
          '검색 요청이 많습니다. 잠시 후 다시 시도해 주세요.',
        ),
        headers: {
          'Retry-After': String(
            Number.isFinite(retryAfter)
              ? Math.max(1, Math.ceil(retryAfter))
              : 60,
          ),
        },
      }
    }

    const geocodingCredentials = {
      clientId: env.NAVER_MAP_CLIENT_ID,
      clientSecret: env.NAVER_MAP_CLIENT_SECRET,
    }
    if (endpoint === 'search') {
      return executeNaverSearch({
        method: request.method,
        query: first(request.query.q),
        credentials: {
          clientId: env.NAVER_API_HUB_CLIENT_ID,
          clientSecret: env.NAVER_API_HUB_CLIENT_SECRET,
        },
      })
    }
    if (endpoint === 'geocode') {
      return executeNaverGeocode({
        method: request.method,
        address: first(request.query.address),
        credentials: geocodingCredentials,
      })
    }
    return executeNaverReverseGeocode({
      method: request.method,
      latitude: first(request.query.latitude),
      longitude: first(request.query.longitude),
      credentials: geocodingCredentials,
    })
  } catch {
    return errorResult(
      503,
      'PROXY_UNAVAILABLE',
      '검색 서비스를 잠시 후 다시 이용해 주세요.',
    )
  }
}

export async function handleNaverProxy(
  endpoint: NaverEndpoint,
  request: ProxyRequest,
  response: ProxyResponse,
) {
  response.setHeader('Cache-Control', 'no-store')
  const result = await executeNaverProxy(endpoint, request, process.env)
  for (const [name, value] of Object.entries(result.headers ?? {}))
    response.setHeader(name, value)
  return response.status(result.status).json(result.body)
}
