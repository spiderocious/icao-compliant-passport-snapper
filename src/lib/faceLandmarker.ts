import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarkerResult,
} from '@mediapipe/tasks-vision'

let landmarker: FaceLandmarker | null = null
let loadingPromise: Promise<FaceLandmarker> | null = null

/**
 * Load the FaceLandmarker once. WASM + model are served locally from /public,
 * so nothing is fetched from a third-party CDN at runtime and it works offline.
 */
export async function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (landmarker) return landmarker
  if (loadingPromise) return loadingPromise

  loadingPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks('/wasm')
    const lm = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/models/face_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    })
    landmarker = lm
    return lm
  })()

  return loadingPromise
}

export function detect(
  video: HTMLVideoElement,
  timestampMs: number,
): FaceLandmarkerResult | null {
  if (!landmarker) return null
  try {
    return landmarker.detectForVideo(video, timestampMs)
  } catch {
    return null
  }
}

export type { FaceLandmarkerResult }
