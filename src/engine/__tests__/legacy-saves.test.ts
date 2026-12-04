import { expect, it } from 'vitest';
import { migrateSave } from '../game';
import { advanceTurn } from '../turn';
import v1 from './fixtures/v1.json?raw';
import v2 from './fixtures/v2.json?raw';
import v3 from './fixtures/v3.json?raw';
import v4 from './fixtures/v4.json?raw';

// 按历史提交 18c6d2e、ff71b3a、9f9237d、cce3e95 的引擎，以种子 41 推进 27 旬导出。
it.each([
  [1, v1],
  [2, v2],
  [3, v3],
  [4, v4],
] as const)('v%i 样例迁移后完整推进 36 旬', (version, json) => {
  const saved = JSON.parse(json);
  expect(saved.version).toBe(version);
  const before = structuredClone(saved);
  const g = migrateSave(saved)!;
  expect(g.version).toBe(10);
  expect(g.pauseOnSeasonDecision).toBe(true);
  expect(g.rngState).toBe(before.rngState);
  expect(g.res).toEqual(before.res);
  expect(g.disciples).toEqual(before.disciples);
  expect(g.tournaments[0].champion).toBe(before.tournaments[0].champion);
  const final = g.tournaments[0].rounds.at(-1)![0];
  expect([final.aId, final.bId]).toContain(final.winnerId);
  expect(g.history).toEqual([]);
  expect(g.tutorialDismissed).toBe(0);
  for (let i = 0; i < 36; i++) advanceTurn(g);
  expect(g.turn).toBe(before.turn + 36);
  expect(g.gameOver).toBeUndefined();
  expect(g.history.at(-1)?.year).toBe(1);
  expect(g.tournaments.at(-1)?.year).toBe(2);
});
