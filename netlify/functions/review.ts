/**
 * Netlify Function: POST /.netlify/functions/review  { image: dataUrl }
 * Also reachable at /api/review via the redirect added in README (optional).
 *
 * Returns { pass: boolean, issues: string[] }.
 *
 * - Reads ANTHROPIC_API_KEY from the server environment; never exposed to the
 *   browser. Set it with `netlify env:set` or in the Netlify dashboard, or in
 *   a local .env for `netlify dev`.
 * - Responds 501 when no key is configured so the UI shows a friendly message.
 */
import Anthropic from '@anthropic-ai/sdk'

const SYSTEM = `You check whether a photo meets Nigerian passport / ICAO photo rules.
Rules: head-and-shoulders portrait, plain pure-white background, face centred and
upright, looking straight at camera, both eyes open, neutral expression, mouth
closed, no smile, even lighting (no harsh shadows or blow-out), no
glasses/hat/headphones, sharp and in focus, head ~70% of frame height. Respond
ONLY with minified JSON {"pass": boolean, "issues": string[]}. No prose.`

interface NetlifyEvent {
  httpMethod: string
  body: string | null
}
interface NetlifyResponse {
  statusCode: number
  headers?: Record<string, string>
  body: string
}

export async function handler(
  event: NetlifyEvent,
): Promise<NetlifyResponse> {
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
    return json(400, { error: 'Bad JSON' })
  }

  const m = image?.match?.(/^data:(image\/[a-zA-Z]+);base64,(.+)$/)
  if (!m) return json(400, { error: 'Provide { image: dataUrl }' })

  try {
    const client = new Anthropic({ apiKey: key })
    const msg = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 400,
      system: SYSTEM,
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
    return json(200, {
      pass: !!parsed.pass,
      issues: Array.isArray(parsed.issues) ? parsed.issues : [],
    })
  } catch (e) {
    return json(502, { error: (e as Error).message })
  }
}
