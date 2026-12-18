import type { FaceLandmarkerResult } from '@mediapipe/tasks-vision'

export interface NormLandmark {
  x: number // 0..1 of width
  y: number // 0..1 of height
  z: number
}

/** Canonical MediaPipe FaceMesh landmark indices we rely on. */
export const IDX = {
  // Eyes (for eye-aspect-ratio)
  leftEye: { l: 33, r: 133, top: 159, bottom: 145 },
  rightEye: { l: 362, r: 263, top: 386, bottom: 374 },
  // Mouth
  mouth: { l: 61, r: 291, top: 13, bottom: 14 },
  // Face extremities
  chin: 152,
  foreheadTop: 10, // top of forehead (not crown — we extrapolate up for hair)
  noseTip: 1,
  leftCheek: 234,
  rightCheek: 454,
  // Iris centres (478-landmark model). Used to detect downcast gaze.
  leftIris: 468,
  rightIris: 473,
} as const

export function getBlendshape(
  res: FaceLandmarkerResult,
  name: string,
): number {
  const cats = res.faceBlendshapes?.[0]?.categories
  if (!cats) return 0
  const c = cats.find((x) => x.categoryName === name)
  return c ? c.score : 0
}

function dist(a: NormLandmark, b: NormLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Eye aspect ratio: vertical opening / horizontal width. */
export function eyeAspectRatio(
  lms: NormLandmark[],
  eye: { l: number; r: number; top: number; bottom: number },
): number {
  const w = dist(lms[eye.l], lms[eye.r])
  const h = dist(lms[eye.top], lms[eye.bottom])
  if (w === 0) return 0
  return h / w
}

/** Head roll (in-plane tilt) in degrees from the two eye centres. */
export function headRollDeg(lms: NormLandmark[]): number {
  const le = lms[IDX.leftEye.l]
  const re = lms[IDX.rightEye.r]
  const dy = re.y - le.y
  const dx = re.x - le.x
  return (Math.atan2(dy, dx) * 180) / Math.PI
}

/**
 * Extract yaw and pitch (degrees) from the 4x4 facial transformation matrix,
 * if present. Returns null when unavailable.
 */
export function headYawPitch(
  res: FaceLandmarkerResult,
): { yaw: number; pitch: number } | null {
  const m = res.facialTransformationMatrixes?.[0]?.data
  if (!m || m.length < 16) return null
  // Column-major 4x4. Rotation part:
  // yaw   = atan2(-r20, sqrt(r00^2 + r10^2))   (approx)
  const r00 = m[0]
  const r10 = m[1]
  const r20 = m[2]
  const r21 = m[6]
  const r22 = m[10]
  const yaw = Math.atan2(-r20, Math.hypot(r00, r10))
  const pitch = Math.atan2(r21, r22)
  return {
    yaw: (yaw * 180) / Math.PI,
    pitch: (pitch * 180) / Math.PI,
  }
}

/**
 * Estimate crown (top of head incl. hair) from forehead-top landmark and face
 * height. The mesh stops at the forehead; hair adds ~18% of face height above.
 */
export function estimateCrownY(lms: NormLandmark[]): number {
  const forehead = lms[IDX.foreheadTop].y
  const chin = lms[IDX.chin].y
  const faceH = chin - forehead
  return forehead - faceH * 0.26 // extrapolate up to include hairline/crown
}

export interface FaceGeom {
  lms: NormLandmark[]
  crownY: number
  chinY: number
  eyeLineY: number
  centerX: number
  faceWidth: number
  faceHeight: number
  rollDeg: number
  yaw: number | null
  pitch: number | null
  leftEAR: number
  rightEAR: number
  /** Iris vertical position within the eye opening, 0 (top lid) .. 1 (bottom
   * lid). ~0.5 = looking straight; high values = looking down. */
  gazeDown: number
}

/** Where the iris sits vertically between upper and lower lid for one eye. */
function irisVertical(
  lms: NormLandmark[],
  eye: { top: number; bottom: number },
  irisIdx: number,
): number {
  const top = lms[eye.top]?.y
  const bottom = lms[eye.bottom]?.y
  const iris = lms[irisIdx]?.y
  if (top == null || bottom == null || iris == null) return 0.5
  const span = bottom - top
  if (Math.abs(span) < 1e-5) return 0.5
  return (iris - top) / span
}

export function computeGeom(res: FaceLandmarkerResult): FaceGeom | null {
  const lmsRaw = res.faceLandmarks?.[0]
  if (!lmsRaw) return null
  const lms = lmsRaw as NormLandmark[]

  const crownY = estimateCrownY(lms)
  const chinY = lms[IDX.chin].y
  const leftEyeC = {
    x: (lms[IDX.leftEye.l].x + lms[IDX.leftEye.r].x) / 2,
    y: (lms[IDX.leftEye.l].y + lms[IDX.leftEye.r].y) / 2,
  }
  const rightEyeC = {
    x: (lms[IDX.rightEye.l].x + lms[IDX.rightEye.r].x) / 2,
    y: (lms[IDX.rightEye.l].y + lms[IDX.rightEye.r].y) / 2,
  }
  const eyeLineY = (leftEyeC.y + rightEyeC.y) / 2
  const centerX = (leftEyeC.x + rightEyeC.x) / 2
  const faceWidth = Math.abs(lms[IDX.rightCheek].x - lms[IDX.leftCheek].x)
  const faceHeight = chinY - crownY
  const yp = headYawPitch(res)

  return {
    lms,
    crownY,
    chinY,
    eyeLineY,
    centerX,
    faceWidth,
    faceHeight,
    rollDeg: headRollDeg(lms),
    yaw: yp?.yaw ?? null,
    pitch: yp?.pitch ?? null,
    leftEAR: eyeAspectRatio(lms, IDX.leftEye),
    rightEAR: eyeAspectRatio(lms, IDX.rightEye),
    gazeDown:
      (irisVertical(lms, IDX.leftEye, IDX.leftIris) +
        irisVertical(lms, IDX.rightEye, IDX.rightIris)) /
      2,
  }
}
