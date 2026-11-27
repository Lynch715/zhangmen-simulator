import { expect, it } from 'vitest';
import { forecastMonth, forecastUpgrade } from '../economy';
import { newGame } from '../game';
import { advanceTurn } from '../turn';

const start = () => newGame('青云门', '掌门', '正', 17);

it('收支预测不修改存档，也不消耗随机数', () => {
  const g = start();
  const { rngState } = g;
  const before = structuredClone(g);
  expect(forecastMonth(g)).toEqual(forecastMonth(g));
  expect(g.rngState).toBe(rngState);
  expect(g).toEqual(before);
});

it('三个固定差事旬的实际收支与预测一致，含疲劳休养与境界月钱', () => {
  const g = start();
  g.buildings['坊市'] = 1;
  g.disciples[0].task = { kind: '经营' };
  g.disciples[0].stamina = 5;
  g.disciples[1].task = { kind: '农耕' };
  g.disciples[1].realm = 2;
  g.disciples[2].task = { kind: '经营' };
  g.disciples[3].task = { kind: '休养' };
  for (const d of g.disciples) d.cultivation = 0;
  const { silver, grain } = g.res;
  const forecast = forecastMonth(g);
  expect(forecast.income.market).toBe(48);
  expect(forecast.income.trade).toBeGreaterThan(0);
  expect(forecast.expense.wages).toBe(17);
  expect(forecast.grain.consumption).toBe(12);
  for (let i = 0; i < 3; i++) advanceTurn(g);
  expect(g.res.silver - silver).toBe(forecast.net);
  expect(g.res.grain - grain).toBe(forecast.grain.net);
});

it('收支预警给出可执行的增派人数，并保留另一项生产差事', () => {
  const g = start();
  g.buildings['农田'] = 0;
  g.res.silver = 10;
  g.res.grain = 6;
  const forecast = forecastMonth(g);
  expect(forecast.monthsLeft).toBeLessThan(3);
  expect(forecast.grain.monthsLeft).toBe(0.5);
  expect(forecast.additionalWorkers).toBe(1);
  expect(forecast.grain.additionalWorkers).toBe(1);
  for (const d of g.disciples) d.task = { kind: '农耕' };
  expect(forecastMonth(g).additionalWorkers).toBeNull();
  expect(forecastMonth(g).grain.monthsLeft).toBe(Infinity);
});

it('建筑预估按升级后的产出与维护计算，未实际扣款', () => {
  const g = start();
  g.res.silver = 260;
  expect(forecastUpgrade(g, '坊市')).toEqual({ silver: 10, monthsLeft: Infinity, payrollShortfall: 0 });
  expect(forecastUpgrade(g, '护山大阵')).toMatchObject({ silver: -60, monthsLeft: 0 });
  expect(g.buildings['坊市']).toBe(0);
  expect(g.res.silver).toBe(260);
});

it('月度盈余时仍检出月底现金缺口，只计发薪前能到账的收入', () => {
  const g = start();
  g.buildings['坊市'] = 1;
  g.turn = 2;
  g.res.silver = 0;
  const { net, nextPayroll } = forecastMonth(g);
  expect(net).toBe(8);
  expect(nextPayroll).toEqual({ turns: 1, due: 40, available: 16, shortfall: 24 });
  const short = structuredClone(g);
  advanceTurn(short);
  expect(short.log.some((entry) => entry.text.startsWith('银两不足，无法发放月钱'))).toBe(true);

  g.res.silver += nextPayroll.shortfall;
  expect(forecastMonth(g).nextPayroll.shortfall).toBe(0);
  advanceTurn(g);
  expect(g.log.some((entry) => entry.text === '发放月钱 15 两，建筑维护 25 两。')).toBe(true);
});

it('升级后月度为正但下次发薪有缺口时给出预警金额', () => {
  const g = start();
  g.turn = 2;
  g.res.silver = 250;
  expect(forecastUpgrade(g, '坊市')).toEqual({ silver: 0, monthsLeft: Infinity, payrollShortfall: 24 });
});

it('连续欠薪和断粮各只记一次大事，恢复供应后重新计为大事', () => {
  const g = start();
  g.buildings['农田'] = 0;
  g.res.silver = g.res.grain = 0;
  const advanceMonth = () => {
    for (let i = 0; i < 3; i++) advanceTurn(g);
  };
  const priorities = (prefix: string) => g.log.filter((e) => e.text.startsWith(prefix)).map((e) => e.important);
  advanceMonth();
  advanceMonth();
  expect(priorities('银两不足，无法发放月钱')).toEqual([true, false]);
  expect(priorities('粮仓见底')).toEqual([true, false, false, false, false, false]);
  g.res.silver = 1000;
  g.res.grain = 100;
  advanceMonth();
  g.res.silver = g.res.grain = 0;
  advanceMonth();
  expect(priorities('银两不足，无法发放月钱')).toEqual([true, false, true]);
  expect(priorities('粮仓见底').slice(-3)).toEqual([true, false, false]);
});
