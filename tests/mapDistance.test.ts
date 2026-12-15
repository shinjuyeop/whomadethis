import { expect, it } from 'vitest'
import { placesInViewport } from '../src/lib/mapDistance'

const viewport = {
  center: { latitude: 37.5, longitude: 127 },
  bounds: { south: 37.4, north: 37.6, west: 126.9, east: 127.1 },
}

it('shows places within the map edges, nearest to the center first', () => {
  const center = viewport.center
  const edge = { latitude: 37.6, longitude: 127.1 }
  const outside = { latitude: 37.5, longitude: 126.89 }
  const nearby = { latitude: 37.51, longitude: 127 }
  const places = [edge, outside, nearby, center]
  expect(placesInViewport(places, viewport)).toEqual([center, nearby, edge])
  expect(places[0]).toBe(edge)
})

it('keeps both restaurants when they share coordinates', () => {
  const places = ['가게 A', '가게 B'].map((name) => ({ ...viewport.center, name }))
  expect(placesInViewport(places, viewport)).toEqual(places)
})
