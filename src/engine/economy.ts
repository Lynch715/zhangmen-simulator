import { BALANCE, BUILDINGS, RANKS } from '../data/core';
import type { BuildingId, Rank } from './types';

export const wageFor = (rank: Rank, realm: number) => Math.round(RANKS[rank].wage * (1 + 0.2 * realm));
export const maintenance = (b: Record<BuildingId, number>) => Math.round(Object.values(b).reduce((s, lv) => s + Math.pow(lv, 1.6) * 5, 0));

export function buildingCost(id: BuildingId, lv: number) {
  const b = BUILDINGS[id].base;
  const f = Math.pow(1.8, lv);
  return { silver: Math.round(b.silver * f), iron: Math.round(Math.max(lv >= 5 ? 8 : 0, b.iron ?? 0) * f) };
}

export function buildingEffect(id: BuildingId, lv: number) {
  const b = BUILDINGS[id];
  if (!lv && b.unbuilt) return b.unbuilt;
  return b.effect.replace(/\{(\d+)\}/g, (_, token: string) => {
    const field = b.values[Number(token)];
    const perLevel = typeof field.perLevel === 'number' ? field.perLevel : BALANCE[field.perLevel];
    return String((field.base ?? 0) + lv * perLevel);
  });
}
