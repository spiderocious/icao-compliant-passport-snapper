import type { FrameAnalysis } from '../lib/types'

const CHECK_ORDER = [
  'faceFound',
  'headSize',
  'centered',
  'upright',
  'lookingStraight',
  'eyesOpen',
  'neutral',
  'lighting',
  'background',
  'sharpness',
] as const

export function Checklist({ analysis }: { analysis: FrameAnalysis | null }) {
  const byId = new Map(analysis?.checks.map((c) => [c.id, c]) ?? [])
  const activeHint = analysis?.checks.find((c) => !c.ok)?.hint

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Live checks</h3>
        <span className="text-xs text-slate-400">
          {analysis ? `${analysis.checks.filter((c) => c.ok).length}/${analysis.checks.length}` : '—'}
        </span>
      </div>

      <ul className="space-y-1.5">
        {CHECK_ORDER.map((id) => {
          const c = byId.get(id)
          const label = c?.label || defaultLabel(id)
          const ok = c?.ok ?? false
          const pending = !c
          return (
            <li
              key={id}
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm"
            >
              <StatusDot ok={ok} pending={pending} />
              <span
                className={
                  ok
                    ? 'text-slate-700'
                    : pending
                      ? 'text-slate-300'
                      : 'text-slate-500'
                }
              >
                {label}
              </span>
            </li>
          )
        })}
      </ul>

      {activeHint && (
        <div className="mt-4 animate-fade-up rounded-xl bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-800 ring-1 ring-amber-100">
          {activeHint}
        </div>
      )}
    </div>
  )
}

function defaultLabel(id: string): string {
  const map: Record<string, string> = {
    faceFound: 'Face detected',
    headSize: 'Head size & distance',
    centered: 'Face centered',
    upright: 'Head straight (not tilted)',
    lookingStraight: 'Looking at the camera',
    eyesOpen: 'Both eyes open',
    neutral: 'Neutral face, mouth closed',
    lighting: 'Even lighting',
    background: 'Plain light background',
    sharpness: 'Sharp & in focus',
  }
  return map[id] ?? id
}

function StatusDot({ ok, pending }: { ok: boolean; pending: boolean }) {
  if (pending) {
    return <span className="h-4 w-4 shrink-0 rounded-full bg-slate-100" />
  }
  if (ok) {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-500">
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-white" fill="none">
          <path
            d="M2.5 6.2 4.8 8.5 9.5 3.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
    </span>
  )
}
