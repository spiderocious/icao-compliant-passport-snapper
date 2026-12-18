import { OUTPUT, HEAD_FRAC, EYELINE_FRAC } from './spec'
import { segmentPerson } from './segmenter'
import type { FaceGeom } from './faceMath'
import type { CaptureResult } from './types'

/** Feather the mask edge and composite the subject over pure white. */
function compositeOnWhite(
  srcCanvas: HTMLCanvasElement,
  mask: Float32Array,
  maskW: number,
  maskH: number,
): HTMLCanvasElement {
  const W = srcCanvas.width
  const H = srcCanvas.height
  const sctx = srcCanvas.getContext('2d')!
  const img = sctx.getImageData(0, 0, W, H)
  const d = img.data

  // Bilinear-ish sample of the (possibly smaller) mask, with a soft threshold.
  const sampleMask = (x: number, y: number): number => {
    const mx = Math.min(maskW - 1, Math.max(0, (x / W) * maskW))
    const my = Math.min(maskH - 1, Math.max(0, (y / H) * maskH))
    const i = Math.floor(my) * maskW + Math.floor(mx)
    return mask[i] ?? 0
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = sampleMask(x, y)
      // soft alpha: person prob mapped through a smoothstep for a clean edge
      let a = (p - 0.45) / 0.2
      a = Math.max(0, Math.min(1, a))
      a = a * a * (3 - 2 * a) // smoothstep
      const i = (y * W + x) * 4
      // blend toward white where alpha < 1
      d[i] = Math.round(d[i] * a + 255 * (1 - a))
      d[i + 1] = Math.round(d[i + 1] * a + 255 * (1 - a))
      d[i + 2] = Math.round(d[i + 2] * a + 255 * (1 - a))
      d[i + 3] = 255
    }
  }
  sctx.putImageData(img, 0, 0)
  return srcCanvas
}

/** Snap near-white pixels to pure white so there's no soft matte / tint. */
function hardenWhite(canvas: HTMLCanvasElement, snap = 244): void {
  const ctx = canvas.getContext('2d')!
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] >= snap && d[i + 1] >= snap && d[i + 2] >= snap) {
      d[i] = 255
      d[i + 1] = 255
      d[i + 2] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

/** Encode a canvas to a JPEG Blob under targetBytes by lowering quality if needed. */
async function encodeUnder(
  canvas: HTMLCanvasElement,
  maxBytes: number,
): Promise<Blob> {
  let q = 0.92
  let blob = await toBlob(canvas, q)
  while (blob.size > maxBytes && q > 0.4) {
    q -= 0.08
    blob = await toBlob(canvas, q)
  }
  return blob
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('toBlob failed'))),
      OUTPUT.mime,
      quality,
    )
  })
}

/**
 * Produce the final 600x800 compliant photo from a captured still frame + the
 * face geometry measured on that frame.
 */
export async function buildPassportPhoto(
  still: HTMLCanvasElement,
  geom: FaceGeom,
): Promise<CaptureResult> {
  const W = still.width
  const H = still.height

  // 1. background removal -> white composite
  let working = still
  try {
    const { mask, width, height } = await segmentPerson(still)
    working = compositeOnWhite(still, mask, width, height)
  } catch {
    // if segmentation fails, continue with the raw frame (still may pass on a
    // genuinely plain background) rather than aborting the capture.
  }

  // 2. compute the ICAO crop window in source pixels.
  // geom gives normalised crownY/chinY/eyeLineY (0..1 of H).
  const crownPx = geom.crownY * H
  const chinPx = geom.chinY * H
  const headPx = chinPx - crownPx
  const centerXpx = geom.centerX * W

  // target: head should be HEAD_FRAC.target of the output height.
  const frameH = headPx / HEAD_FRAC.target
  const frameW = frameH * (OUTPUT.width / OUTPUT.height) // 3:4

  // vertical: place crown so eyeline lands at EYELINE_FRAC.target.
  const eyePx = geom.eyeLineY * H
  const top = eyePx - EYELINE_FRAC.target * frameH
  const left = centerXpx - frameW / 2

  // 3. draw crop onto 600x800, padding with white where out of bounds.
  const out = document.createElement('canvas')
  out.width = OUTPUT.width
  out.height = OUTPUT.height
  const octx = out.getContext('2d')!
  octx.fillStyle = '#ffffff'
  octx.fillRect(0, 0, OUTPUT.width, OUTPUT.height)
  octx.imageSmoothingEnabled = true
  octx.imageSmoothingQuality = 'high'
  octx.drawImage(
    working,
    left,
    top,
    frameW,
    frameH,
    0,
    0,
    OUTPUT.width,
    OUTPUT.height,
  )

  // 4. harden the white background
  hardenWhite(out)

  // 5. encode under 2MB
  const blob = await encodeUnder(out, OUTPUT.targetBytes)
  const dataUrl = out.toDataURL(OUTPUT.mime, 0.92)

  return {
    dataUrl,
    blob,
    bytes: blob.size,
    width: OUTPUT.width,
    height: OUTPUT.height,
  }
}
