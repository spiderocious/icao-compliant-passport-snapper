import { useEffect, useRef } from 'react'
import { EYELINE_FRAC } from '../lib/spec'
import type { FrameAnalysis } from '../lib/types'

/**
 * Draws the ICAO framing guide (oval + crown/chin/eye lines) and tints it green
 * when all checks pass. Sits absolutely over the mirrored video.
 */
export function CameraOverlay({
  analysis,
  mirrored = true,
}: {
  analysis: FrameAnalysis | null
  mirrored?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const parent = canvas.parentElement
    if (!parent) return
    const W = parent.clientWidth
    const H = parent.clientHeight
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, W, H)

    const good = analysis?.allOk ?? false
    const stroke = good ? 'rgba(31,122,67,0.95)' : 'rgba(255,255,255,0.85)'

    // The guide oval: centered horizontally, head occupies ~0.62 of height.
    const cx = W / 2
    const ovalH = H * 0.64
    const ovalW = ovalH * 0.72
    const eyeY = H * EYELINE_FRAC.target
    const cy = eyeY + ovalH * 0.08 // oval center slightly below eyeline

    // dim outside the oval
    ctx.save()
    ctx.fillStyle = good ? 'rgba(31,122,67,0.10)' : 'rgba(10,15,25,0.42)'
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.ellipse(cx, cy, ovalW / 2, ovalH / 2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // oval outline
    ctx.lineWidth = 3
    ctx.strokeStyle = stroke
    ctx.setLineDash(good ? [] : [10, 8])
    ctx.beginPath()
    ctx.ellipse(cx, cy, ovalW / 2, ovalH / 2, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])

    // eye guide line
    ctx.strokeStyle = good ? 'rgba(31,122,67,0.6)' : 'rgba(255,255,255,0.5)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(cx - ovalW * 0.42, eyeY)
    ctx.lineTo(cx + ovalW * 0.42, eyeY)
    ctx.stroke()

    // tiny label
    ctx.fillStyle = stroke
    ctx.font = '600 12px Inter, system-ui, sans-serif'
    ctx.textAlign = 'center'
    const label = mirrored ? 'eye line' : 'eye line'
    ctx.fillText(label, cx, eyeY - 8)
  }, [analysis, mirrored])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}
