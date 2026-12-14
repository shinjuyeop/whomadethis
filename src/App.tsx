import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthenticatedApp } from './components/AuthenticatedApp'
import { PlacesPage } from './pages/PlacesPage'
import { FeedPage } from './pages/FeedPage'
import { LoginPage } from './pages/LoginPage'
import { MyPage } from './pages/MyPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SignupPage } from './pages/SignupPage'
import { ProfilePage } from './pages/ProfilePage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { useAuth } from './hooks/useAuth'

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
        <Route path="/profiles/:userId" element={<ProfilePage />} />
        <Route path="/my" element={<MyPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
