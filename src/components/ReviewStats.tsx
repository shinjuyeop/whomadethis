import type { ReviewStats as Stats } from '../types/database'

interface ReviewStatsProps {
  label: string
  stats: Stats | null
  loading?: boolean
}

export function ReviewStats({ label, stats, loading }: ReviewStatsProps) {
  const values = [
    ['후기', stats?.reviewCount.toLocaleString()],
    ['사진', stats?.photoCount.toLocaleString()],
    ['평균 별점', stats?.averageRating?.toFixed(1)],
  ]
  return (
    <section className="my-stats" aria-label={label} aria-busy={loading}>
      {values.map(([name, value]) => (
        <div key={name}>
          <span>{name}</span>
          <strong>{value ?? '—'}</strong>
        </div>
      ))}
    </section>
  )
}
