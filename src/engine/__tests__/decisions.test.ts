import { expect, it } from 'vitest';
import { chooseDecision } from '../decisions';
import { newGame } from '../game';
import { advanceTurn } from '../turn';
import type { PendingDecision } from '../types';
import { grainPrice } from '../world';

const start = () => newGame('青云门', '掌门', '正', 17);

it('过旬自动关闭逾期奇遇与门务，保留纪事且不发放选项奖励', () => {
  const g = start();
  const [leader] = g.disciples;
  g.decisions.push(
    { id: 700, kind: '山门', eventId: 'famine', step: 0, expires: 1 },
    { id: 701, kind: '奇遇', eventId: 'hidden-ledger', step: 0, discipleId: leader.id, region: 'jiangnan', expires: 1 },
  );
  const { grain, silver } = g.res;
  const { fame, align } = g;
  advanceTurn(g);
  expect(g.decisions).toEqual([]);
  expect(g.completedQuests).toEqual([]);
  expect([g.res.grain, g.res.silver, g.fame, g.align]).toEqual([grain, silver, fame, align]);
  expect(g.log.slice(-2).map((entry) => entry.text)).toEqual(['「山下灾荒」已过时机。', '「雨夜账册」已过时机。']);
  expect(chooseDecision(g, 700, 0)).toBe('×无此待决事件');
});

it('选择赈灾实际扣粮，增加声望和正邪值，并记录两个月粮价影响', () => {
  const g = start();
  g.decisions.push({ id: 700, kind: '山门', eventId: 'famine', step: 0, expires: 7 });
  const { grain } = g.res;
  const { fame, align } = g;
  expect(chooseDecision(g, 700, 0)).toContain('各村分得救命口粮');
  const lost = grain - g.res.grain;
  const gained = g.fame - fame;
  expect(lost).toBeGreaterThanOrEqual(35);
  expect(lost).toBeLessThanOrEqual(55);
  expect(gained).toBeGreaterThanOrEqual(65);
  expect(gained).toBeLessThanOrEqual(90);
  expect(g.align).toBe(align + 8);
  expect(g.grainScarcityUntil).toBe(6);
  expect(grainPrice(g)).toBe(4);
  expect(g.log.at(-1)?.detail).toEqual(expect.arrayContaining([`粮食-${lost}`, `声望+${gained}`]));
  g.turn = g.grainScarcityUntil;
  expect(grainPrice(g)).toBe(2);
});

it('奇遇交易获得指定秘籍，改变门风并记录完成', () => {
  const g = start();
  const [leader] = g.disciples;
  leader.attrs.xinxing = 55;
  g.decisions.push({
    id: 700,
    kind: '奇遇',
    eventId: 'hidden-ledger',
    step: 1,
    discipleId: leader.id,
    region: 'jiangnan',
    expires: 6,
  });
  const { align, rngState } = g;
  expect(chooseDecision(g, 700, 1)).toContain('得到上乘秘籍');
  expect(g.library).toContain('xuanmen');
  expect(g.align).toBe(align - 28);
  expect(g.completedQuests).toEqual(['hidden-ledger']);
  expect(g.decisions).toEqual([]);
  expect(g.rngState).toBe(rngState);
  expect(leader.history[0]).toContain('暗仓账印：接受密室交易');
});

it.each([
  ['地区', { region: 'zhongyuan' }, '须在江南'],
  ['境界', {}, '境界不足'],
  ['属性', { step: 1 }, '心性至少须为 35'],
  ['物品', { eventId: 'marsh-doctor', step: 1 }, '须持有金创药'],
] as const)('奇遇%s条件不足时拒绝选项且状态不变', (_kind, override, message) => {
  const g = start();
  const [leader] = g.disciples;
  leader.realm = 0;
  leader.attrs.xinxing = 25;
  delete g.items.jinchuang;
  const p: PendingDecision = {
    id: 700,
    kind: '奇遇',
    eventId: 'hidden-ledger',
    step: 0,
    discipleId: leader.id,
    region: 'jiangnan',
    expires: 6,
    ...override,
  };
  g.decisions.push(p);
  const before = structuredClone(g);
  expect(chooseDecision(g, p.id, 0)).toContain('×' + message);
  expect(g).toEqual(before);
});
