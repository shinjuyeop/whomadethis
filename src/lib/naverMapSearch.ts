import type { Restaurant } from '../types/database'

type SearchPlace = Pick<Restaurant, 'name' | 'address' | 'roadAddress'>

const shortRegion = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)$/

// Street names and building numbers can turn a place search into an address lookup.
function searchArea(address: string | null) {
  const area: string[] = []
  for (const part of address?.trim().split(/\s+/) ?? []) {
    const abbreviated = area.length === 0 && shortRegion.test(part)
    if (!abbreviated && !/[시도군구읍면동리가]$/.test(part)) break
    area.push(part)
  }
  return area.join(' ')
}

export function naverMapSearchLinks(
  restaurant: SearchPlace,
  origin: string,
  device: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>,
) {
  const area = searchArea(restaurant.address) || searchArea(restaurant.roadAddress)
  const query = encodeURIComponent([area, restaurant.name.trim()].filter(Boolean).join(' '))
  const web = `https://map.naver.com/p/search/${query}`
  const search = `search?query=${query}&appname=${encodeURIComponent(origin)}`

  // iPadOS can send the desktop Safari user agent.
  const desktopModeIPad = /Macintosh/i.test(device.userAgent) && device.maxTouchPoints > 1
  if (/iPhone|iPad|iPod/i.test(device.userAgent) || desktopModeIPad) {
    return { web, app: `nmap://${search}` }
  }
  if (/Android/i.test(device.userAgent)) {
    const fallback = encodeURIComponent(web)
    return {
      web,
      app: `intent://${search}#Intent;scheme=nmap;package=com.nhn.android.nmap;S.browser_fallback_url=${fallback};end`,
    }
  }
  return { web, app: null }
}
