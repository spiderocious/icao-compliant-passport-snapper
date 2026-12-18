# Passport Photo Studio

Take a **compliant Nigerian passport photo** straight from your webcam. The app
checks your frame live against every rule the Nigeria Immigration Service (NIS)
"Test Photo Upload" tool enforces, and **the shutter only fires when all checks
pass**. You get a ready-to-upload **600 × 800 px** JPEG on a pure-white
background, under 2 MB.

Built because the NIS photo checker rejects almost everything (smile, squinted
eyes, soft background matte, wrong size) with little guidance. This closes the
loop: it tells you exactly what to fix, in real time, then produces a file that
meets the spec.

![stages: start → capture → download](#)

---

## Why it works

Everything runs **in your browser** — your camera feed never leaves your device.

- **Face mesh** — Google MediaPipe `FaceLandmarker` (468 landmarks + blendshapes)
  runs on every frame to measure head size, centering, tilt (roll), gaze
  (yaw/pitch), **both eyes open**, and **neutral expression (no smile, mouth
  closed)**.
- **Pixel checks** — a lightweight analysis pass measures **sharpness**
  (variance of Laplacian), **even lighting** (left/right luminance balance), and
  **background whiteness**.
- **Gated capture** — the shutter unlocks only when all ten checks pass, then
  auto-captures after a short countdown (toggle off for manual).
- **Compliant export** — on capture it removes the background (MediaPipe selfie
  segmentation), composites on **pure white**, crops to the NIS 35×45 mm framing
  (head ~70% of height), and encodes to exactly **600 × 800**, **< 2 MB**.

All rule thresholds live in [`src/lib/spec.ts`](src/lib/spec.ts) — one file,
easy to tune.

---

## Run it locally

Requires Node 20+.

```bash
npm install
npm run dev
```

Open the printed URL (e.g. `http://localhost:5173`) and allow camera access.

> Camera access needs a **secure context**. `localhost` counts as secure, so dev
> works. If you serve it on a LAN IP for a phone, use HTTPS (see Deploy).

### Build

```bash
npm run build      # outputs dist/
npm run preview    # serve the production build locally
```

---

## Optional: AI second opinion

The result screen has an **optional** "Run AI review" button that sends *only the
final photo* to Claude for a last ICAO sanity check. It is **off by default** and
the app is fully functional without it — the live rule engine is what guarantees
a compliant photo.

To enable it:

```bash
cp .env.example .env
# paste your key into .env:
# ANTHROPIC_API_KEY=sk-ant-...
```

Then restart `npm run dev`. The key is read **server-side only** (the Vite dev
middleware in `vite.config.ts`, and the `/api/review.ts` serverless function in
production). It is never shipped to the browser.

---

## Deploy

The app is a static SPA plus one serverless function (`/api/review.ts`), so it
drops straight onto **Vercel**:

```bash
npm i -g vercel
vercel            # follow prompts
vercel --prod
```

Set `ANTHROPIC_API_KEY` in the Vercel project's Environment Variables if you
want the AI review live.

**Netlify / Cloudflare / static host:** the front-end (`dist/`) works anywhere
that serves static files over HTTPS. The `/api/review` endpoint needs a
serverless runtime; if your host doesn't provide one, the AI-review button
simply shows "not configured" and everything else keeps working.

> HTTPS is required for camera access on any non-localhost host.

---

## Privacy

- The webcam stream is processed **entirely on-device**. No frames are uploaded.
- Models and WASM are served from `/public` (bundled), so nothing is fetched
  from a third-party CDN at runtime; it works offline after first load.
- The **only** path that sends data off-device is the opt-in AI review, which
  sends a single still to your own configured endpoint.

---

## Tech

Vite · React · TypeScript · Tailwind CSS · MediaPipe Tasks Vision · (optional)
Anthropic SDK.

Not affiliated with or endorsed by the Nigeria Immigration Service. Always
confirm requirements on the official portal before paying or submitting.
