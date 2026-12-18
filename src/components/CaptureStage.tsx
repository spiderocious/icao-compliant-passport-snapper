import { useCallback, useEffect, useRef, useState } from 'react'
import { useCamera } from '../hooks/useCamera'
import { useFrameAnalysis } from '../hooks/useFrameAnalysis'
import { CameraOverlay } from './CameraOverlay'
import { Checklist } from './Checklist'
import { buildPassportPhoto } from '../lib/exportPhoto'
import { COUNTDOWN_SECONDS } from '../lib/spec'
import type { CaptureResult } from '../lib/types'

export function CaptureStage({
  onCaptured,
}: {
  onCaptured: (r: CaptureResult) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { state, start } = useCamera(videoRef)
  const enabled = state.status === 'ready'
  const { analysis, modelReady, stable, lastGeomRef } = useFrameAnalysis(
    videoRef,
    { enabled },
  )

  const [countdown, setCountdown] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [auto, setAuto] = useState(true)
  const capturingRef = useRef(false)

  useEffect(() => {
    start()
  }, [start])

  const doCapture = useCallback(async () => {
    if (capturingRef.current) return
    const video = videoRef.current
    const geom = lastGeomRef.current
    if (!video || !geom) return
    capturingRef.current = true
    setBusy(true)
    try {
      const still = document.createElement('canvas')
      still.width = video.videoWidth
      still.height = video.videoHeight
      const sctx = still.getContext('2d', { willReadFrequently: true })!
      // draw UN-mirrored (true orientation) for the output
      sctx.drawImage(video, 0, 0, still.width, still.height)
      const result = await buildPassportPhoto(still, geom)
      onCaptured(result)
    } finally {
      setBusy(false)
      capturingRef.current = false
    }
  }, [onCaptured, lastGeomRef])

  // auto countdown + fire when stable
  useEffect(() => {
    if (!auto) return
    if (stable && countdown === null && !busy) {
      setCountdown(COUNTDOWN_SECONDS)
    }
    if (!stable && countdown !== null) {
      setCountdown(null) // reset if user moves out of spec
    }
  }, [stable, auto, countdown, busy])

  useEffect(() => {
    if (countdown === null) return
    if (countdown <= 0) {
      setCountdown(null)
      void doCapture()
      return
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 850)
    return () => clearTimeout(t)
  }, [countdown, doCapture])

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* Camera */}
      <div className="card overflow-hidden">
        <div className="relative aspect-[3/4] w-full bg-slate-900">
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full scale-x-[-1] object-cover"
          />
          <CameraOverlay analysis={analysis} />

          {/* status banners */}
          {state.status !== 'ready' && (
            <CameraMessage state={state.status} onRetry={start} />
          )}

          {state.status === 'ready' && !modelReady && (
            <div className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-2 text-center text-xs font-medium text-white">
              Loading face model…
            </div>
          )}

          {/* countdown */}
          {countdown !== null && countdown > 0 && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-500/90 text-5xl font-bold text-white shadow-lift animate-pulse-ring">
                {countdown}
              </div>
            </div>
          )}

          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <div className="flex flex-col items-center gap-3">
                <Spinner />
                <p className="text-sm font-semibold text-slate-700">
                  Building your photo…
                </p>
              </div>
            </div>
          )}

          {/* all-good badge */}
          {analysis?.allOk && countdown === null && !busy && (
            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-white shadow-card">
              <span className="h-1.5 w-1.5 rounded-full bg-white" /> Looks good
            </div>
          )}
        </div>

        {/* shutter controls */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-400"
            />
            Auto-capture when ready
          </label>
          <button
            className="btn-primary"
            disabled={!analysis?.allOk || busy}
            onClick={() => void doCapture()}
          >
            <CameraIcon /> Capture now
          </button>
        </div>
      </div>

      {/* Checklist */}
      <div className="space-y-4">
        <Checklist analysis={analysis} />
        <Tips />
      </div>
    </div>
  )
}

function CameraMessage({
  state,
  onRetry,
}: {
  state: string
  onRetry: () => void
}) {
  const msg =
    state === 'denied'
      ? 'Camera access was blocked. Allow the camera in your browser, then retry.'
      : state === 'requesting'
        ? 'Requesting camera…'
        : state === 'error'
          ? 'Could not start the camera.'
          : 'Starting camera…'
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-900/80 p-6 text-center text-white">
      <p className="max-w-xs text-sm">{msg}</p>
      {(state === 'denied' || state === 'error') && (
        <button className="btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

function Tips() {
  return (
    <div className="card p-5">
      <h3 className="mb-2 text-sm font-semibold text-slate-900">Quick tips</h3>
      <ul className="space-y-1.5 text-sm text-slate-600">
        <li>• Face a window — daylight on your face, not behind you.</li>
        <li>• Plain light wall behind you.</li>
        <li>• Neutral face, mouth closed, both eyes open.</li>
        <li>• Hold the phone/laptop at eye level.</li>
        <li>• No glasses, hats, or headphones.</li>
      </ul>
    </div>
  )
}

function Spinner() {
  return (
    <svg className="h-8 w-8 animate-spin text-brand-500" viewBox="0 0 24 24">
      <circle
        className="opacity-20"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
        fill="none"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8V0C5.4 0 0 5.4 0 12h4z"
      />
    </svg>
  )
}

function CameraIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l.8-1.3A1.5 1.5 0 0 1 9.8 4h4.4c.5 0 1 .3 1.3.7l.8 1.3h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="12.5" r="3.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}
