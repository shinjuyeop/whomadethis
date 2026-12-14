import type { Review } from '../types/database'
import { AppIcon } from './AppIcon'

export function ReviewRating({ authorNickname, rating }: Pick<Review, 'authorNickname' | 'rating'>) {
  return (
    <span className="activity-rating">
      <AppIcon name="star" />
      <span className="sr-only">{authorNickname}의 별점 </span>
      {rating.toFixed(1)}
    </span>
  )
}
