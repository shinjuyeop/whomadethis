import { describe, expect, it } from 'vitest'
import { restaurantLink } from '../src/lib/restaurantNavigation'

describe('restaurant page navigation', () => {
  it.each([
    ['/feed', '피드'],
    ['/profiles/friend', '프로필'],
    ['/my', '내 기록'],
  ])('links from %s use the same shareable URL', (pathname, backLabel) => {
    expect(restaurantLink('place', { pathname, key: 'source' })).toEqual({
      to: '/restaurants/place',
      state: { backLabel },
    })
  })

  it('carries the original map entry only in history state', () => {
    const from = { pathname: '/map', key: 'original-map' }
    for (const label of ['지도', '이 지역의 기록', '검색 결과'] as const) {
      expect(restaurantLink('place', from, label)).toEqual({
        to: '/restaurants/place',
        state: { backLabel: label, mapKey: from.key },
      })
    }
  })
})
