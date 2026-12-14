import type { Location } from 'react-router-dom'

// The URL is shareable. Only this tab's history carries the return context.
export function restaurantLink(
  id: string,
  from: Pick<Location, 'pathname' | 'key'>,
  mapLabel: '지도' | '이 지역의 기록' | '검색 결과' = '지도',
) {
  const to = `/restaurants/${encodeURIComponent(id)}`
  const source = from.pathname.split('/')[1]
  if (source === 'map') {
    return { to, state: { backLabel: mapLabel, mapKey: from.key } }
  }
  const backLabel = source === 'profiles' ? '프로필' : source === 'my' ? '내 기록' : '피드'
  return { to, state: { backLabel } }
}
