import { expect, it } from 'vitest';
import { maintenance, rankWage } from '../economy';
import { applyOut } from '../expedition';
import { buyGrain, migrateSave, newGame, SAVE_VERSION, sellRes } from '../game';
import { adjustResource, ledgerReport, LEDGER_MONTH_LIMIT, RESOURCE_KEYS } from '../ledger';
import { advanceTurn } from '../turn';
import type { GameState } from '../types';

const start = () => newGame('青云门', '掌门', '正', 17);

function previousSave(g: GameState) {
  const { ledger: _ledger, ...rest } = g;
  return JSON.parse(JSON.stringify({ ...rest, version: 8 }));
}

it('坊市同月买卖分别累计实收实支，失败交易不入账', () => {
  const g = start();
  g.buildings['坊市'] = 1;
  const original = { ...g.res };
  const rngState = g.rngState;
  expect(buyGrain(g, 10000)).toMatch(/^×/);
  expect(g.ledger[0].flows).toEqual({});
  expect(buyGrain(g, 20)).toContain('购粮 20');
  expect(sellRes(g, 'grain', 10)).toContain('卖出粮食10');
  expect(g.ledger[0].flows.market?.grain).toEqual([20, 10]);
  expect(g.ledger[0].flows.market?.silver).toEqual([10, original.silver + 10 - g.res.silver]);
  expect(ledgerReport(g.ledger[0], 'silver').closing).toBe(g.res.silver);
  expect(ledgerReport(g.ledger[0], 'grain').closing).toBe(g.res.grain);
  expect(g.rngState).toBe(rngState);
});

it('差事、建筑、口粮、工资、维护、制药与锻造按实际数值分账', () => {
  const g = start();
  g.buildings['坊市'] = 1;
  g.buildings['丹房'] = 1;
  g.buildings['铁匠铺'] = 1;
  g.alchemyRecipe = 'jinchuang';
  g.disciples[1].task = { kind: '经营' };
  g.disciples[2].task = { kind: '农耕' };
  for (const d of g.disciples) d.cultivation = 0;
  const { upkeep, wages } = { upkeep: maintenance(g.buildings), wages: rankWage(g) };
  for (let i = 0; i < 3; i++) advanceTurn(g);

  const [first, second] = g.ledger;
  expect(first.flows.labor?.silver?.[0]).toBeGreaterThan(0);
  expect(first.flows.buildings?.silver).toEqual([48, 0]);
  expect(first.flows.labor?.grain?.[0]).toBeGreaterThan(0);
  expect(first.flows.buildings?.grain).toEqual([12, 0]);
  expect(first.flows.rations?.grain).toEqual([0, 12]);
  expect(first.flows.wages?.silver).toEqual([0, wages]);
  expect(first.flows.maintenance?.silver).toEqual([0, upkeep]);
  expect(first.flows.alchemy?.herbs).toEqual([0, 6]);
  expect(first.flows.forge?.iron?.[1]).toBeGreaterThan(0);
  expect(second.turn).toBe(3);
  expect(second.opening).toEqual(g.res);
  for (const key of RESOURCE_KEYS) expect(ledgerReport(first, key).closing).toBe(second.opening[key]);
});

it('缺粮只记实际吃到的口粮，欠薪余额扣减与工资分开', () => {
  const old = start();
  old.turn = 2;
  old.buildings['农田'] = 0;
  old.res.silver = maintenance(old.buildings) + 5;
  old.res.grain = 2;
  const g = migrateSave(previousSave(old))!;
  advanceTurn(g);

  const data = g.ledger[0];
  expect(data.flows.rations?.grain).toEqual([0, 2]);
  expect(data.flows.wages).toBeUndefined();
  expect(data.flows.wageShortfall?.silver).toEqual([0, 5]);
  expect(ledgerReport(data, 'silver').closing).toBe(0);
  expect(ledgerReport(data, 'grain').closing).toBe(0);
});

it('事件资源损失按可扣库存归入正确来源', () => {
  const g = start();
  applyOut(g, g.disciples[0], { silver: [100, 100], herbs: [-100, -100] }, 1, 'quest');
  const { flows } = g.ledger[0];
  expect(flows.quest?.silver).toEqual([100, 0]);
  expect(flows.quest?.herbs).toEqual([0, 30]);
  expect(flows.expedition).toBeUndefined();
  expect(g.res.herbs).toBe(0);
});

it('有负产出 mod 的旧库存可以读入，月末归零沿用既有结算', () => {
  const old = start();
  old.turn = 2;
  old.buildings['农田'] = 0;
  old.res = { silver: -5, grain: -2, herbs: -8, iron: 20 };
  const g = migrateSave(previousSave(old))!;
  advanceTurn(g);
  expect(g.ledger[0].flows.stockAdjustment).toEqual({ grain: [2, 0], silver: [5, 0] });
  expect(g.res).toEqual({ silver: 0, grain: 0, herbs: -8, iron: 20 });
  expect(migrateSave(JSON.parse(JSON.stringify(g)))?.ledger).toEqual(g.ledger);
});

it('v8 中月读档从当旬起记，v11 回读保留账期与实收', () => {
  const old = start();
  old.turn = 14;
  const g = migrateSave(previousSave(old))!;
  expect(g.version).toBe(SAVE_VERSION);
  expect(g.ledger).toEqual([{ turn: 14, opening: old.res, flows: {} }]);
  expect(g.rngState).toBe(old.rngState);
  adjustResource(g, 'expedition', 'silver', 10);
  expect(migrateSave(JSON.parse(JSON.stringify(g)))?.ledger).toEqual(g.ledger);
});

it('滚动保留当前账期和十二个已结账期，每个账期首尾能对平', () => {
  const g = start();
  for (let i = 0; i < (LEDGER_MONTH_LIMIT + 2) * 3; i++) {
    adjustResource(g, 'market', 'silver', 7);
    advanceTurn(g);
  }
  expect(g.ledger).toHaveLength(LEDGER_MONTH_LIMIT);
  expect(g.ledger[0].turn).toBe(9);
  expect(g.ledger.at(-1)?.turn).toBe(g.turn);
  for (const [index, month] of g.ledger.entries()) {
    const closing = g.ledger[index + 1]?.opening ?? g.res;
    for (const key of RESOURCE_KEYS) expect(ledgerReport(month, key).closing).toBe(closing[key]);
  }
});

it('拒绝损坏的本期账本格式', () => {
  const g = start();
  g.ledger[0].flows.market = { silver: [-1, 0] };
  expect(migrateSave(JSON.parse(JSON.stringify(g)))).toBeNull();
});
