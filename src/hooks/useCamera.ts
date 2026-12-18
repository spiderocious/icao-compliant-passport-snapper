import { useCallback, useEffect, useRef, useState } from 'react'

export interface CameraState {
  status: 'idle' | 'requesting' | 'ready' | 'denied' | 'error'
  error?: string
}

/**
 * Manage a front-facing webcam stream at a high resolution suitable for
 * cropping a 600x800 photo out of the center.
 */
export function useCamera(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [state, setState] = useState<CameraState>({ status: 'idle' })
  const streamRef = useRef<MediaStream | null>(null)

  const start = useCallback(async () => {
    setState({ status: 'requesting' })
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
      }
      setState({ status: 'ready' })
    } catch (e) {
      const err = e as DOMException
      if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
        setState({ status: 'denied' })
      } else {
        setState({ status: 'error', error: err.message })
      }
    }
  }, [videoRef])

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  useEffect(() => () => stop(), [stop])

  return { state, start, stop }
}
