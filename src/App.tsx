import { useState } from 'react'
import { Welcome } from './components/Welcome'
import { CaptureStage } from './components/CaptureStage'
import { ResultStage } from './components/ResultStage'
import type { CaptureResult } from './lib/types'

type Stage = 'welcome' | 'capture' | 'result'

export default function App() {
  const [stage, setStage] = useState<Stage>('welcome')
  const [result, setResult] = useState<CaptureResult | null>(null)

  return (
    <div className="bg-grid min-h-full">
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500">
              <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                <rect x="6" y="3" width="12" height="18" rx="2" stroke="currentColor" strokeWidth="1.7" />
                <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8 18c0-2.2 1.8-3.5 4-3.5s4 1.3 4 3.5" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold text-slate-900">Passport Photo Studio</p>
              <p className="text-[11px] text-slate-400">ICAO · Nigeria 600×800</p>
            </div>
          </div>
          <Steps stage={stage} />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
        {stage === 'welcome' && (
          <Welcome onStart={() => setStage('capture')} />
        )}
        {stage === 'capture' && (
          <CaptureStage
            onCaptured={(r) => {
              setResult(r)
              setStage('result')
            }}
          />
        )}
        {stage === 'result' && result && (
          <ResultStage
            result={result}
            onRetake={() => {
              setResult(null)
              setStage('capture')
            }}
          />
        )}
      </main>

      <footer className="mx-auto max-w-5xl px-5 pb-10 pt-4 text-center text-xs text-slate-400">
        Runs entirely in your browser. Your camera feed never leaves your device.
        Not affiliated with the Nigeria Immigration Service.
      </footer>
    </div>
  )
}

function Steps({ stage }: { stage: Stage }) {
  const items: { id: Stage; label: string }[] = [
    { id: 'welcome', label: 'Start' },
    { id: 'capture', label: 'Capture' },
    { id: 'result', label: 'Download' },
  ]
  const idx = items.findIndex((i) => i.id === stage)
  return (
    <ol className="hidden items-center gap-2 sm:flex">
      {items.map((it, i) => (
        <li key={it.id} className="flex items-center gap-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
              i <= idx
                ? 'bg-brand-500 text-white'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            {i + 1}
          </span>
          <span
            className={`text-xs font-medium ${
              i <= idx ? 'text-slate-700' : 'text-slate-400'
            }`}
          >
            {it.label}
          </span>
          {i < items.length - 1 && (
            <span className="h-px w-5 bg-slate-200" />
          )}
        </li>
      ))}
    </ol>
  )
}
