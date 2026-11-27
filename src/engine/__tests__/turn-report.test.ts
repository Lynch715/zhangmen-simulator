import { expect, it } from 'vitest';
import { newGame } from '../game';
import { advanceTurn } from '../turn';

it('每旬只生成一条普通旬报，记录研习、产出来源和口粮实际消耗', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  const [leader, student, trader] = g.disciples;
  student.task = { kind: '研习', skillId: 'tuna' };
  trader.task = { kind: '经营' };
  g.buildings['坊市'] = 1;
  const { silver } = g.res;
  advanceTurn(g);
  const reports = g.log.filter((entry) => entry.kind === '旬报');
  expect(reports).toHaveLength(1);
  expect(reports[0].important).toBe(false);
  const gained = g.res.silver - silver;
  expect(reports[0].detail).toEqual(
    expect.arrayContaining([
      expect.stringContaining(`${leader.name} · 修炼 · 修为 +`),
      expect.stringContaining('《吐纳法》进度 +'),
      `银两产出 +${gained}（差事 ${gained - 16}，建筑 16）`,
      '口粮消耗 4／应耗 4',
      expect.stringContaining('忠诚'),
    ]),
  );
});

it('缺粮和欠薪在弟子状态明细中注明实际诱因', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  g.turn = 2;
  g.res.silver = g.res.grain = 0;
  g.buildings['农田'] = 0;
  const student = g.disciples[1];
  const loyalty = student.loyalty;
  advanceTurn(g);
  const report = g.log.find((entry) => entry.kind === '旬报')!;
  expect(report.detail).toContain('口粮消耗 0／应耗 4');
  expect(report.detail?.find((line) => line.startsWith(`${student.name} · 日常状态`))).toContain('缺粮、欠薪');
  expect(student.loyalty).toBeLessThan(loyalty);
});
