import { useState } from 'react'
import type { CaptureResult } from '../lib/types'
import { reviewWithClaude, type ReviewVerdict } from '../lib/claudeReview'

export function ResultStage({
  result,
  onRetake,
}: {
  result: CaptureResult
  onRetake: () => void
}) {
  const [verdict, setVerdict] = useState<ReviewVerdict | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)

  const kb = Math.round(result.bytes / 1024)
  const underLimit = result.bytes < 2 * 1024 * 1024

  const download = () => {
    const a = document.createElement('a')
    a.href = result.dataUrl
    a.download = 'passport-photo-600x800.jpg'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const runReview = async () => {
    setReviewing(true)
    setReviewError(null)
    try {
      const v = await reviewWithClaude(result.dataUrl)
      setVerdict(v)
    } catch (e) {
      setReviewError((e as Error).message)
    } finally {
      setReviewing(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="card flex flex-col items-center justify-center p-6">
        <div className="relative">
          <img
            src={result.dataUrl}
            alt="Your passport photo"
            className="w-[300px] rounded-lg shadow-lift ring-1 ring-slate-200"
            style={{ aspectRatio: '3 / 4' }}
          />
          <div className="absolute -right-3 -top-3 flex items-center gap-1.5 rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-white shadow-card">
            <CheckIcon /> Ready
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-500">
          600 × 800 px · JPEG · white background
        </p>
      </div>

      <div className="space-y-4">
        <div className="card p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Specification
          </h3>
          <dl className="space-y-2 text-sm">
            <SpecRow label="Dimensions" value="600 × 800 px" ok />
            <SpecRow
              label="File size"
              value={`${kb} KB`}
              ok={underLimit}
              note={underLimit ? 'under 2 MB' : 'over 2 MB!'}
            />
            <SpecRow label="Background" value="Pure white" ok />
            <SpecRow label="Format" value="JPEG" ok />
          </dl>

          <div className="mt-5 space-y-2">
            <button className="btn-primary w-full" onClick={download}>
              <DownloadIcon /> Download photo
            </button>
            <button className="btn-ghost w-full" onClick={onRetake}>
              Retake
            </button>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              AI second opinion
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
              optional
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Sends this one photo to Claude for a final ICAO sanity check. Only
            runs if a key is configured.
          </p>

          {!verdict && (
            <button
              className="btn-ghost mt-3 w-full"
              onClick={runReview}
              disabled={reviewing}
            >
              {reviewing ? 'Reviewing…' : 'Run AI review'}
            </button>
          )}

          {reviewError && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 ring-1 ring-amber-100">
              {reviewError}
            </p>
          )}

          {verdict && (
            <div className="mt-3 animate-fade-up space-y-2">
              <div
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                  verdict.pass
                    ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-100'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-100'
                }`}
              >
                {verdict.pass ? <CheckIcon /> : <WarnIcon />}
                {verdict.pass ? 'Looks compliant' : 'Needs attention'}
              </div>
              {verdict.issues.length > 0 && (
                <ul className="space-y-1 text-xs text-slate-600">
                  {verdict.issues.map((it, i) => (
                    <li key={i}>• {it}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function SpecRow({
  label,
  value,
  ok,
  note,
}: {
  label: string
  value: string
  ok: boolean
  note?: string
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd className="flex items-center gap-2 font-medium text-slate-800">
        {value}
        {note && (
          <span
            className={`text-[11px] ${ok ? 'text-brand-600' : 'text-red-600'}`}
          >
            {note}
          </span>
        )}
        <span
          className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-brand-500' : 'bg-red-500'}`}
        />
      </dd>
    </div>
  )
}

function CheckIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 12 12" fill="none">
      <path
        d="M2.5 6.2 4.8 8.5 9.5 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function WarnIcon() {
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 9v4m0 4h.01M10.3 3.9 2.4 17.6A1.6 1.6 0 0 0 3.8 20h16.4a1.6 1.6 0 0 0 1.4-2.4L13.7 3.9a1.6 1.6 0 0 0-2.8 0Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function DownloadIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 4v10m0 0 3.5-3.5M12 14l-3.5-3.5M5 18h14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
