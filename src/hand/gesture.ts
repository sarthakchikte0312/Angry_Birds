import type { Pt } from '../game/types';

/** Pinch hysteresis, as a ratio of thumb-index distance to hand size. Tune these if pinching feels too loose or tight. */
export const PINCH_ON = 0.38;
export const PINCH_OFF = 0.58;

/** MediaPipe hand landmark skeleton (21 points). */
export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
export const THUMB_TIP = 4;
export const INDEX_TIP = 8;

/** Normalised pinch measure: thumb tip <-> index tip distance divided by palm size (pixel space). */
export function analyzePinch(lm: Pt[], vw: number, vh: number) {
  const d = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * vw, (a.y - b.y) * vh);
  const size = Math.max(d(lm[0], lm[9]), d(lm[5], lm[17]) * 1.15, 1);
  const ratio = d(lm[THUMB_TIP], lm[INDEX_TIP]) / size;
  const point = { x: (lm[THUMB_TIP].x + lm[INDEX_TIP].x) / 2, y: (lm[THUMB_TIP].y + lm[INDEX_TIP].y) / 2 };
  return { ratio, point };
}
