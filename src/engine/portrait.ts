import { RANKS } from '../data/core';
import { BEARDS, BROWS, CLOTHS, COLLARS, EYES, FACES, HAIR, HEADWEAR, MOUTHS, NOSES } from '../data/portraits';
import { SECTS } from '../data/world';
import type { Alignment, Disciple } from './types';

// A separate random stream for each plate and part. No state from gameplay.
export function portraitRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function portraitSpec(d: Disciple, alignment?: Alignment) {
  const roll = (slot: string) => portraitRoll(d.id + ':' + slot);
  const part = <T>(slot: string, options: readonly T[]) => options[Math.floor(roll(slot) * options.length)];
  const school = alignment ?? SECTS.find((sect) => sect.id === d.sectId)?.align ?? '中';
  const wear = HEADWEAR.filter((x) => RANKS[x.rank].order >= RANKS[d.rank].order);
  return {
    face: part(
      'face',
      FACES.filter((x) => x.gender === d.gender),
    ),
    brows: part('brows', BROWS),
    eyes: part('eyes', EYES),
    nose: part('nose', NOSES),
    mouth: part('mouth', MOUTHS),
    hair: part(
      'hair',
      HAIR.filter((x) => x.gender === d.gender),
    ),
    beard: d.gender === '男' && d.age >= 25 && roll('beard-present') < 0.64 ? part('beard', BEARDS) : null,
    headwear: part('headwear', wear),
    collar: part('collar', COLLARS),
    cloth: part(
      'cloth',
      CLOTHS.filter((x) => x.alignment === school),
    ),
    skin: part('skin', ['warm', 'wheat', 'pale'] as const),
    hairTone: d.age >= 65 ? 'silver' : d.age >= 50 ? 'salt' : 'dark',
    lines: d.age >= 40,
    trim: d.realm >= 3,
    aura: d.realm >= 4,
    bandaged: d.injury >= 40,
    ashen: d.injury >= 70,
    deceased: !d.alive,
    broadShoulders: d.gender === '男',
    mirrored: roll('facing') < 0.36,
    browInk: d.attrs.bili >= 65 || d.traits.includes('豪爽') ? 0.96 : 0.78,
    eyeInk: d.traits.includes('阴狠') ? 0.98 : d.attrs.shenfa >= 65 || d.attrs.wuxing >= 65 ? 0.87 : 0.93,
    cheekMark: roll('mark') < 0.22,
    wash: Math.floor(roll('wash') * 3),
  } as const;
}

export type PortraitSpec = ReturnType<typeof portraitSpec>;
