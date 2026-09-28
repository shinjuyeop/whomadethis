import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthContext } from '../lib/authContext'
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase'

export function AuthProvider({ children }: PropsWithChildren) {
  // Read this before Supabase consumes and removes callback tokens from the URL.
  const [recoveryRedirect] = useState(() => {
    const url = new URL(window.location.href)
    const hash = new URLSearchParams(url.hash.slice(1))
    const isRecoveryLink =
      hash.get('type') === 'recovery' || url.searchParams.get('type') === 'recovery'
    const isRecoveryPage = url.pathname === '/reset-password'
    const hasError =
      ['error', 'error_code', 'error_description'].some(
        (key) => hash.has(key) || url.searchParams.has(key),
      ) ||
      (isRecoveryLink && !hash.get('access_token') && !url.searchParams.get('access_token'))
    return { isRecoveryLink, isRecoveryPage, hasError }
  })
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(
    recoveryRedirect.isRecoveryLink,
  )
  const [recoveryError, setRecoveryError] = useState<string | null>(
    (recoveryRedirect.isRecoveryLink || recoveryRedirect.isRecoveryPage) &&
      recoveryRedirect.hasError
      ? '복구 링크가 만료되었거나 유효하지 않습니다. 복구 메일을 다시 요청해 주세요.'
      : null,
  )
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured)
  const [errorMessage, setErrorMessage] = useState<string | null>(
    isSupabaseConfigured ? null : '서비스 연결 설정을 확인해 주세요.',
  )

  useEffect(() => {
    let active = true

    if (!isSupabaseConfigured) {
      return
    }

    const supabase = getSupabaseClient()
    void supabase.auth
      .initialize()
      .then(({ error }) => {
        if (
          active &&
          error &&
          (recoveryRedirect.isRecoveryLink || recoveryRedirect.isRecoveryPage)
        ) {
          // A failed callback can leave an older login session in storage.
          // Never let that session turn an invalid recovery link into a password form.
          setRecoveryError('복구 링크를 확인하지 못했습니다. 복구 메일을 다시 요청해 주세요.')
        }
        return supabase.auth.getSession()
      })
      .then(({ data, error }) => {
        if (!active) return

        if (error) {
          setErrorMessage('로그인 상태를 확인하지 못했습니다.')
        } else {
          setSession(data.session)
        }
        setIsLoading(false)
      })
      .catch(() => {
        if (!active) return
        setErrorMessage('로그인 상태를 확인하지 못했습니다.')
        setIsLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setErrorMessage(null)
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
        setRecoveryError(null)
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [recoveryRedirect])

  const completePasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false)
    setRecoveryError(null)
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      errorMessage,
      isPasswordRecovery,
      recoveryError,
      completePasswordRecovery,
    }),
    [
      completePasswordRecovery,
      errorMessage,
      isLoading,
      isPasswordRecovery,
      recoveryError,
      session,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
