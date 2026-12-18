import { useEffect, useRef, useState } from 'react'
import { getFaceLandmarker, detect } from '../lib/faceLandmarker'
import { computeGeom, type FaceGeom } from '../lib/faceMath'
import { analyzePixels } from '../lib/pixelAnalysis'
import { evaluate } from '../lib/rules'
import { STABLE_FRAMES_REQUIRED } from '../lib/spec'
import type { FrameAnalysis } from '../lib/types'

interface Options {
  enabled: boolean
}

export function useFrameAnalysis(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  { enabled }: Options,
) {
  const [analysis, setAnalysis] = useState<FrameAnalysis | null>(null)
  const [modelReady, setModelReady] = useState(false)
  const [stableCount, setStableCount] = useState(0)
  // latest good geometry, so capture can reuse it
  const lastGeomRef = useRef<FaceGeom | null>(null)
  const rafRef = useRef<number>(0)
  const workRef = useRef<HTMLCanvasElement | null>(null)
  const lastTsRef = useRef<number>(-1)

  useEffect(() => {
    let mounted = true
    getFaceLandmarker()
      .then(() => mounted && setModelReady(true))
      .catch(() => mounted && setModelReady(false))
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!enabled || !modelReady) return
    if (!workRef.current) {
      workRef.current = document.createElement('canvas')
    }

    const loop = () => {
      const video = videoRef.current
      if (video && video.readyState >= 2) {
        const ts = performance.now()
        if (ts !== lastTsRef.current) {
          lastTsRef.current = ts
          const res = detect(video, ts)
          const geom = res ? computeGeom(res) : null

          // pixel analysis on a downscaled copy for speed
          let px = null
          const work = workRef.current!
          const scale = 0.4
          const W = Math.round(video.videoWidth * scale)
          const Hh = Math.round(video.videoHeight * scale)
          if (W > 0 && Hh > 0 && geom) {
            work.width = W
            work.height = Hh
            const wctx = work.getContext('2d', { willReadFrequently: true })!
            wctx.drawImage(video, 0, 0, W, Hh)
            px = analyzePixels(wctx, W, Hh, {
              x: geom.centerX - geom.faceWidth * 0.75,
              y: geom.crownY,
              w: geom.faceWidth * 1.5,
              h: geom.chinY - geom.crownY,
            })
          }

          const a = evaluate(res, geom, px)
          lastGeomRef.current = geom
          setAnalysis(a)
          setStableCount((prev) => {
            const next = a.allOk ? prev + 1 : 0
            return Math.min(next, STABLE_FRAMES_REQUIRED + 1)
          })
        }
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [enabled, modelReady, videoRef])

  const stable = stableCount >= STABLE_FRAMES_REQUIRED

  return { analysis, modelReady, stable, stableCount, lastGeomRef }
}
