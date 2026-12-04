import { expect, it } from 'vitest';
import { RANKS } from '../../data/core';
import { BEARDS, BROWS, CLOTHS, COLLARS, EYES, FACES, HAIR, HEADWEAR, MOUTHS, NOSES } from '../../data/portraits';
import { newGame } from '../game';
import { activateGameData, validateMod } from '../gameData';
import { portraitRoll, portraitSpec } from '../portrait';
import type { Alignment, Disciple, Rank } from '../types';

const start = () => newGame('青云门', '掌门', '正', 37);
const disciple = () => start().disciples[0];
const ranks = Object.keys(RANKS) as Rank[];

it('同一弟子重绘和克隆后立绘一致，生成过程保留原存档及随机状态', () => {
  const g = start();
  const before = structuredClone(g);
  const views = g.disciples.map((d) => portraitSpec(d));
  expect(views).toEqual(before.disciples.map((d) => portraitSpec(d)));
  expect(g.rngState).toBe(before.rngState);
  expect(g).toEqual(before);
});

it('一千个独立种子覆盖每一种部件和三派衣色', () => {
  const d = disciple();
  const samples = Array.from({ length: 1000 }, (_, i) => {
    const id = `样例-${i}-${portraitRoll('sample-' + i)}`;
    const gender: Disciple['gender'] = i % 2 ? '女' : '男';
    const alignment: Alignment = (['正', '中', '邪'] as const)[i % 3];
    return portraitSpec({ ...d, id, gender, age: 42, rank: ranks[Math.floor(i / 6) % ranks.length] }, alignment);
  });
  const parties = [
    ['face', FACES],
    ['brows', BROWS],
    ['eyes', EYES],
    ['nose', NOSES],
    ['mouth', MOUTHS],
    ['hair', HAIR],
    ['headwear', HEADWEAR],
    ['beard', BEARDS],
    ['collar', COLLARS],
    ['cloth', CLOTHS],
  ] as const;
  for (const [key, catalog] of parties) {
    expect(new Set(samples.flatMap((p) => (p[key] ? [p[key].id] : []))), key).toEqual(
      new Set(catalog.map((p) => p.id)),
    );
  }
});

it('年龄与属性变化更新细节，保留同一人的脸、眉眼和发式', () => {
  const base = disciple();
  const d = { ...base, gender: '男' as const, age: 39, attrs: { ...base.attrs, bili: 50 } };
  const young = portraitSpec(d);
  expect(young).toMatchObject({ lines: false, hairTone: 'dark' });
  expect(portraitSpec({ ...d, age: 40 }).lines).toBe(true);
  expect(portraitSpec({ ...d, age: 49 }).hairTone).toBe('dark');
  expect(portraitSpec({ ...d, age: 50 }).hairTone).toBe('salt');
  expect(portraitSpec({ ...d, age: 59 }).senior).toBe(false);
  expect(portraitSpec({ ...d, age: 60 }).senior).toBe(true);
  expect(portraitSpec({ ...d, age: 64 }).hairTone).toBe('salt');
  const old = portraitSpec({ ...d, age: 65, attrs: { ...d.attrs, bili: 90 }, traits: ['豪爽', '阴狠'] });
  expect(old).toMatchObject({
    hairTone: 'silver',
    lines: true,
    face: young.face,
    brows: young.brows,
    eyes: young.eyes,
    nose: young.nose,
    mouth: young.mouth,
    hair: young.hair,
  });
  expect(old.browInk).toBeGreaterThan(young.browInk);
});

it('同一位女子从十八岁到七十岁保留五官，四十五岁改挽髻', () => {
  const d = { ...disciple(), id: 'gongbi-life-3', gender: '女' as const, age: 18 };
  const young = portraitSpec(d);
  expect(young.hair.fall).toBeDefined();
  expect(portraitSpec({ ...d, age: 44 }).hair).toEqual(young.hair);
  for (const age of [45, 70]) {
    const p = portraitSpec({ ...d, age });
    expect(p).toMatchObject({
      matureUpdo: true,
      hair: { updo: true },
      face: young.face,
      brows: young.brows,
      eyes: young.eyes,
      nose: young.nose,
      mouth: young.mouth,
    });
    expect(p.hair.fall).toBeUndefined();
  }
});

it('男性满二十五岁才进入胡须抽选', () => {
  const ids = Array.from({ length: 30 }, (_, i) => 'beard-' + i);
  const d = disciple();
  const mature = ids.find((id) => portraitSpec({ ...d, id, gender: '男', age: 25 }).beard !== null)!;
  expect(mature).toBeDefined();
  expect(portraitSpec({ ...d, id: mature, gender: '男', age: 24 }).beard).toBeNull();
  expect(portraitSpec({ ...d, id: mature, gender: '女', age: 70 }).beard).toBeNull();
});

it('冠饰受身份约束，门风决定衣色', () => {
  const d = disciple();
  for (const rank of ranks) {
    for (let i = 0; i < 30; i++) {
      const p = portraitSpec({ ...d, rank, id: 'headwear-' + i }, '邪');
      expect(p.headwear.rank).toBe(rank);
      expect(p.cloth.alignment).toBe('邪');
      if (rank === '外门') expect(p.headwear.material).toBe('cloth');
    }
  }
  expect(portraitSpec({ ...d, sectId: 'shaolin' }).cloth.alignment).toBe('正');
});

it('男性满四十岁或升任长老、掌门使用小冠', () => {
  const d = { ...disciple(), gender: '男' as const, age: 39, rank: '亲传' as const };
  expect(portraitSpec(d).crowned).toBe(false);
  expect(portraitSpec({ ...d, age: 40 }).crowned).toBe(true);
  expect(portraitSpec({ ...d, rank: '长老' }).crowned).toBe(true);
  expect(portraitSpec({ ...d, rank: '掌门' }).crowned).toBe(true);
  expect(portraitSpec({ ...d, gender: '女', age: 70, rank: '掌门' }).crowned).toBe(false);
});

it('境界、伤势和死亡在指定阈值改变立绘状态', () => {
  const d = { ...disciple(), realm: 2, injury: 39 };
  const healthy = portraitSpec(d);
  expect(healthy).toMatchObject({ trim: false, aura: false, bandaged: false, ashen: false, deceased: false });
  expect(portraitSpec({ ...d, realm: 3, injury: 40 })).toMatchObject({
    trim: true,
    aura: false,
    bandaged: true,
    ashen: false,
  });
  expect(portraitSpec({ ...d, realm: 4, injury: 70, alive: false })).toMatchObject({
    face: healthy.face,
    trim: true,
    aura: true,
    bandaged: true,
    ashen: true,
    deceased: true,
  });
});

it('MOD 可覆盖已有绘件并追加新绘件，路径或材料出错时报告具体字段', () => {
  const d = disciple();
  const original = portraitSpec(d).face;
  const path = 'M50 60 Q112 35 140 75 L133 120 Q117 150 103 151 Q65 130 50 60Z';
  try {
    activateGameData(
      validateMod({
        version: 1,
        tables: {
          portraits: { FACES: [{ id: original.id, d: path }], NOSES: [{ id: 'mod-nose', d: 'M105 97L110 118' }] },
        },
      }),
    );
    expect(portraitSpec(d).face.d).toBe(path);
    const ids = Array.from({ length: 100 }, (_, i) => 'mod-' + i);
    expect(ids.some((id) => portraitSpec({ ...d, id }).nose.id === 'mod-nose')).toBe(true);
    expect(() =>
      validateMod({ version: 1, tables: { portraits: { FACES: [{ id: original.id, d: 'broken' }] } } }),
    ).toThrow(/portraits\.FACES\[\d+\]\.d：.*SVG/);
    expect(() =>
      validateMod({ version: 1, tables: { portraits: { CLOTHS: [{ id: 'azurite', mineral: '未知色' }] } } }),
    ).toThrow(/portraits\.CLOTHS\[\d+\]\.mineral/);
  } finally {
    activateGameData();
  }
  expect(portraitSpec(d).face).toEqual(original);
});
