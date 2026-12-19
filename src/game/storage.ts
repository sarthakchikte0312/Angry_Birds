export interface Progress { unlocked: number; stars: number[]; best: number[] }
const KEY = 'gesture-birds-progress-v1';

export function loadProgress(total: number): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (p && Array.isArray(p.stars) && Array.isArray(p.best)) {
      return {
        unlocked: Math.min(total - 1, Math.max(0, p.unlocked | 0)),
        stars: Array.from({ length: total }, (_, i) => p.stars[i] | 0),
        best: Array.from({ length: total }, (_, i) => p.best[i] | 0),
      };
    }
  } catch { /* ignore */ }
  return { unlocked: 0, stars: Array(total).fill(0), best: Array(total).fill(0) };
}

export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}
