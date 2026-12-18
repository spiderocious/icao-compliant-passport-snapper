import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { runReview } from './src/server/reviewCore'

/**
 * Dev-only middleware that mirrors /api/review so the optional AI second-opinion
 * works under `npm run dev`. In production the Netlify function handles it.
 * The key is read from .env server-side only.
 *
 * IMPORTANT: this ALWAYS responds with JSON (even on error) so the client's
 * res.json() never throws "Unexpected end of JSON input".
 */
function devApiReview(env: Record<string, string>): Plugin {
  return {
    name: 'dev-api-review',
    configureServer(server) {
      server.middlewares.use('/api/review', async (req, res) => {
        const sendJson = (code: number, obj: unknown) => {
          res.statusCode = code
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(obj))
        }

        if (req.method !== 'POST') {
          return sendJson(405, { error: 'Method not allowed' })
        }

        const key = env.ANTHROPIC_API_KEY
        if (!key) return sendJson(501, { error: 'AI review not configured' })

        let raw = ''
        for await (const chunk of req) raw += chunk
        let image = ''
        try {
          image = JSON.parse(raw).image
        } catch {
          return sendJson(400, { error: 'Bad request body' })
        }
        if (!image || typeof image !== 'string') {
          return sendJson(400, { error: 'Provide { image: dataUrl }' })
        }

        try {
          const out = await runReview(
            key,
            image,
            env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
          )
          return sendJson(200, out)
        } catch (e) {
          // Surface a readable message but keep it JSON so the client parses it.
          return sendJson(502, { error: (e as Error).message || 'Review failed' })
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), devApiReview(env)],
    server: { host: true },
  }
})
