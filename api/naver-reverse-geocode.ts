import {
  handleNaverProxy,
  type ProxyRequest,
  type ProxyResponse,
} from '../server/naverProxy.js'

export default function handler(
  request: ProxyRequest,
  response: ProxyResponse,
) {
  return handleNaverProxy('reverse-geocode', request, response)
}
