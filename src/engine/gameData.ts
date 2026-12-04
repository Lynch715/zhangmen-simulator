import { ASPIRATIONS } from '../data/aspirations';
import * as core from '../data/core';
import * as items from '../data/items';
import * as names from '../data/names';
import * as portraits from '../data/portraits';
import * as quests from '../data/quests';
import * as skills from '../data/skills';
import * as traits from '../data/traits';
import * as world from '../data/world';
import { validateGameData } from './dataSchema';

export const DATA_TABLES = {
  aspirations: { ASPIRATIONS },
  core: {
    ATTR_NAMES: core.ATTR_NAMES,
    ATTR_KEYS: core.ATTR_KEYS,
    APTITUDES: core.APTITUDES,
    REALMS: core.REALMS,
    RANKS: core.RANKS,
    RANK_LIMITS: core.RANK_LIMITS,
    TASKS: core.TASKS,
    BUILDINGS: core.BUILDINGS,
    BALANCE: core.BALANCE,
    RANK_LOYALTY: core.RANK_LOYALTY,
    SECT_TITLES: core.SECT_TITLES,
    XUN: core.XUN,
    MONTHS: core.MONTHS,
  },
  items: { ITEMS: items.ITEMS },
  names: {
    SURNAMES: names.SURNAMES,
    MALE_CHARS: names.MALE_CHARS,
    FEMALE_CHARS: names.FEMALE_CHARS,
    ENEMIES: names.ENEMIES,
  },
  portraits: {
    FACES: portraits.FACES,
    BROWS: portraits.BROWS,
    EYES: portraits.EYES,
    NOSES: portraits.NOSES,
    MOUTHS: portraits.MOUTHS,
    HAIR: portraits.HAIR,
    HEADWEAR: portraits.HEADWEAR,
    BEARDS: portraits.BEARDS,
    COLLARS: portraits.COLLARS,
    CLOTHS: portraits.CLOTHS,
  },
  quests: { QUESTS: quests.QUESTS, SECT_EVENTS: quests.SECT_EVENTS },
  skills: { SKILLS: skills.SKILLS, GRADE_NAMES: skills.GRADE_NAMES, GRADE_PRICE: skills.GRADE_PRICE },
  traits: { TRAITS: traits.TRAITS },
  world: { REGIONS: world.REGIONS, EVENTS: world.EVENTS, SECTS: world.SECTS },
};

export type GameData = typeof DATA_TABLES;
type Values = Record<string, unknown>;
export interface GameMod {
  version: 1;
  tables: Partial<Record<keyof GameData, Values>>;
}

let base = structuredClone(DATA_TABLES);

function setRecord(target: Values, value: Values) {
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, value);
}

function install(data: GameData) {
  for (const file of Object.keys(DATA_TABLES) as (keyof GameData)[]) {
    const target: Values = DATA_TABLES[file];
    const source: Values = data[file];
    for (const key of Object.keys(target)) {
      const current = target[key],
        next = source[key];
      if (Array.isArray(current) && Array.isArray(next)) current.splice(0, current.length, ...next);
      else setRecord(current as Values, next as Values);
    }
  }
  setRecord(items.ITEM_MAP, Object.fromEntries(items.ITEMS.map((x) => [x.id, x])));
  setRecord(skills.SKILL_MAP, Object.fromEntries(skills.SKILLS.map((x) => [x.id, x])));
  setRecord(traits.TRAIT_MAP, Object.fromEntries(traits.TRAITS.map((x) => [x.name, x])));
  setRecord(world.REGION_MAP, Object.fromEntries(world.REGIONS.map((x) => [x.id, x])));
  setRecord(world.EVENT_MAP, Object.fromEntries(world.EVENTS.map((x) => [x.id, x])));
}

export function installBaseData(input: unknown) {
  validateGameData(input);
  base = structuredClone(input);
  install(structuredClone(base));
}

const own = (o: object, key: PropertyKey) => Object.hasOwn(o, key);
const record = (o: unknown): o is Values => !!o && typeof o === 'object' && !Array.isArray(o);

function mergeTable(original: unknown, patch: unknown, path: string): unknown {
  if (Array.isArray(original)) {
    const key = record(original[0]) && (own(original[0], 'id') ? 'id' : own(original[0], 'name') ? 'name' : undefined);
    if (!key || ['core.APTITUDES', 'core.REALMS', 'core.SECT_TITLES'].includes(path)) return patch;
    if (!Array.isArray(patch)) throw new Error(`${path} 应为数组`);
    const entries = new Map(original.map((row) => [row[key], row]));
    const seen = new Set<string>();
    patch.forEach((row, i) => {
      const label = `${path}[${i}].${key}`;
      if (!record(row) || typeof row[key] !== 'string' || !row[key]) throw new Error(`${label} 缺少条目标识`);
      if (seen.has(row[key])) throw new Error(`${label} 重复：${row[key]}`);
      seen.add(row[key]);
      entries.set(row[key], { ...entries.get(row[key]), ...row });
    });
    return [...entries.values()];
  }
  if (!record(original) || !record(patch)) throw new Error(`${path} 应为对象`);
  const next = { ...original };
  for (const [key, value] of Object.entries(patch)) {
    if (!own(original, key)) throw new Error(`${path}.${key} 不是可改写的条目`);
    const entry = original[key];
    next[key] = record(entry) && record(value) ? { ...entry, ...value } : value;
  }
  return next;
}

function prepareMod(raw: unknown) {
  if (!record(raw) || raw.version !== 1 || !record(raw.tables)) throw new Error('mod 须包含 version: 1 与 tables 对象');
  for (const key of Object.keys(raw)) {
    if (key !== 'version' && key !== 'tables') throw new Error(`mod.${key} 不是受支持的字段`);
  }
  const next = structuredClone(base);
  for (const [file, tables] of Object.entries(raw.tables)) {
    if (!own(next, file)) throw new Error(`未知数据文件 ${file}`);
    if (!record(tables)) throw new Error(`${file} 应为对象`);
    const dataFile: Values = next[file as keyof GameData];
    for (const [key, patch] of Object.entries(tables)) {
      if (!own(dataFile, key)) throw new Error(`未知数据表 ${file}.${key}`);
      dataFile[key] = mergeTable(dataFile[key], patch, `${file}.${key}`);
    }
  }
  validateGameData(next);
  return { mod: structuredClone(raw) as unknown as GameMod, data: next };
}

export const validateMod = (raw: unknown) => prepareMod(raw).mod;

export function saveGameData(mod?: GameMod) {
  return mod ? prepareMod(mod).data : base;
}

export function activateGameData(mod?: GameMod) {
  install(mod ? prepareMod(mod).data : structuredClone(base));
}
