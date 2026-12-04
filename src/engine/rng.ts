import type { GameState } from './types';

export function keyedRng(seed: number, key: string) {
  let hash = seed | 0;
  for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  return { rngState: hash };
}

// 可存档的种子随机数（mulberry32）。状态保存在 GameState.rngState 中。
export function rand(g: { rngState: number }): number {
  let t = (g.rngState = (g.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (g: GameState, min: number, max: number) => Math.floor(rand(g) * (max - min + 1)) + min;
export const randRange = (g: GameState, r: [number, number]) => randInt(g, Math.min(r[0], r[1]), Math.max(r[0], r[1]));
export const chance = (g: Pick<GameState, 'rngState'>, p: number) => rand(g) < p;
export const pick = <T>(g: GameState, arr: readonly T[]): T => arr[Math.floor(rand(g) * arr.length)];
export function weighted<T>(g: Pick<GameState, 'rngState'>, items: T[], w: (t: T) => number): T {
  const total = items.reduce((s, i) => s + Math.max(0, w(i)), 0);
  let r = rand(g) * total;
  for (const i of items) {
    r -= Math.max(0, w(i));
    if (r <= 0) return i;
  }
  return items[items.length - 1];
}
/** 近似正态分布 */
export function gauss(g: GameState, mean: number, sd: number) {
  const u = (rand(g) + rand(g) + rand(g) + rand(g) - 2) / 0.8165; // 方差≈1
  return mean + u * sd;
}
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
