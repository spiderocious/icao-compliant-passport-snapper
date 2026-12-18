export function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <div className="mx-auto max-w-2xl animate-fade-up text-center">
      <div className="card p-8 sm:p-10">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 ring-1 ring-brand-100">
          <svg className="h-8 w-8 text-brand-500" viewBox="0 0 24 24" fill="none">
            <rect x="6" y="3" width="12" height="18" rx="2" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="12" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8 18c0-2.3 1.8-3.6 4-3.6s4 1.3 4 3.6" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-slate-900">
          Take a compliant passport photo
        </h2>
        <p className="mx-auto mt-3 max-w-md text-slate-500">
          Your webcam, checked live against every Nigerian passport rule. The
          shutter only fires when all checks pass — then you get a
          ready-to-upload <strong>600 × 800</strong> photo on a white background.
        </p>

        <div className="mt-7 grid gap-3 text-left sm:grid-cols-3">
          <Feature title="Private" body="Camera stays on your device. Nothing uploaded." />
          <Feature title="Guided" body="Live oval + checklist tell you exactly what to fix." />
          <Feature title="Exact spec" body="600×800, under 2MB, white background, auto-cropped." />
        </div>

        <button className="btn-primary mx-auto mt-8 px-8 py-3.5 text-base" onClick={onStart}>
          Start camera
        </button>
        <p className="mt-3 text-xs text-slate-400">
          Your browser will ask for camera permission.
        </p>
      </div>
    </div>
  )
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-100">
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-brand-500" />
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{body}</p>
    </div>
  )
}
