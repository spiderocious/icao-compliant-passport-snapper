/**
 * Pixel-level checks that landmarks can't give us: sharpness, lighting balance,
 * and background whiteness. All run on a small downscaled copy for speed.
 */

export interface PixelStats {
  sharpness: number // variance of Laplacian over the face region
  faceMeanLuma: number
  leftRightLumaDiff: number
  bgMeanLuma: number
  bgChroma: number
}

/** Convert to luma (Rec. 601). */
function luma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

/**
 * @param src source canvas/video drawn onto a work canvas by the caller
 * @param faceBox normalised {x,y,w,h} 0..1 of the face region
 */
export function analyzePixels(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  faceBox: { x: number; y: number; w: number; h: number },
): PixelStats {
  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data

  // --- face region bounds in pixels ---
  const fx0 = Math.max(0, Math.floor(faceBox.x * W))
  const fy0 = Math.max(0, Math.floor(faceBox.y * H))
  const fx1 = Math.min(W, Math.ceil((faceBox.x + faceBox.w) * W))
  const fy1 = Math.min(H, Math.ceil((faceBox.y + faceBox.h) * H))

  // --- sharpness: variance of Laplacian within face region ---
  let lapSum = 0
  let lapSqSum = 0
  let lapN = 0
  const step = 2 // sample every 2px for speed
  for (let y = fy0 + 1; y < fy1 - 1; y += step) {
    for (let x = fx0 + 1; x < fx1 - 1; x += step) {
      const i = (y * W + x) * 4
      const c = luma(d[i], d[i + 1], d[i + 2])
      const up = (() => {
        const j = ((y - 1) * W + x) * 4
        return luma(d[j], d[j + 1], d[j + 2])
      })()
      const dn = (() => {
        const j = ((y + 1) * W + x) * 4
        return luma(d[j], d[j + 1], d[j + 2])
      })()
      const lf = (() => {
        const j = (y * W + (x - 1)) * 4
        return luma(d[j], d[j + 1], d[j + 2])
      })()
      const rt = (() => {
        const j = (y * W + (x + 1)) * 4
        return luma(d[j], d[j + 1], d[j + 2])
      })()
      const lap = 4 * c - up - dn - lf - rt
      lapSum += lap
      lapSqSum += lap * lap
      lapN++
    }
  }
  const lapMean = lapN ? lapSum / lapN : 0
  const sharpness = lapN ? lapSqSum / lapN - lapMean * lapMean : 0

  // --- face lighting: mean luma + left/right balance ---
  let faceLumaSum = 0
  let faceN = 0
  let leftSum = 0
  let leftN = 0
  let rightSum = 0
  let rightN = 0
  const midX = (fx0 + fx1) / 2
  for (let y = fy0; y < fy1; y += step) {
    for (let x = fx0; x < fx1; x += step) {
      const i = (y * W + x) * 4
      const l = luma(d[i], d[i + 1], d[i + 2])
      faceLumaSum += l
      faceN++
      if (x < midX) {
        leftSum += l
        leftN++
      } else {
        rightSum += l
        rightN++
      }
    }
  }
  const faceMeanLuma = faceN ? faceLumaSum / faceN : 0
  const leftMean = leftN ? leftSum / leftN : 0
  const rightMean = rightN ? rightSum / rightN : 0
  const leftRightLumaDiff = Math.abs(leftMean - rightMean)

  // --- background: sample top corners + top-center strip (above the head) ---
  let bgLumaSum = 0
  let bgChromaSum = 0
  let bgN = 0
  const sampleBg = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        const i = (y * W + x) * 4
        const r = d[i]
        const g = d[i + 1]
        const b = d[i + 2]
        bgLumaSum += luma(r, g, b)
        // chroma ~ max-min of channels (0 = perfectly grey/white)
        bgChromaSum += Math.max(r, g, b) - Math.min(r, g, b)
        bgN++
      }
    }
  }
  const cornerW = Math.floor(W * 0.14)
  const cornerH = Math.floor(H * 0.14)
  sampleBg(0, cornerW, 0, cornerH) // top-left
  sampleBg(W - cornerW, W, 0, cornerH) // top-right
  sampleBg(Math.floor(W * 0.4), Math.floor(W * 0.6), 0, Math.floor(H * 0.08)) // top-center
  const bgMeanLuma = bgN ? bgLumaSum / bgN : 0
  const bgChroma = bgN ? bgChromaSum / bgN : 0

  return {
    sharpness,
    faceMeanLuma,
    leftRightLumaDiff,
    bgMeanLuma,
    bgChroma,
  }
}
