import { APTITUDES, ATTR_KEYS, MONTHS, REALMS, RANKS, XUN } from '../data/core';
import { FEMALE_CHARS, MALE_CHARS, SURNAMES } from '../data/names';
import { skillDef } from './skillCatalog';
import { TRAITS, TRAIT_MAP, type TraitDef } from '../data/traits';
import { ITEM_MAP } from '../data/items';
import { chance, clamp, gauss, pick, rand, randInt } from './rng';
import type { Attrs, Disciple, GameState, Rank, SkillDef } from './types';

export function genName(g: GameState, gender: '男' | '女') {
  const chars = gender === '男' ? MALE_CHARS : FEMALE_CHARS;
  const s = pick(g, SURNAMES);
  const len = chance(g, 0.7) ? 2 : 1;
  let n = '';
  for (let i = 0; i < len; i++) n += pick(g, chars);
  return s + n;
}

export interface GenOpts {
  quality?: number; // 属性均值
  realm?: number;
  rank?: Rank;
  sectId?: string;
  age?: [number, number];
  skills?: string[];
}

export function genDisciple(g: GameState, o: GenOpts = {}): Disciple {
  const gender = chance(g, 0.62) ? '男' : '女';
  const mean = o.quality ?? 40;
  const attrs = {} as Attrs;
  for (const k of ATTR_KEYS) attrs[k] = Math.round(clamp(gauss(g, mean, 13), 5, 100));
  // 少量“偏科天才”
  if (chance(g, 0.08)) attrs[pick(g, ATTR_KEYS)] = randInt(g, 80, 100);

  const traits: string[] = [];
  const nT = chance(g, 0.45) ? 2 : 1;
  while (traits.length < nT) {
    const t = pick(g, TRAITS);
    if (traits.includes(t.name) || traits.some((x) => TRAIT_MAP[x].exclusive?.includes(t.name))) continue;
    traits.push(t.name);
  }
  const realm = o.realm ?? 0;
  const age = randInt(g, ...(o.age ?? [12, 20]));
  const d: Disciple = {
    id: `d${g.nextId++}`,
    name: genName(g, gender),
    gender,
    age,
    lifespan:
      Math.round(55 + attrs.gengu / 4 + gauss(g, 0, 5)) + REALMS.slice(0, realm + 1).reduce((s, r) => s + r.life, 0),
    attrs,
    traits,
    rank: o.rank ?? '外门',
    realm,
    cultivation: realm > 0 ? Math.floor(rand(g) * (REALMS[realm].need ?? 0) * 0.6) : 0,
    neili: 0,
    stamina: 100,
    injury: 0,
    mood: randInt(g, 55, 80),
    loyalty: randInt(g, 55, 75),
    fame: realm * realm * 20,
    wins: 0,
    losses: 0,
    skills: [],
    task: { kind: '修炼' },
    joinedTurn: g.turn,
    bottleneck: 0,
    btBoost: 0,
    history: [],
    alive: true,
    sectId: o.sectId,
  };
  for (const sid of o.skills ?? []) {
    const s = skillDef(g, sid);
    if (!s) continue;
    const cap = Math.min(s.maxLevel, Math.max(1, Math.round(realm * 1.6 + 1 + rand(g) * 2 - s.grade * 0.5)));
    d.skills.push({ id: sid, level: cap, progress: 0 });
  }
  autoMainNeigong(g, d);
  d.neili = maxNeili(g, d);
  return d;
}

export function autoMainNeigong(g: GameState, d: Disciple) {
  const ng = d.skills.filter((s) => s.level > 0 && skillDef(g, s.id).type === '内功');
  if (!ng.length) {
    d.mainNeigong = undefined;
    return;
  }
  if (d.mainNeigong && ng.some((s) => s.id === d.mainNeigong)) return;
  ng.sort((a, b) => skillDef(g, b.id).power * b.level - skillDef(g, a.id).power * a.level);
  d.mainNeigong = ng[0].id;
}

// ===== 派生数值 =====
export const aptitudeScore = (a: Attrs) => ATTR_KEYS.reduce((s, k) => s + a[k], 0);
export function aptitude(a: Attrs) {
  const s = aptitudeScore(a);
  return [...APTITUDES].reverse().find((x) => s >= x.min)!;
}
export function traitMod(d: Disciple, key: keyof TraitDef['mod']) {
  return d.traits.reduce((s, t) => s + (TRAIT_MAP[t]?.mod[key] ?? 0), 0);
}
export function maxHp(d: Disciple) {
  return Math.round((REALMS[d.realm].hp + d.attrs.gengu * (1 + d.realm * 0.5)) * REALMS[d.realm].mult);
}
export function mainNeigong(d: Disciple) {
  return d.mainNeigong ? d.skills.find((s) => s.id === d.mainNeigong) : undefined;
}
export function maxNeili(g: GameState, d: Disciple) {
  const ng = mainNeigong(d);
  const bonus = ng ? skillDef(g, ng.id).power * ng.level : 0;
  return Math.round(REALMS[d.realm].neili + bonus + d.attrs.gengu * 0.5);
}

export function cultivateRate(g: GameState, d: Disciple) {
  const ng = mainNeigong(d);
  const ngBonus = ng ? (skillDef(g, ng.id).cultivateBonus ?? 0) * ng.level : 0;
  const parts = {
    base: 10 + d.realm * 4,
    attr: 0.6 + d.attrs.gengu / 100 + d.attrs.wuxing / 200,
    trait: 1 + traitMod(d, 'cultivate'),
    building: 1 + g.buildings['练武场'] * 0.1,
    neigong: 1 + ngBonus,
    state: (0.7 + d.mood / 333) * (1 - d.injury / 150) * (d.stamina < 20 ? 0.5 : 1),
  };
  const v = parts.base * parts.attr * parts.trait * parts.building * parts.neigong * parts.state;
  return { value: Math.max(1, Math.round(v)), parts };
}

export function learnRateDetails(g: GameState, d: Disciple, s: SkillDef, teacherBonus = 0) {
  const cur = d.skills.find((x) => x.id === s.id);
  const lv = cur?.level ?? 0;
  const parts = {
    base: 10,
    attr: d.attrs.wuxing / 50,
    trait: 1 + traitMod(d, 'learn'),
    building: 1 + g.buildings['藏经阁'] * 0.08,
    teacher: 1 + teacherBonus,
    mood: 0.7 + d.mood / 333,
    injury: 1 - d.injury / 150,
    difficulty: s.difficulty,
    level: 1 + lv * 0.15,
  };
  const v =
    (parts.base * parts.attr * parts.trait * parts.building * parts.teacher * parts.mood * parts.injury) /
    parts.difficulty /
    parts.level;
  return { value: Math.max(0.5, Math.round(v * 10) / 10), parts };
}

export function learnRate(g: GameState, d: Disciple, s: SkillDef, teacherBonus = 0) {
  return learnRateDetails(g, d, s, teacherBonus).value;
}

export function breakthroughDetails(g: GameState, d: Disciple) {
  const realm = REALMS[d.realm];
  if (d.realm >= REALMS.length - 1 || realm.need === null) return null;
  const ng = mainNeigong(d);
  const parts = {
    base: realm.base,
    attr: (d.attrs.wuxing + d.attrs.xinxing - 100) * 0.002,
    neigong: ng ? skillDef(g, ng.id).grade * 0.03 : 0,
    building: g.buildings['练武场'] * 0.01,
    trait: traitMod(d, 'breakthrough'),
    boost: d.btBoost,
    bottleneck: d.bottleneck * 0.03,
  };
  const limits = { min: 0.02, max: 0.98 };
  const sum = parts.base + parts.attr + parts.neigong + parts.building + parts.trait + parts.boost + parts.bottleneck;
  return { value: clamp(sum, limits.min, limits.max), parts, limits };
}

export function breakthroughChance(g: GameState, d: Disciple) {
  return breakthroughDetails(g, d)?.value ?? null;
}

export function canLearn(d: Disciple, s: SkillDef): string | null {
  const cur = d.skills.find((x) => x.id === s.id);
  if (cur && cur.level >= s.maxLevel) return '已臻化境';
  return studyRequirements(d, s);
}

export function studyRequirements(d: Disciple, s: SkillDef): string | null {
  if (s.grade > RANKS[d.rank].gradeCap) return `身份不足（${d.rank}限${RANKS[d.rank].gradeCap}品）`;
  if (s.req?.realm && d.realm < s.req.realm) return `需${REALMS[s.req.realm].name}`;
  for (const [k, v] of Object.entries(s.req?.attrs ?? {})) {
    if (d.attrs[k as keyof Attrs] < (v as number)) return `属性不足`;
  }
  return null;
}

/** 战力评估（用于排行与 AI） */
export function powerScore(g: GameState, d: Disciple) {
  const mult = REALMS[d.realm].mult;
  let best = 5;
  for (const s of d.skills) {
    const def = skillDef(g, s.id);
    if (s.level <= 0 || def.type === '内功' || def.type === '轻功') continue;
    const p = def.power * (1 + s.level * 0.12) * attrFactor(d, def);
    best = Math.max(best, p);
  }
  const w = d.weapon ? (ITEM_MAP[d.weapon]?.weapon?.atk ?? 0) : 0;
  return Math.round(((best + w) * mult * Math.sqrt(maxHp(d))) / 3 + maxNeili(g, d) / 10);
}
export function attrFactor(d: Disciple, s: SkillDef) {
  let sum = 0,
    w = 0;
  for (const [k, v] of Object.entries(s.scale)) {
    sum += d.attrs[k as keyof Attrs] * (v as number);
    w += v as number;
  }
  return 0.5 + (w ? sum / w : 50) / 100;
}

export function addHistory(g: GameState, d: Disciple, text: string) {
  d.history.unshift(`${turnLabel(g.turn)} ${text}`);
  if (d.history.length > 60) d.history.length = 60;
}

export function turnLabel(turn: number) {
  const y = Math.floor(turn / 36) + 1;
  const m = Math.floor((turn % 36) / 3);
  const x = turn % 3;
  return `天元${y === 1 ? '元' : y}年${MONTHS[m]}${XUN[x]}`;
}
export const yearLabel = (turn: number) => turnLabel(turn).replace(/年.*/, '年');
