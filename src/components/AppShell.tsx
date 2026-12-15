import type { PropsWithChildren } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import type { Profile } from '../types/database'
import { AppIcon } from './AppIcon'

interface AppShellProps extends PropsWithChildren {
  profile: Profile
}

function navigationClass({ isActive }: { isActive: boolean }) {
  return isActive ? 'app-nav-link app-nav-link--active' : 'app-nav-link'
}

export function AppShell({ profile, children }: AppShellProps) {
  const location = useLocation()
  const feedKey = location.state?.feedKey ?? (location.pathname === '/feed' ? location.key : null)
  const feedState = feedKey ? { feedKey } : null

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link className="wordmark" to="/feed" state={feedState} aria-label="whomadethis 피드">
          whomadethis
        </Link>
        <nav className="desktop-nav" aria-label="주요 메뉴">
          <NavLink className={navigationClass} to="/feed" state={feedState}>
            <AppIcon name="feed" />
            피드
          </NavLink>
          <NavLink className={navigationClass} to="/map" state={feedState}>
            <AppIcon name="map" />
            지도
          </NavLink>
          <NavLink className={navigationClass} to="/my" aria-label={`${profile.nickname} 내 기록`}>
            <AppIcon name="user" />
            내 기록
          </NavLink>
        </nav>
      </header>

      <div className="app-content">{children}</div>

      <nav className="mobile-nav" aria-label="주요 메뉴">
        <NavLink className={navigationClass} to="/feed" state={feedState}>
          <AppIcon name="feed" />
          피드
        </NavLink>
        <NavLink className={navigationClass} to="/map" state={feedState}>
          <AppIcon name="map" />
          지도
        </NavLink>
        <NavLink className={navigationClass} to="/my">
          <AppIcon name="user" />
          내 기록
        </NavLink>
      </nav>
    </div>
  )
}
