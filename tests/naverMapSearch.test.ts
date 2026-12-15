import { describe, expect, it } from 'vitest'
import { naverMapSearchLinks } from '../src/lib/naverMapSearch'

const origin = 'https://wmt.example'
const place = {
  name: '소담국수 & 밥 #1',
  address: '서울특별시 마포구 망원동 123-4',
  roadAddress: '서울특별시 마포구 희우정로 86 2층',
}
const query = '서울특별시 마포구 망원동 소담국수 & 밥 #1'

describe('네이버 지도 검색 연결', () => {
  it.each(['iPhone', 'iPad', 'Macintosh'])('iOS에서 지역과 상호명을 앱에 전달한다 (%s)', (userAgent) => {
    const { app, web } = naverMapSearchLinks(place, origin, { userAgent, maxTouchPoints: 5 })
    const link = new URL(app!)
    expect(link.protocol).toBe('nmap:')
    expect(link.hostname).toBe('search')
    expect(link.searchParams.get('query')).toBe(query)
    expect(link.searchParams.get('appname')).toBe(origin)
    expect(link.hash).toBe('')
    expect(web).toBe(`https://map.naver.com/p/search/${encodeURIComponent(query)}`)
  })

  it('안드로이드에서 같은 검색어를 웹 대체 링크에 사용한다', () => {
    const { app, web } = naverMapSearchLinks(place, origin, {
      userAgent: 'Android',
      maxTouchPoints: 5,
    })
    expect(app).toContain('intent://search?')
    expect(app).toContain('scheme=nmap;package=com.nhn.android.nmap;')
    expect(app).toContain(`S.browser_fallback_url=${encodeURIComponent(web)};end`)
  })

  it.each([
    ['서울 마포구 희우정로 86', '서울 마포구'],
    ['경기도 수원시 영통구 광교중앙로 140', '경기도 수원시 영통구'],
    ['제주특별자치도 제주시 애월읍 애월로 12', '제주특별자치도 제주시 애월읍'],
    [null, ''],
  ])('지번이 없으면 도로명 주소에서 지역명만 사용한다 (%s)', (roadAddress, area) => {
    const { app, web } = naverMapSearchLinks(
      { ...place, address: null, roadAddress },
      origin,
      { userAgent: 'Macintosh', maxTouchPoints: 0 },
    )
    expect(app).toBeNull()
    expect(decodeURIComponent(web)).toBe(`https://map.naver.com/p/search/${[area, place.name].filter(Boolean).join(' ')}`)
  })
})
