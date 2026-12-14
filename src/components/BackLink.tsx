import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AppIcon } from './AppIcon'

export function BackLink({ escapeToGoBack = false }: { escapeToGoBack?: boolean }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const backLabel = state?.backLabel

  useEffect(() => {
    if (!escapeToGoBack) return
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      // The photo viewer and editor own Escape while open.
      if (document.querySelector('[role="dialog"]:not([inert] *)')) return
      if (backLabel) navigate(-1)
      else navigate('/feed', { replace: true })
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [backLabel, escapeToGoBack, navigate])

  // Only links from another screen in this tab carry a return label.
  if (backLabel) {
    return (
      <button type="button" className="back-link" onClick={() => navigate(-1)}>
        <AppIcon name="arrow" /> {backLabel}
      </button>
    )
  }

  return (
    <Link className="back-link" to="/feed" replace>
      <AppIcon name="arrow" /> 피드
    </Link>
  )
}
