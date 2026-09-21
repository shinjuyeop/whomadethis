import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { executeNaverProxy, type NaverEndpoint } from './server/naverProxy.js'

function localNaverApi(env: Record<string, string>): Plugin {
  return {
    name: 'local-naver-api',
    apply: 'serve',
    configureServer(server) {
      for (const endpoint of [
        'search',
        'geocode',
        'reverse-geocode',
      ] as NaverEndpoint[]) {
        server.middlewares.use(
          `/api/naver-${endpoint}`,
          async (request, response) => {
            const url = new URL(request.url ?? '/', 'http://localhost')
            const result = await executeNaverProxy(
              endpoint,
              {
                method: request.method,
                headers: request.headers,
                query: Object.fromEntries(url.searchParams),
              },
              env,
            )
            response.statusCode = result.status
            response.setHeader('Cache-Control', 'no-store')
            response.setHeader(
              'Content-Type',
              'application/json; charset=utf-8',
            )
            for (const [name, value] of Object.entries(result.headers ?? {}))
              response.setHeader(name, value)
            response.end(JSON.stringify(result.body))
          },
        )
      }
    },
  }
}

export default defineConfig(({ mode }) => ({
  // loadEnv stays in the Node process. Server secrets are never bundled.
  plugins: [react(), localNaverApi(loadEnv(mode, process.cwd(), ''))],
}))
