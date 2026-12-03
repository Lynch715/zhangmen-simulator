import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../../data/core';
import { fight, toFighter } from '../combat';
import { maxNeili } from '../disciple';
import { loadGame, newGame, recruit, SAVE_VERSION, toggleEntrant } from '../game';
import { runTournament } from '../tournament';
import { advanceTurn, tryBreakthrough } from '../turn';
import { log } from '../world';

const start = () => newGame('青云门', '掌门', '正', 17);

afterEach(() => vi.unstubAllGlobals());

it('同一种子和操作结算三年后产生完全一致的存档', () => {
  const play = () => {
    const g = start();
    recruit(g, 0);
    toggleEntrant(g, g.disciples[0].id);
    for (let turn = 0; turn < 108; turn++) advanceTurn(g);
    expect(g.turn).toBe(108);
    return JSON.stringify(g);
  };
  expect(play()).toBe(play());
});

describe('战斗', () => {
  it.each([
    [0, 0.4, 0.6],
    [1, 0.85, 1.001],
  ])('境界差 %i 时，500 场胜率符合区间', (gap, low, high) => {
    const g = start();
    const a = g.disciples[0];
    const b = { ...a, name: '对手', realm: a.realm - gap };
    b.neili = maxNeili(g, b);
    let wins = 0;
    for (let i = 0; i < 500; i++) {
      wins += Number(fight(g, toFighter(g, a), toFighter(g, b)).winner === 0);
    }
    expect(wins / 500).toBeGreaterThan(low);
    expect(wins / 500).toBeLessThan(high);
  });

  it('大会重名选手只标记实际获胜的唯一 ID', () => {
    const g = start();
    for (const d of [...g.disciples, ...g.rivals.flatMap((r) => r.members)]) d.name = '重名';
    runTournament(g);
    const t = g.tournaments[0];
    const final = t.rounds.at(-1)![0];
    expect(final.a).toBe(final.b);
    expect([final.aId, final.bId]).toContain(final.winnerId);
    expect(final.aId).not.toBe(final.bId);
    expect(t.championId).toBe(final.winnerId);
  });
});

describe('突破', () => {
  it.each([
    [1, true],
    [2, false],
  ])('检验固定随机状态 %i 的结算', (seed, success) => {
    const g = start();
    const d = g.disciples[0];
    d.attrs.wuxing = d.attrs.xinxing = 50;
    g.rngState = seed;
    const realm = d.realm,
      life = d.lifespan,
      fame = d.fame,
      sectFame = g.fame;
    const need = REALMS[realm].need!;
    d.cultivation = need + 15;
    d.btBoost = 0.08;
    tryBreakthrough(g, d);
    expect(d.btBoost).toBe(0);
    expect(g.log.at(-1)?.kind).toBe('突破');
    if (success) {
      expect(d.realm).toBe(realm + 1);
      expect(d.cultivation).toBe(15);
      expect(d.lifespan).toBe(life + REALMS[d.realm].life);
      expect(d.neili).toBe(maxNeili(g, d));
      expect(d.fame - fame).toBe(d.realm ** 2 * 10);
      expect(g.fame - sectFame).toBe(d.realm ** 2 * 8);
      expect(g.stats.breakthroughs).toBe(1);
    } else {
      expect(d.realm).toBe(realm);
      expect(d.lifespan).toBe(life);
      expect(d.bottleneck).toBe(1);
      expect(d.injury).toBeGreaterThanOrEqual(15);
      expect(d.injury).toBeLessThanOrEqual(35);
      expect(d.cultivation).toBe(Math.round(need * 0.9 + 15));
      expect(g.stats.breakthroughs).toBe(0);
    }
  });
});

it('从存档 JSON 迁移旧战报与日志，重名且无法还原的胜者留空', () => {
  const g = start();
  g.version = 1;
  const match = { a: '甲', b: '乙', aSect: '甲门', bSect: '乙门', winner: '乙', log: [] };
  const tournaments = [
    { year: 1, rounds: [[match, { ...match, a: '乙' }]], champion: '乙', championSect: '乙门', playerBest: '未参赛' },
  ];
  const entries = Array.from({ length: 302 }, () => ({ kind: '系统', text: '存档纪事', turn: 0, detail: ['明细'] }));
  const data = { ...g, log: entries, tournaments };
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ auto: { data } }) });
  const loaded = loadGame('auto')!;
  expect(loaded.version).toBe(SAVE_VERSION);
  const [decided, ambiguous] = loaded.tournaments[0].rounds[0];
  expect(decided.winnerId).toBe(decided.bId);
  expect(ambiguous.winnerId).toBeUndefined();
  expect(loaded.log[1].detail).toBeUndefined();
  expect(loaded.log[1].text).toBe('存档纪事');
  log(loaded, '系统', '新纪事');
  expect(loaded.log[2].detail).toBeUndefined();
  expect(loaded.log[3].detail).toEqual(['明细']);
  advanceTurn(loaded);
  expect(loaded.turn).toBe(1);
});
