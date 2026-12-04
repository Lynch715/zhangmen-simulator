import { expect, it } from 'vitest';
import { REALMS } from '../../data/core';
import { migrateSave, newGame, SAVE_VERSION } from '../game';
import { forecastTraining, trainingContext } from '../training';
import { TRAINING_HISTORY_LIMIT } from '../trainingHistory';
import { advanceTurn, applyItem } from '../turn';

function start() {
  const g = newGame('青云门', '掌门', '正', 17);
  for (const d of g.disciples) d.cultivation = 0;
  return g;
}

it.each([
  [1, true],
  [2, false],
])('实绩将修为增长与冲关消耗分列（随机状态 %i）', (seed, success) => {
  const g = start();
  const d = g.disciples[0];
  d.attrs.wuxing = d.attrs.xinxing = 50;
  d.btBoost = 0.08;
  g.rngState = seed;
  const realm = d.realm;
  const need = REALMS[realm].need!;
  d.cultivation = need;
  const growth = forecastTraining(g, d, trainingContext(g.disciples)).growth!;

  advanceTurn(g);
  const record = g.trainingHistory[0].disciples[d.id];
  expect(record.cultivation).toBe(growth);
  expect(record.breakthrough).toBe(success ? -need : -need / 10);
  expect(d.realm).toBe(realm + Number(success));
  expect(need + record.cultivation + record.breakthrough).toBe(d.cultivation);
});

it('武学升层后按实际积累记点，改派不会改变上旬记录', () => {
  const g = start();
  const d = g.disciples[1];
  const [tuna] = d.skills;
  tuna.level = 2;
  tuna.progress = 98;
  d.attrs.wuxing = 80;
  d.task = { kind: '研习', skillId: 'tuna' };
  const estimate = forecastTraining(g, d, trainingContext(g.disciples)).skill!.gain;
  advanceTurn(g);
  expect(tuna.level).toBe(3);
  expect(g.trainingHistory[0].disciples[d.id].skills.tuna).toBeCloseTo(estimate);
  expect(tuna.progress + 2).toBeCloseTo(estimate);

  d.task = { kind: '研习', skillId: 'qingfeng' };
  advanceTurn(g);
  expect(g.trainingHistory[0].disciples[d.id].skills).toEqual({ tuna: estimate });
  expect(g.trainingHistory[1].disciples[d.id].skills.qingfeng).toBeGreaterThan(0);
  expect(g.trainingHistory[1].disciples[d.id].skills.tuna).toBeUndefined();
});

it('三旬窗口滚动，零增长仍有记录，入门前无个人实绩', () => {
  const g = start();
  const d = g.disciples[1];
  d.task = { kind: '休养' };
  d.injury = 100;
  advanceTurn(g);
  expect(g.trainingHistory[0].disciples[d.id]).toEqual({ cultivation: 0, breakthrough: 0, skills: {} });
  const newcomer = { ...structuredClone(d), id: 'd-new', joinedTurn: g.turn };
  g.disciples.push(newcomer);
  advanceTurn(g);
  expect(g.trainingHistory[0].disciples[newcomer.id]).toBeUndefined();
  expect(g.trainingHistory[1].disciples[newcomer.id]).toBeDefined();
  for (let i = 0; i < TRAINING_HISTORY_LIMIT; i++) advanceTurn(g);
  expect(g.trainingHistory.map((entry) => entry.turn)).toEqual([2, 3, 4]);
});

it('闭关增长纳入实绩，过旬前手动服丹留在结算基线中', () => {
  const g = start();
  const d = g.disciples[0];
  expect(applyItem(g, d, 'peiyuan')).toContain('修为+150');
  expect(g.trainingHistory).toEqual([]);
  g.retreat = { discipleId: d.id, until: 6 };
  const growth = forecastTraining(g, d, trainingContext(g.disciples)).growth;
  advanceTurn(g);
  expect(g.trainingHistory[0].disciples[d.id]).toEqual({ cultivation: growth, breakthrough: 0, skills: {} });
  expect(d.cultivation).toBe(150 + growth!);
});

it('历练的实际修为和武学收益计入当旬', () => {
  const g = start();
  const d = g.disciples[1];
  d.task = { kind: '历练', regionId: 'jingchu' };
  d.expedition = { regionId: 'jingchu', remaining: 1 };
  g.questCooldownUntil = 999;
  expect(forecastTraining(g, d, trainingContext(g.disciples)).growth).toBeNull();
  advanceTurn(g);
  expect(d.expedition).toBeUndefined();
  expect(g.trainingHistory[0].disciples[d.id]).toEqual({ cultivation: 85, breakthrough: 0, skills: { tuna: 122 } });
});

it('v9 存档从首次过旬开始记实绩，v11 保存后恢复', () => {
  const g = start();
  advanceTurn(g);
  advanceTurn(g);
  const { trainingHistory: _history, ...fields } = g;
  const old = JSON.parse(JSON.stringify({ ...fields, version: 9 }));
  const restored = migrateSave(old)!;
  expect(restored).toMatchObject({ version: SAVE_VERSION, trainingHistory: [], turn: 2, ledger: g.ledger });
  advanceTurn(restored);
  const opened = migrateSave(JSON.parse(JSON.stringify(restored)))!;
  expect(opened.trainingHistory).toEqual(restored.trainingHistory);
  expect(opened.trainingHistory[0].turn).toBe(2);
});

it('拒绝未来日期或非数字的实绩', () => {
  const g = start();
  advanceTurn(g);
  const invalid = JSON.parse(JSON.stringify(g));
  invalid.trainingHistory[0].turn = g.turn;
  expect(migrateSave(invalid)).toBeNull();
  invalid.trainingHistory[0].turn = 0;
  invalid.trainingHistory[0].disciples[g.disciples[0].id].cultivation = '12';
  expect(migrateSave(invalid)).toBeNull();
});
