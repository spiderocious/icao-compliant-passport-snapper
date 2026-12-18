/**
 * Nigeria Immigration Service (NIS) / ICAO passport-photo specification.
 *
 * Source: passport.immigration.gov.ng "Test Photo Upload" page.
 *   - Output image: exactly 600 x 800 px, < 2 MB, JPEG, white background.
 *   - Print equivalent: 35 mm x 45 mm.
 *   - Head (crown to chin): at least 29 mm, no more than 34 mm  -> ~64%..76% of 45mm.
 *   - White background, even lighting, no apparel/eyewear, neutral expression,
 *     mouth closed, both eyes open, face centred, looking straight at camera.
 *
 * We translate the mm spec into fractions of the final 800 px-tall frame.
 */

export const OUTPUT = {
  width: 600,
  height: 800,
  maxBytes: 2 * 1024 * 1024, // < 2 MB (hard ceiling the portal enforces)
  // We target comfortably under the ceiling for upload reliability.
  targetBytes: 900 * 1024,
  mime: 'image/jpeg' as const,
} as const;

// Print geometry (mm)
export const MM = {
  photoW: 35,
  photoH: 45,
  headMin: 29,
  headMax: 34,
} as const;

/**
 * Head height as a fraction of the full 45 mm frame height.
 * 29/45 = 0.644 ; 34/45 = 0.756. We aim for the middle with a safety band.
 */
export const HEAD_FRAC = {
  min: MM.headMin / MM.photoH, // 0.644
  max: MM.headMax / MM.photoH, // 0.756
  target: 0.69,
} as const;

/**
 * Vertical placement: the eye line should sit roughly 0.42..0.50 down from the
 * top of the frame for a head of this size, leaving headroom above the crown.
 */
export const EYELINE_FRAC = {
  min: 0.4,
  max: 0.52,
  target: 0.46,
} as const;

/** How far the face midpoint may sit from horizontal centre (fraction of width). */
export const CENTER_TOL_X = 0.06;

/** Max allowed head roll (tilt), degrees. NIS flags small tilts, so keep tight. */
export const MAX_ROLL_DEG = 4;

/** Max allowed yaw/pitch (turn/nod), degrees, approximated from landmarks.
 * Pitch kept tight because looking slightly DOWN reads as "eyes not open /
 * not looking at camera" to the NIS checker. */
export const MAX_YAW_DEG = 7;
export const MAX_PITCH_DEG = 6;

/** Iris vertical position (0 top lid .. 1 bottom lid). ~0.5 = straight ahead.
 * Above this, the eyes are looking down even if the head is level. */
export const MAX_GAZE_DOWN = 0.62;

/** Eyes-open: minimum eye-aspect-ratio and max allowed "blink" blendshape.
 * NIS is strict about eyes — a relaxed/half-closed eye gets rejected. We want
 * eyes CLEARLY open (EAR ~0.21+) and a low blink score. */
export const EYE_OPEN = {
  minEAR: 0.21,
  maxBlinkScore: 0.28,
} as const;

/** Neutral expression: max allowed smile / mouth-open blendshape scores. */
export const EXPRESSION = {
  maxSmile: 0.32,
  maxMouthOpen: 0.22,
} as const;

/** Sharpness: variance-of-Laplacian threshold on the face region (higher = sharper). */
export const MIN_SHARPNESS = 55;

/** Lighting: face-region luminance mean must be mid-range and left/right balanced. */
export const LIGHTING = {
  minMeanLuma: 70, // not too dark (0..255)
  maxMeanLuma: 225, // not blown out
  maxLeftRightDiff: 42, // even lighting across the face
} as const;

/**
 * Background check. We composite the subject onto PURE WHITE on capture, so the
 * wall does NOT need to be white — only plain (uniform, not busy/cluttered) and
 * light enough for clean segmentation. So we require:
 *   - not too dark (so the segmenter separates subject from wall reliably)
 *   - low color saturation (a neutral/plain wall, not a vivid or patterned one)
 * A grey, beige, cream or off-white wall all pass and become white on export.
 */
export const BG_WHITE = {
  minLuma: 105, // just needs to be a light-ish plain wall, not pure white
  maxChroma: 40, // allow grey/beige/cream; reject strongly colored/busy scenes
} as const;

/** How many consecutive good frames before the shutter auto-fires. */
export const STABLE_FRAMES_REQUIRED = 12;

/** Countdown seconds once the frame is locked-in good. */
export const COUNTDOWN_SECONDS = 3;
