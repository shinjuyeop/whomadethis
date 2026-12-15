import { Link, useOutletContext, useParams } from 'react-router-dom'
import { ReviewStats } from '../components/ReviewStats'
import { ActivityReviewItem } from '../components/ActivityReviewItem'
import { AppIcon } from '../components/AppIcon'
import { BackLink } from '../components/BackLink'
import type { AuthenticatedOutletContext } from '../components/AuthenticatedApp'
import { useProfileReviews } from '../hooks/useProfileReviews'

export default function ProfilePage() {
  const { userId = '' } = useParams()
  const { profile: currentProfile } =
    useOutletContext<AuthenticatedOutletContext>()
  const dashboard = useProfileReviews(userId)
  const isCurrentUser = currentProfile.id === userId

  return (
    <main className="content-page public-profile-page">
      <div className="profile-column">
        <nav className="detail-nav" aria-label="프로필 탐색">
          <BackLink />
          {dashboard.status === 'ready' && (dashboard.stats?.reviewCount ?? 0) > 0 && (
            <Link
              className="detail-map-link"
              to={`/map?author=${encodeURIComponent(userId)}`}
              aria-label={isCurrentUser ? '내 기록만 지도에서 보기' : '이 사람 기록만 지도에서 보기'}
            >
              <AppIcon name="map" /> 지도 보기
            </Link>
          )}
        </nav>

        {dashboard.status === 'loading' && (
          <div className="content-loading">프로필을 불러오는 중…</div>
        )}
        {dashboard.status === 'error' && (
          <div className="content-error" role="alert">
            <p>{dashboard.errorMessage} 잠시 후 다시 시도해 주세요.</p>
            <button type="button" onClick={() => void dashboard.reload()}>다시 시도</button>
          </div>
        )}
        {dashboard.status === 'missing' && (
          <div className="empty-state empty-state--left">
            <strong>프로필을 찾을 수 없어요.</strong>
          </div>
        )}

        {dashboard.status === 'ready' && dashboard.profile && (
          <>
            <header className="public-profile-header">
              {dashboard.profile.avatarUrl && (
                <img
                  src={dashboard.profile.avatarUrl}
                  alt={`${dashboard.profile.nickname} 프로필 사진`}
                />
              )}
              <h1>{dashboard.profile.nickname}</h1>
            </header>

            <ReviewStats
              label={`${dashboard.profile.nickname} 방문 통계`}
              stats={dashboard.stats}
            />

            <section
              className="public-profile-history"
              aria-labelledby="public-profile-history-title"
            >
              <div className="section-heading">
                <h2 id="public-profile-history-title">작성한 후기</h2>
              </div>

              {dashboard.items.length === 0 ? (
                <div className="empty-state empty-state--left">
                  <strong>아직 작성한 후기가 없어요.</strong>
                </div>
              ) : (
                <div className="activity-list">
                  {dashboard.items.map((review) => (
                    <ActivityReviewItem
                      key={review.id}
                      review={review}
                      hideAuthor
                    />
                  ))}
                </div>
              )}

              {dashboard.hasMore && (
                <button
                  className="load-more-button"
                  type="button"
                  disabled={dashboard.isLoadingMore}
                  onClick={() => void dashboard.loadMore()}
                >
                  {dashboard.isLoadingMore ? '불러오는 중…' : '더 보기'}
                </button>
              )}
              {dashboard.errorMessage && (
                <p className="load-more-error" role="alert">
                  {dashboard.errorMessage}
                </p>
              )}
            </section>

            {isCurrentUser && (
              <Link className="profile-manage-link" to="/my">
                내 프로필 관리
              </Link>
            )}
          </>
        )}
      </div>
    </main>
  )
}
