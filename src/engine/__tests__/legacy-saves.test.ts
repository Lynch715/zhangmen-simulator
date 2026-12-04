import { expect, it } from 'vitest';
import { migrateSave } from '../game';
import { advanceTurn } from '../turn';
import v1 from './fixtures/v1.json?raw';
import v2 from './fixtures/v2.json?raw';
import v3 from './fixtures/v3.json?raw';
import v4 from './fixtures/v4.json?raw';
import v5 from './fixtures/v5.json?raw';
import v6 from './fixtures/v6.json?raw';
import v7 from './fixtures/v7.json?raw';
import v8 from './fixtures/v8.json?raw';
import v9 from './fixtures/v9.json?raw';
import v10 from './fixtures/v10.json?raw';
import v11 from './fixtures/v11.json?raw';

// v1–v4 来自旧版第 27 旬；v5–v10 来自各版历史提交的第 8 旬；v11 来自当前引擎。
it.each([
  [1, v1],
  [2, v2],
  [3, v3],
  [4, v4],
  [5, v5],
  [6, v6],
  [7, v7],
  [8, v8],
  [9, v9],
  [10, v10],
  [11, v11],
] as const)('v%i 样例迁移后完整推进 36 旬', (version, json) => {
  const saved = JSON.parse(json);
  expect(saved.version).toBe(version);
  const before = structuredClone(saved);
  const g = migrateSave(saved)!;
  expect(g.version).toBe(11);
  expect(g.pauseOnSeasonDecision).toBe(true);
  expect(g.rngState).toBe(before.rngState);
  expect(g.res).toEqual(before.res);
  const withoutAspiration = ({ aspiration: _aspiration, ...member }: (typeof g.disciples)[number]) => member;
  expect(g.disciples.map(withoutAspiration)).toEqual(before.disciples.map(withoutAspiration));
  expect(g.disciples.every((d) => d.aspiration?.status === 'active')).toBe(true);
  if (version < 11) expect(g.disciples.every((d) => d.aspiration?.start === g.turn)).toBe(true);
  else expect(g.disciples).toEqual(before.disciples);
  if (before.tournaments.length) {
    expect(g.tournaments[0].champion).toBe(before.tournaments[0].champion);
    const final = g.tournaments[0].rounds.at(-1)![0];
    expect([final.aId, final.bId]).toContain(final.winnerId);
  }
  expect(g.history).toEqual(before.history ?? []);
  expect(g.tutorialDismissed).toBe(before.tutorialDismissed ?? 0);
  for (let i = 0; i < 36; i++) advanceTurn(g);
  expect(g.turn).toBe(before.turn + 36);
  expect(g.gameOver).toBeUndefined();
  expect(g.history.at(-1)?.year).toBe(1);
  expect(g.tournaments.at(-1)?.year).toBe(before.turn >= 27 ? 2 : 1);
});
