import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AppIcon } from './AppIcon'

export function BackLink() {
  const { state } = useLocation()
  const navigate = useNavigate()

  // Only links from another screen in this tab carry a return label.
  if (state?.backLabel) {
    return (
      <button type="button" className="back-link" onClick={() => navigate(-1)}>
        <AppIcon name="arrow" /> {state.backLabel}
      </button>
    )
  }

  return (
    <Link className="back-link" to="/feed">
      <AppIcon name="arrow" /> 피드
    </Link>
  )
}
