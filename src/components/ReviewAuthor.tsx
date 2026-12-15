import { Link } from 'react-router-dom'
import { formatRelativeTime, formatVisitedDate } from '../lib/date'
import type { Review } from '../types/database'
import { ReviewRating } from './ReviewRating'

interface ReviewAuthorProps {
  review: Review
  source: 'feed' | 'restaurant'
}

export function ReviewAuthor({ review, source }: ReviewAuthorProps) {
  const { userId, authorNickname, rating, createdAt, visitedAt } = review
  const inFeed = source === 'feed'

  return (
    <div className="activity-author-row">
      <div className="activity-author">
        <Link
          className="activity-author-link"
          to={`/profiles/${encodeURIComponent(userId)}`}
          state={{ backLabel: inFeed ? '피드' : '가게' }}
        >
          {authorNickname}
        </Link>
        <ReviewRating authorNickname={authorNickname} rating={rating} />
      </div>
      <time dateTime={inFeed ? createdAt : visitedAt}>
        {inFeed ? formatRelativeTime(createdAt) : `${formatVisitedDate(visitedAt)} 방문`}
      </time>
    </div>
  )
}
