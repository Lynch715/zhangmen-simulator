import { expect, it } from 'vitest';
import { newGame, toggleEntrant } from '../game';
import { runTournament } from '../tournament';

it('本派派两人时，十二个有合格代表的 AI 门派均保留一席', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  const firstPair = g.disciples.slice(0, 2).map((d) => d.id);
  for (const id of firstPair) toggleEntrant(g, id);
  runTournament(g);
  const entries = g.tournaments[0].rounds[0].flatMap((m) => [
    { id: m.aId, sect: m.aSect },
    { id: m.bId, sect: m.bSect },
  ]);
  expect(entries).toHaveLength(16);
  expect(new Set(entries.map((entry) => entry.id)).size).toBe(16);
  expect(entries.filter((entry) => entry.sect === g.sectName).map((entry) => entry.id)).toEqual(
    expect.arrayContaining(firstPair),
  );
  expect(entries.map((entry) => entry.sect)).toEqual(expect.arrayContaining(g.rivals.map((r) => r.name)));
  const ranked = [...g.rivals].sort((a, b) => b.power - a.power);
  expect(ranked.slice(0, 2).map((r) => entries.filter((e) => e.sect === r.name).length)).toEqual([2, 2]);
});

it('所有 AI 门派没有合格代表时，由江湖散人补成十六人签表', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  for (const r of g.rivals) for (const d of r.members) d.age = 46;
  toggleEntrant(g, g.disciples[0].id);
  runTournament(g);
  const factions = g.tournaments[0].rounds[0].flatMap((m) => [m.aSect, m.bSect]);
  expect(factions).toHaveLength(16);
  expect(factions.filter((sect) => sect === '江湖散人')).toHaveLength(15);
  expect(factions.filter((sect) => sect === '青云门')).toHaveLength(1);
});
