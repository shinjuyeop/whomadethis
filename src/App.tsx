import { lazy, type ComponentType } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthenticatedApp } from './components/AuthenticatedApp'
import { FeedPage } from './pages/FeedPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SignupPage } from './pages/SignupPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { useAuth } from './hooks/useAuth'

function PageLoadError() {
  return (
    <main className="content-column">
      <div className="content-error" role="alert">
        <p>화면을 불러오지 못했어요. 새로고침해 주세요.</p>
        <button type="button" onClick={() => window.location.reload()}>새로고침</button>
      </div>
    </main>
  )
}

function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return lazy(() => load().catch(() => ({ default: PageLoadError })))
}

const PlacesPage = lazyPage(() => import('./pages/PlacesPage'))
const MyPage = lazyPage(() => import('./pages/MyPage'))
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'))

export default function App() {
  const { isPasswordRecovery, isLoading } = useAuth()
  const location = useLocation()
  const query = new URLSearchParams(location.search)
  const landingPath = query.has('restaurant') || query.has('author') ? '/map' : '/feed'

  if (
    isPasswordRecovery &&
    !isLoading &&
    location.pathname !== '/reset-password' &&
    location.pathname !== '/forgot-password'
  ) {
    return <Navigate to="/reset-password" replace />
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<AuthenticatedApp />}>
        <Route path="/" element={<Navigate to={landingPath + location.search + location.hash} replace />} />
        <Route path="/map" element={<PlacesPage key={location.key} />} />
        <Route path="/feed" element={<FeedPage />} />
        <Route
          path="/restaurants/:restaurantId"
          element={<PlacesPage key={location.state?.mapKey ?? location.key} />}
        />
        <Route path="/profiles/:userId" element={<ProfilePage key={location.pathname} />} />
        <Route path="/my" element={<MyPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
