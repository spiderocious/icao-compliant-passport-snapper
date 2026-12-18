import {
  ImageSegmenter,
  FilesetResolver,
  type ImageSegmenterResult,
} from '@mediapipe/tasks-vision'

let segmenter: ImageSegmenter | null = null
let loadingPromise: Promise<ImageSegmenter> | null = null

export async function getSegmenter(): Promise<ImageSegmenter> {
  if (segmenter) return segmenter
  if (loadingPromise) return loadingPromise
  loadingPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks('/wasm')
    const seg = await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/models/selfie_segmenter.tflite',
        delegate: 'GPU',
      },
      runningMode: 'IMAGE',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    })
    segmenter = seg
    return seg
  })()
  return loadingPromise
}

/**
 * Returns a Float32Array confidence mask (0..1, person probability) at the
 * given width/height, plus the dims. Runs on a still image/canvas.
 */
export async function segmentPerson(
  source: HTMLCanvasElement,
): Promise<{ mask: Float32Array; width: number; height: number }> {
  const seg = await getSegmenter()
  return new Promise((resolve, reject) => {
    try {
      const result: ImageSegmenterResult = seg.segment(source)
      const conf = result.confidenceMasks?.[0]
      if (!conf) {
        reject(new Error('No segmentation mask produced'))
        return
      }
      const mask = conf.getAsFloat32Array().slice()
      const width = conf.width
      const height = conf.height
      result.close()
      resolve({ mask, width, height })
    } catch (e) {
      reject(e as Error)
    }
  })
}
