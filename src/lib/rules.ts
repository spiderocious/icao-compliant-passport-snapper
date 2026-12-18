import {
  CENTER_TOL_X,
  MAX_ROLL_DEG,
  MAX_YAW_DEG,
  MAX_PITCH_DEG,
  MAX_GAZE_DOWN,
  EYE_OPEN,
  EXPRESSION,
  MIN_SHARPNESS,
  LIGHTING,
  BG_WHITE,
} from './spec'
import type { FaceGeom } from './faceMath'
import { getBlendshape } from './faceMath'
import type { PixelStats } from './pixelAnalysis'
import type { CheckResult, FrameAnalysis } from './types'
import type { FaceLandmarkerResult } from '@mediapipe/tasks-vision'

/** clamp helper for 0..1 scores */
const c01 = (n: number) => Math.max(0, Math.min(1, n))

/** score that is 1 when value in [lo,hi], decaying outside. */
function bandScore(v: number, lo: number, hi: number, soft: number): number {
  if (v >= lo && v <= hi) return 1
  const d = v < lo ? lo - v : v - hi
  return c01(1 - d / soft)
}

export function evaluate(
  res: FaceLandmarkerResult | null,
  geom: FaceGeom | null,
  px: PixelStats | null,
): FrameAnalysis {
  const checks: CheckResult[] = []

  if (!res || !geom) {
    checks.push({
      id: 'faceFound',
      label: 'Face detected',
      ok: false,
      score: 0,
      hint: 'Center your face in the frame and make sure the room is lit.',
    })
    return { checks, allOk: false }
  }

  checks.push({
    id: 'faceFound',
    label: 'Face detected',
    ok: true,
    score: 1,
    hint: '',
  })

  // --- head size (crown->chin as fraction of frame height) ---
  // In the LIVE preview the capture crop targets head ~= HEAD_FRAC.target of the
  // final frame. We measure headFrac relative to the expected capture window,
  // which we model as the face occupying the central band. Here we evaluate the
  // raw faceHeight vs the video height and guide the user to the right distance.
  const headFrac = geom.faceHeight // already a fraction of video height
  // The capture pipeline re-crops, so we accept a broad live band and let the
  // export enforce exact sizing; still guide distance here.
  const headOk = headFrac >= 0.3 && headFrac <= 0.62
  checks.push({
    id: 'headSize',
    label: 'Head size & distance',
    ok: headOk,
    score: bandScore(headFrac, 0.3, 0.62, 0.15),
    hint:
      headFrac < 0.3
        ? 'Move a bit closer to the camera.'
        : headFrac > 0.62
          ? 'Move back a little from the camera.'
          : '',
  })

  // --- centering ---
  const centerOff = Math.abs(geom.centerX - 0.5)
  const centeredOk = centerOff <= CENTER_TOL_X
  checks.push({
    id: 'centered',
    label: 'Face centered',
    ok: centeredOk,
    score: bandScore(centerOff, 0, CENTER_TOL_X, 0.1),
    hint: centeredOk
      ? ''
      : geom.centerX < 0.5
        ? 'Move slightly to your left so your face is centered.'
        : 'Move slightly to your right so your face is centered.',
  })

  // Note: eyeline vertical placement (EYELINE_FRAC) is enforced exactly by the
  // export pipeline, which crops so the eyeline lands at the target height.
  // We intentionally don't fail the live frame on eyeline — the crop fixes it.

  // --- upright (roll) ---
  const rollOk = Math.abs(geom.rollDeg) <= MAX_ROLL_DEG
  checks.push({
    id: 'upright',
    label: 'Head straight (not tilted)',
    ok: rollOk,
    score: bandScore(Math.abs(geom.rollDeg), 0, MAX_ROLL_DEG, 8),
    hint: rollOk ? '' : 'Level your head — tilt it slightly to straighten up.',
  })

  // --- looking straight (yaw/pitch + eye gaze) ---
  const yaw = geom.yaw ?? 0
  const pitch = geom.pitch ?? 0
  const gazeDownOk = geom.gazeDown <= MAX_GAZE_DOWN
  const straightOk =
    Math.abs(yaw) <= MAX_YAW_DEG &&
    Math.abs(pitch) <= MAX_PITCH_DEG &&
    gazeDownOk
  checks.push({
    id: 'lookingStraight',
    label: 'Looking at the camera',
    ok: straightOk,
    score: Math.min(
      bandScore(Math.abs(yaw), 0, MAX_YAW_DEG, 12),
      bandScore(Math.abs(pitch), 0, MAX_PITCH_DEG, 12),
      bandScore(geom.gazeDown, 0, MAX_GAZE_DOWN, 0.25),
    ),
    hint: straightOk
      ? ''
      : !gazeDownOk
        ? 'Look straight at the camera — your eyes are looking down.'
        : Math.abs(yaw) > MAX_YAW_DEG
          ? 'Face the camera directly — turn your head to center.'
          : 'Keep your chin level — don’t look up or down.',
  })

  // --- eyes open (EAR + blink blendshape) ---
  const blinkL = getBlendshape(res, 'eyeBlinkLeft')
  const blinkR = getBlendshape(res, 'eyeBlinkRight')
  const earOk = geom.leftEAR >= EYE_OPEN.minEAR && geom.rightEAR >= EYE_OPEN.minEAR
  const blinkOk =
    blinkL <= EYE_OPEN.maxBlinkScore && blinkR <= EYE_OPEN.maxBlinkScore
  const eyesOpenOk = earOk && blinkOk
  checks.push({
    id: 'eyesOpen',
    label: 'Both eyes open',
    ok: eyesOpenOk,
    score: Math.min(
      bandScore(Math.min(geom.leftEAR, geom.rightEAR), EYE_OPEN.minEAR, 1, 0.08),
      1 - Math.max(blinkL, blinkR),
    ),
    hint: eyesOpenOk ? '' : 'Open both eyes wide and look straight ahead.',
  })

  // --- neutral expression (no smile, mouth closed) ---
  const smile = Math.max(
    getBlendshape(res, 'mouthSmileLeft'),
    getBlendshape(res, 'mouthSmileRight'),
  )
  const mouthOpen = getBlendshape(res, 'jawOpen')
  const neutralOk =
    smile <= EXPRESSION.maxSmile && mouthOpen <= EXPRESSION.maxMouthOpen
  checks.push({
    id: 'neutral',
    label: 'Neutral face, mouth closed',
    ok: neutralOk,
    score: Math.min(1 - smile / (EXPRESSION.maxSmile * 2), 1 - mouthOpen),
    hint: neutralOk
      ? ''
      : smile > EXPRESSION.maxSmile
        ? 'Relax your face — no smiling.'
        : 'Close your mouth and relax your lips.',
  })

  // --- lighting ---
  if (px) {
    const lightOk =
      px.faceMeanLuma >= LIGHTING.minMeanLuma &&
      px.faceMeanLuma <= LIGHTING.maxMeanLuma &&
      px.leftRightLumaDiff <= LIGHTING.maxLeftRightDiff
    checks.push({
      id: 'lighting',
      label: 'Even lighting',
      ok: lightOk,
      score: Math.min(
        bandScore(px.faceMeanLuma, LIGHTING.minMeanLuma, LIGHTING.maxMeanLuma, 40),
        bandScore(px.leftRightLumaDiff, 0, LIGHTING.maxLeftRightDiff, 30),
      ),
      hint: lightOk
        ? ''
        : px.faceMeanLuma < LIGHTING.minMeanLuma
          ? 'Too dark — face a window or add light.'
          : px.faceMeanLuma > LIGHTING.maxMeanLuma
            ? 'Too bright — reduce direct light.'
            : 'Uneven light — face the light source straight on.',
    })

    // --- background: plain & light enough to segment (we whiten it on capture) ---
    const bgOk =
      px.bgMeanLuma >= BG_WHITE.minLuma && px.bgChroma <= BG_WHITE.maxChroma
    checks.push({
      id: 'background',
      label: 'Plain background',
      ok: bgOk,
      score: Math.min(
        bandScore(px.bgMeanLuma, BG_WHITE.minLuma, 255, 60),
        bandScore(px.bgChroma, 0, BG_WHITE.maxChroma, 30),
      ),
      hint: bgOk
        ? ''
        : px.bgMeanLuma < BG_WHITE.minLuma
          ? 'Too dark behind you — add light or move to a lighter spot. (We whiten it on capture.)'
          : 'Move to a plainer wall — avoid busy or strongly colored backgrounds. (We whiten it on capture.)',
    })

    // --- sharpness ---
    const sharpOk = px.sharpness >= MIN_SHARPNESS
    checks.push({
      id: 'sharpness',
      label: 'Sharp & in focus',
      ok: sharpOk,
      score: bandScore(px.sharpness, MIN_SHARPNESS, 1e9, MIN_SHARPNESS),
      hint: sharpOk ? '' : 'Hold still — image looks blurry. Clean your lens.',
    })
  }

  const allOk = checks.every((c) => c.ok)

  return {
    checks,
    allOk,
    centerX: geom.centerX,
    crownY: geom.crownY,
    chinY: geom.chinY,
    eyeLineY: geom.eyeLineY,
    faceBox: {
      x: Math.max(0, geom.centerX - geom.faceWidth * 0.75),
      y: Math.max(0, geom.crownY),
      w: Math.min(1, geom.faceWidth * 1.5),
      h: Math.min(1, geom.chinY - geom.crownY),
    },
  }
}
