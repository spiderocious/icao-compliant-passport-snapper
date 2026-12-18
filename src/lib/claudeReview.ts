export interface ReviewVerdict {
  pass: boolean
  issues: string[]
}

/**
 * Optional: ask Claude to sanity-check the final photo against ICAO/NIS rules.
 *
 * Privacy: this is the ONLY path that sends an image off-device, it is opt-in
 * (the user clicks "Run AI review"), and it only works when a serverless
 * endpoint with an API key is configured. The core app never needs it.
 *
 * The request goes to `/api/review` (a serverless function in /api) so the
 * Anthropic key stays server-side and is never shipped to the browser.
 */
/**
 * Endpoints to try, in order. Works across environments without any config:
 *  - /api/review              → Vite dev middleware (vite.config.ts)
 *  - /.netlify/functions/review → Netlify Functions (netlify dev + deployed)
 */
const ENDPOINTS = ['/api/review', '/.netlify/functions/review']

export async function reviewWithClaude(dataUrl: string): Promise<ReviewVerdict> {
  const payload = JSON.stringify({ image: dataUrl })
  let lastErr = 'AI review is not configured. Add an ANTHROPIC_API_KEY (see README).'

  for (const url of ENDPOINTS) {
    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      })
    } catch {
      continue // endpoint doesn't exist in this environment; try the next
    }

    // Not configured here — remember and try the next endpoint.
    if (res.status === 501 || res.status === 404) {
      lastErr =
        'AI review is not configured. Add an ANTHROPIC_API_KEY to enable it (see README).'
      continue
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => '')
      throw new Error(txt || `Review failed (${res.status}).`)
    }

    const json = (await res.json()) as ReviewVerdict
    return {
      pass: !!json.pass,
      issues: Array.isArray(json.issues) ? json.issues : [],
    }
  }

  throw new Error(lastErr)
}
