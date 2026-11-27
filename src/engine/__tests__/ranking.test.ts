import { expect, it } from 'vitest';
import { newGame } from '../game';
import { heroRanking, yearSummary } from '../world';

it('年末纪事按战力列出二十位高手，逐人写入名望和战绩', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  g.turn = 35;
  const ranked = heroRanking(g);
  ranked[0].d.fame = 813;
  ranked[0].d.wins = 9;
  ranked[0].d.losses = 3;
  yearSummary(g);
  const detail = g.log.at(-1)?.detail ?? [];
  const title = detail.indexOf('【高手榜前二十】');
  expect(title).toBeGreaterThan(-1);
  const rows = detail.slice(title + 1);
  expect(rows).toHaveLength(20);
  expect(rows[0]).toContain(`1. ${ranked[0].d.name}`);
  expect(rows[0]).toContain('名望813 战绩9胜3负');
  expect(rows[19]).toContain(`20. ${ranked[19].d.name}`);
});
