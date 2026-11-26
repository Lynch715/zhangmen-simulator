import { afterEach, expect, it, vi } from 'vitest';
import { loadGame, migrateSave, newGame, recruit, saveGame, toggleEntrant } from '../game';
import { startRetreat } from '../leadership';
import { runTournament } from '../tournament';
import { advanceSeason, advanceTurn } from '../turn';
import { canDeclareWar, declareWar, warTeam } from '../war';
import type { GameState, PendingDecision } from '../types';

const start = (seed = 17) => newGame('青云门', '掌门', '正', seed);
afterEach(() => vi.unstubAllGlobals());

it.each(['山门', '奇遇'] as const)('已有待决%s时暂停过季，时间和随机状态原地保留', (kind) => {
  const g = start();
  const decision: PendingDecision =
    kind === '山门'
      ? { id: 700, kind, eventId: 'famine', step: 0, expires: 3 }
      : {
          id: 700,
          kind,
          eventId: 'hidden-ledger',
          step: 0,
          region: 'jiangnan',
          discipleId: g.disciples[0].id,
          expires: 3,
        };
  g.decisions.push(decision);
  const before = structuredClone(g);
  expect(advanceSeason(g)).toBe(true);
  expect(g).toEqual(before);
});

it.each([
  {
    label: '年终门务',
    eventId: 'court',
    setup: (g: GameState) => {
      g.turn = 34;
    },
  },
  {
    label: '历练奇遇',
    eventId: 'hidden-ledger',
    setup: (g: GameState) => {
      g.rngState = 68;
      g.disciples[0].task = { kind: '历练', regionId: 'jiangnan' };
    },
  },
])('中途出现 $label 后立即暂停，与手动推进两旬的结果一致', ({ eventId, setup }) => {
  const g = start(eventId === 'court' ? 1 : 17);
  setup(g);
  const manual = structuredClone(g);
  advanceTurn(manual);
  expect(manual.decisions).toHaveLength(0);
  advanceTurn(manual);
  expect(advanceSeason(g)).toBe(true);
  expect(g.decisions[0].eventId).toBe(eventId);
  expect(g).toEqual(manual);
});

it('关闭暂停时完成十二旬，待决事项照常到期', () => {
  const g = start();
  g.pauseOnSeasonDecision = false;
  g.decisions.push({ id: 700, kind: '山门', eventId: 'famine', step: 0, expires: 3 });
  const manual = structuredClone(g);
  for (let i = 0; i < 12; i++) advanceTurn(manual);
  expect(advanceSeason(g)).toBe(false);
  expect(g.turn).toBe(12);
  expect(g.decisions.some((p) => p.id === 700)).toBe(false);
  expect(g.log.some((entry) => entry.text === '「山下灾荒」已过时机。')).toBe(true);
  expect(g).toEqual(manual);
});

it('过季忽略存档里的过期事项并正常推进', () => {
  const g = start();
  g.decisions.push({ id: 700, kind: '山门', eventId: 'famine', step: 0, expires: 0 });
  advanceSeason(g);
  expect(g.turn).toBeGreaterThan(0);
  expect(g.decisions.some((p) => p.id === 700)).toBe(false);
});

it('v5 迁移默认暂停，显式关停后存档和读取保留设置', () => {
  const { pauseOnSeasonDecision, ...old } = start();
  expect(pauseOnSeasonDecision).toBe(true);
  old.version = 5;
  const g = migrateSave(old)!;
  expect(g.version).toBe(6);
  expect(g.pauseOnSeasonDecision).toBe(true);
  let saved: string | null = null;
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_: string, value: string) => {
      saved = value;
    },
  });
  g.pauseOnSeasonDecision = false;
  saveGame(g);
  expect(loadGame('auto')?.pauseOnSeasonDecision).toBe(false);
});

it('闭关中的弟子不能新报名武林大会', () => {
  const g = start();
  const [leader] = g.disciples;
  expect(startRetreat(g)).not.toMatch(/^×/);
  expect(toggleEntrant(g, leader.id)).toBe('×闭关中的弟子不能报名');
  expect(g.tournamentEntrants).toEqual([]);
});

it('此前已报名的弟子闭关时也不会进入实际赛程', () => {
  const g = start();
  const [leader] = g.disciples;
  expect(toggleEntrant(g, leader.id)).toBe('已更新');
  startRetreat(g);
  runTournament(g);
  const [t] = g.tournaments;
  expect(t.playerBest).toBe('未参赛');
  expect(t.rounds.flat().find((match) => match.aId === leader.id || match.bId === leader.id)).toBeUndefined();
});

it('闭关删去一名候选出战者，剩余五人时团战名单也排除该弟子', () => {
  const g = start();
  const [leader] = g.disciples;
  leader.realm = 4;
  recruit(g, 0);
  const rival = g.rivals.find((r) => r.id === 'xingxiu')!;
  rival.skills = [...rival.skills];
  rival.relation = -60;
  startRetreat(g);
  expect(canDeclareWar(g, rival)).toBe('双方须各有五人可迎战');

  recruit(g, 0);
  expect(warTeam(g.disciples)).toContain(leader);
  expect(canDeclareWar(g, rival)).toBe('');
  expect(declareWar(g, rival.id)).not.toMatch(/^×/);
  const roster = g.wars[0].detail.find((line) => line.startsWith('青云门出战：'));
  expect(roster?.split('：')[1].split('、')).toHaveLength(5);
  expect(roster).not.toContain(leader.name);
});
