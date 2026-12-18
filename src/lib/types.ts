export type CheckId =
  | 'faceFound'
  | 'headSize'
  | 'centered'
  | 'upright'
  | 'lookingStraight'
  | 'eyesOpen'
  | 'neutral'
  | 'lighting'
  | 'background'
  | 'sharpness';

export interface CheckResult {
  id: CheckId;
  label: string;
  ok: boolean;
  /** 0..1 how close to passing (for progress bars / near-miss UI). */
  score: number;
  /** Short, user-facing guidance when failing. */
  hint: string;
}

export interface FrameAnalysis {
  checks: CheckResult[];
  allOk: boolean;
  /** Normalised face box in video pixel space, for overlay drawing. */
  faceBox?: { x: number; y: number; w: number; h: number };
  /** Crown (top of head) and chin Y in video pixels, for framing overlay. */
  crownY?: number;
  chinY?: number;
  eyeLineY?: number;
  centerX?: number;
}

export interface CaptureResult {
  /** Final 600x800 JPEG as a data URL. */
  dataUrl: string;
  blob: Blob;
  bytes: number;
  width: number;
  height: number;
}
