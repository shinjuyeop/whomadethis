import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { FullScreenState } from '../components/FullScreenState'
import { useAuth } from '../hooks/useAuth'
import { AuthActionError, updatePassword } from '../lib/auth'

export function ResetPasswordPage() {
  const {
    user,
    isLoading,
    errorMessage: authError,
    recoveryError,
    completePasswordRecovery,
  } = useAuth()
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isComplete, setIsComplete] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting || !user || recoveryError || authError) return
    if (password.length < 6) {
      setMessage('비밀번호는 6자 이상 입력해 주세요.')
      return
    }
    if (password !== passwordConfirmation) {
      setMessage('비밀번호가 일치하지 않습니다.')
      return
    }
    setIsSubmitting(true)
    setMessage('')

    try {
      await updatePassword(password)
      setPassword('')
      setPasswordConfirmation('')
      setIsComplete(true)
      completePasswordRecovery()
    } catch (error) {
      setMessage(
        error instanceof AuthActionError
          ? error.message
          : '비밀번호를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <FullScreenState title="복구 링크를 확인하고 있어요" />
  }

  if (isComplete) {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="reset-complete-title">
          <h1 id="reset-complete-title">비밀번호를 변경했습니다</h1>
          <p role="status">다음 로그인부터 새 비밀번호를 사용해 주세요.</p>
          <Link className="primary-link" to="/map">지도로 이동</Link>
        </section>
      </main>
    )
  }

  if (recoveryError || authError || !user) {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="reset-error-title">
          <h1 id="reset-error-title">복구 링크를 다시 받아 주세요</h1>
          <p role="alert">
            {recoveryError || authError || '복구 링크가 없거나 인증이 만료되었습니다. 이메일로 받은 새 복구 링크를 열어 주세요.'}
          </p>
          <Link className="primary-link" to="/forgot-password">복구 메일 다시 요청</Link>
          <p className="auth-switch">
            <Link to="/login" onClick={completePasswordRecovery}>로그인으로 돌아가기</Link>
          </p>
        </section>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-password-title">
        <h1 id="reset-password-title">새 비밀번호 설정</h1>
        <p>{user.email} 계정에서 사용할 새 비밀번호를 입력해 주세요.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="reset-password">새 비밀번호</label>
          <input
            id="reset-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={6}
            aria-describedby="reset-password-hint"
            disabled={isSubmitting}
            required
          />
          <small id="reset-password-hint" className="field-hint">6자 이상 입력해 주세요.</small>
          <label htmlFor="reset-password-confirmation">새 비밀번호 확인</label>
          <input
            id="reset-password-confirmation"
            type="password"
            value={passwordConfirmation}
            onChange={(event) => setPasswordConfirmation(event.target.value)}
            autoComplete="new-password"
            minLength={6}
            disabled={isSubmitting}
            required
          />
          {message && (
            <p className="form-message form-message--error" role="alert">{message}</p>
          )}
          <button className="primary-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? '변경 중…' : '비밀번호 변경'}
          </button>
        </form>
        <p className="auth-switch"><Link to="/forgot-password">복구 메일 다시 요청</Link></p>
      </section>
    </main>
  )
}
