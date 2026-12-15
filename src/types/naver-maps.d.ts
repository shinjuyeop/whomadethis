interface NaverMapOptions {
  center: NaverLatLng
  zoom: number
  zoomControl?: boolean
}

interface NaverLatLng {
  readonly x: number
  readonly y: number
  lat(): number
  lng(): number
}

interface NaverLatLngBounds {
  getSW(): NaverLatLng
  getNE(): NaverLatLng
}

interface NaverMapInstance {
  destroy?: () => void
  fitBounds(bounds: NaverLatLngBounds): void
  getBounds(): NaverLatLngBounds
  getCenter(): NaverLatLng
  setCenter(center: NaverLatLng): void
  setZoom(zoom: number): void
}

interface NaverPoint {
  readonly x: number
  readonly y: number
}

interface NaverHtmlIcon {
  content: string
  anchor?: NaverPoint
}

interface NaverMarkerOptions {
  map: NaverMapInstance
  position: NaverLatLng
  title?: string
  icon?: NaverHtmlIcon
  draggable?: boolean
  zIndex?: number
}

interface NaverMarkerInstance {
  setMap(map: NaverMapInstance | null): void
  setPosition(position: NaverLatLng): void
  setIcon(icon: NaverHtmlIcon): void
  setZIndex(zIndex: number): void
  getPosition(): NaverLatLng
}

interface NaverMapsEventListener {
  readonly eventName?: string
}

interface NaverMapsEventNamespace {
  addListener(
    target: NaverMarkerInstance | NaverMapInstance,
    eventName: string,
    listener: () => void,
  ): NaverMapsEventListener
  removeListener(listener: NaverMapsEventListener): void
  trigger(target: NaverMapInstance, eventName: string): void
}

interface NaverMapsNamespace {
  Map: new (element: HTMLElement, options: NaverMapOptions) => NaverMapInstance
  Marker: new (options: NaverMarkerOptions) => NaverMarkerInstance
  LatLng: new (latitude: number, longitude: number) => NaverLatLng
  LatLngBounds: new (southWest: NaverLatLng, northEast: NaverLatLng) => NaverLatLngBounds
  Point: new (x: number, y: number) => NaverPoint
  Event: NaverMapsEventNamespace
}

interface Window {
  naver?: {
    maps: NaverMapsNamespace
  }
}
