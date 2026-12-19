import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Pt } from '../game/types';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** Thin wrapper around MediaPipe's HandLandmarker (real-time, VIDEO running mode, single hand). */
export class HandTracker {
  private constructor(private lm: HandLandmarker) {}

  static async create(): Promise<HandTracker> {
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const make = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    try {
      return new HandTracker(await make('GPU'));
    } catch {
      return new HandTracker(await make('CPU'));
    }
  }

  /** Returns the 21 normalised landmarks of the first hand, or null. Timestamps must increase. */
  detect(video: HTMLVideoElement, timestampMs: number): Pt[] | null {
    const res = this.lm.detectForVideo(video, timestampMs);
    return res.landmarks[0] ?? null;
  }

  close() {
    this.lm.close();
  }
}
