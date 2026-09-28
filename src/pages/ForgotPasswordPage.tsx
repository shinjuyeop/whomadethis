import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { AuthActionError, requestPasswordReset } from '../lib/auth'

export function ForgotPasswordPage() {
  const { errorMessage: authError, completePasswordRecovery } = useAuth()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitting(true)
    setMessage('')

    try {
      await requestPasswordReset(email)
      setSentEmail(email.trim())
    } catch (error) {
      setMessage(
        error instanceof AuthActionError
          ? error.message
          : '복구 메일을 요청하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-password-title">
        <Link className="auth-wordmark" to="/login" onClick={completePasswordRecovery}>
          whomadethis
        </Link>
        <h1 id="forgot-password-title">
          {sentEmail ? '이메일을 확인해 주세요' : '비밀번호 찾기'}
        </h1>
        {sentEmail ? (
          <>
            <p role="status">
              {sentEmail}로 가입된 계정이 있다면 비밀번호 복구 링크를 보내드립니다.
              받은편지함과 스팸함을 확인해 주세요.
            </p>
            <div className="auth-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => setSentEmail('')}
              >
                이메일 다시 입력
              </button>
            </div>
          </>
        ) : (
          <>
            <p>가입할 때 사용한 이메일로 비밀번호 복구 링크를 보내드립니다.</p>
            <form className="auth-form" onSubmit={handleSubmit}>
              <label htmlFor="recovery-email">가입 이메일</label>
              <input
                id="recovery-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                disabled={isSubmitting}
                required
              />
              {(message || authError) && (
                <p className="form-message form-message--error" role="alert">
                  {message || authError}
                </p>
              )}
              <button className="primary-button" type="submit" disabled={isSubmitting}>
                {isSubmitting ? '요청 중…' : '복구 메일 보내기'}
              </button>
            </form>
          </>
        )}
        <p className="auth-switch">
          <Link to="/login" onClick={completePasswordRecovery}>로그인으로 돌아가기</Link>
        </p>
      </section>
    </main>
  )
}
