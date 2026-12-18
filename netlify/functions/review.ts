/**
 * Netlify Function: POST /.netlify/functions/review  { image: dataUrl }
 * Returns { pass: boolean, issues: string[] } — ALWAYS JSON, even on error.
 *
 * - Reads ANTHROPIC_API_KEY from the server environment; never exposed to the
 *   browser. Set it with `netlify env:set` / the dashboard, or in a local .env
 *   for `netlify dev`.
 * - Responds 501 when no key is configured so the UI shows a friendly message.
 */
import { runReview } from '../../src/server/reviewCore'

interface NetlifyEvent {
  httpMethod: string
  body: string | null
}
interface NetlifyResponse {
  statusCode: number
  headers?: Record<string, string>
  body: string
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  const json = (statusCode: number, obj: unknown): NetlifyResponse => ({
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(obj),
  })

  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' })
  }

  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return json(501, { error: 'AI review not configured' })

  let image = ''
  try {
    image = JSON.parse(event.body || '{}').image
  } catch {
    return json(400, { error: 'Bad request body' })
  }
  if (!image || typeof image !== 'string') {
    return json(400, { error: 'Provide { image: dataUrl }' })
  }

  try {
    const out = await runReview(
      key,
      image,
      process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    )
    return json(200, out)
  } catch (e) {
    return json(502, { error: (e as Error).message || 'Review failed' })
  }
}
