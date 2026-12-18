import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import Anthropic from '@anthropic-ai/sdk'

/**
 * Dev-only middleware that mirrors /api/review so the optional AI second-opinion
 * works under `npm run dev`. In production the /api/review.ts serverless
 * function handles it. The key is read from .env server-side only.
 */
function devApiReview(env: Record<string, string>): Plugin {
  return {
    name: 'dev-api-review',
    configureServer(server) {
      server.middlewares.use('/api/review', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end('Method not allowed')
          return
        }
        const key = env.ANTHROPIC_API_KEY
        if (!key) {
          res.statusCode = 501
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'AI review not configured' }))
          return
        }
        let raw = ''
        for await (const chunk of req) raw += chunk
        let image = ''
        try {
          image = JSON.parse(raw).image
        } catch {
          res.statusCode = 400
          res.end('Bad JSON')
          return
        }
        const m = image?.match?.(/^data:(image\/[a-zA-Z]+);base64,(.+)$/)
        if (!m) {
          res.statusCode = 400
          res.end('Invalid image')
          return
        }
        try {
          const client = new Anthropic({ apiKey: key })
          const msg = await client.messages.create({
            model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
            max_tokens: 400,
            system:
              'You check whether a photo meets Nigerian passport / ICAO photo rules. Rules: head-and-shoulders portrait, plain pure-white background, face centred and upright, looking straight at camera, both eyes open, neutral expression, mouth closed, no smile, even lighting, no glasses/hat/headphones, sharp and in focus, head ~70% of frame height. Respond ONLY with minified JSON {"pass": boolean, "issues": string[]}. No prose.',
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'image',
                    source: {
                      type: 'base64',
                      media_type: m[1] as 'image/jpeg',
                      data: m[2],
                    },
                  },
                  { type: 'text', text: 'Check this passport photo.' },
                ],
              },
            ],
          })
          const tb = msg.content.find((b) => b.type === 'text') as
            | { text: string }
            | undefined
          const text = tb?.text ?? '{}'
          const jsonStr = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)
          const parsed = JSON.parse(jsonStr)
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              pass: !!parsed.pass,
              issues: Array.isArray(parsed.issues) ? parsed.issues : [],
            }),
          )
        } catch (e) {
          res.statusCode = 502
          res.end((e as Error).message)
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
