import { expect, it } from 'vitest';
import { chooseDecision, expireDecisions } from '../decisions';
import { die } from '../expedition';
import { newGame } from '../game';
import { startRetreat } from '../leadership';
import { assignMaster } from '../relations';
import { advanceTurn } from '../turn';
import { declareWar, demandManual } from '../war';
import { grainPrice } from '../world';

const start = () => newGame('青云门', '掌门', '正', 17);

it('一位师父限三名徒弟，师父去世同时解除关系并打击徒弟', () => {
  const g = start();
  const [, master, a, b] = g.disciples;
  const c = g.candidates[0].disciple,
    d = g.candidates[1].disciple;
  g.disciples.push(c, d);
  master.rank = '亲传';
  for (const student of [a, b, c]) expect(assignMaster(g, student.id, master.id)).not.toMatch(/^×/);
  expect(assignMaster(g, d.id, master.id)).toMatch(/^×/);
  const mood = a.mood;
  die(g, master, '战死');
  expect(a.masterId).toBeUndefined();
  expect(a.mood).toBe(mood - 22);
  expect(g.relations).toEqual([]);
});

it('团战携伤接擂，胜方仅可要求一次割让', () => {
  const g = start();
  g.disciples.push(g.candidates[0].disciple);
  const rival = g.rivals.find((r) => r.id === 'xingxiu')!;
  rival.relation = -60;
  for (const d of g.disciples) {
    d.realm = 6;
    d.skills = [{ id: 'dugu', level: 9, progress: 0 }];
  }
  expect(declareWar(g, rival.id)).not.toMatch(/^×/);
  const war = g.wars[0];
  expect(war.won).toBe(true);
  expect(war.detail.filter((t) => t.includes(' 对阵 ') && t.includes('气血'))).toHaveLength(5);
  expect(war.detail).toEqual(g.log.at(-1)?.detail);
  const [id] = war.concessions;
  expect(demandManual(g, war.id, id)).not.toMatch(/^×/);
  expect(demandManual(g, war.id, id)).toMatch(/^×/);
  expect(declareWar(g, rival.id)).toMatch(/^×/);
});

it('奇遇推进、结束和过期，以及闭关阻止门务选择', () => {
  const g = start();
  const leader = g.disciples[0];
  leader.attrs.xinxing = 60;
  g.decisions.push({
    id: 801,
    kind: '奇遇',
    eventId: 'hidden-ledger',
    step: 0,
    expires: 6,
    region: 'jiangnan',
    discipleId: leader.id,
  });
  expect(chooseDecision(g, 801, 0)).not.toMatch(/^×/);
  expect(g.decisions[0].step).toBe(1);
  chooseDecision(g, 801, 1);
  expect(g.completedQuests).toContain('hidden-ledger');

  g.decisions.push({ id: 802, kind: '山门', eventId: 'famine', step: 0, expires: 8 });
  expect(startRetreat(g)).not.toMatch(/^×/);
  expect(chooseDecision(g, 802, 0)).toMatch(/^×/);
  for (let t = 0; t < 6; t++) advanceTurn(g);
  expect(g.retreat).toBeUndefined();
  expect(chooseDecision(g, 802, 0)).not.toMatch(/^×/);
  expect(grainPrice(g)).toBe(4);
  g.decisions.push({ id: 803, kind: '山门', eventId: 'court', step: 0, expires: g.turn });
  expireDecisions(g);
  expect(g.decisions.some((p) => p.id === 803)).toBe(false);
});
