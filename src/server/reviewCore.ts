import Anthropic from '@anthropic-ai/sdk'

export interface ReviewOut {
  pass: boolean
  issues: string[]
}

const SYSTEM = `You are a strict Nigerian passport / ICAO photo compliance checker.
Check the photo against ALL of these and be critical:
- head-and-shoulders portrait, head ~70% of frame height, centred
- plain PURE-WHITE background, no shadow, NO cut-out halo/fringe around hair or edges
- face upright and straight (not tilted or turned)
- looking straight into the camera (eyes NOT looking down)
- BOTH eyes fully open (not droopy or half-closed)
- neutral expression, mouth closed, NO smile, lips not pursed
- even lighting, no harsh shine or shadow on the face
- no glasses, hat, headphones or head covering
- sharp and in focus, no filter or skin-smoothing
Respond with ONLY minified JSON, no prose, no code fence:
{"pass": boolean, "issues": string[]}
issues = short plain-language fixes, empty array if it fully passes.`

/**
 * Pull the final text out of a response that may contain thinking blocks,
 * then extract the JSON object from it. Robust to prose/code fences.
 */
export function parseVerdict(text: string): ReviewOut {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end === -1 || end < start) {
    return { pass: false, issues: ['Could not read the review response.'] }
  }
  try {
    const obj = JSON.parse(text.slice(start, end + 1)) as {
      pass?: boolean
      issues?: unknown
    }
    return {
      pass: !!obj.pass,
      issues: Array.isArray(obj.issues) ? obj.issues.map(String) : [],
    }
  } catch {
    return { pass: false, issues: ['Could not parse the review response.'] }
  }
}

/**
 * Run the review. Always resolves to a ReviewOut OR throws a plain Error whose
 * message is safe to show. Callers must still send JSON on error.
 */
export async function runReview(
  apiKey: string,
  dataUrl: string,
  model = 'claude-sonnet-5-5',
): Promise<ReviewOut> {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z]+);base64,(.+)$/)
  if (!m) throw new Error('Invalid image data URL')

  const client = new Anthropic({ apiKey })
  const msg = await client.messages.create({
    model,
    max_tokens: 1200,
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
          { type: 'text', text: 'Check this passport photo. Return the JSON only.' },
        ],
      },
    ],
  })

  // Concatenate ALL text blocks (skip thinking blocks).
  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim()

  if (!text) {
    // Model returned only thinking / no text — treat as inconclusive.
    return {
      pass: false,
      issues: ['The review was inconclusive. Try again.'],
    }
  }
  return parseVerdict(text)
}
