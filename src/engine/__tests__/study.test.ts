import { expect, it } from 'vitest';
import { newGame, setRank } from '../game';
import { advanceTurn } from '../turn';

const start = () => newGame('青云门', '掌门', '正', 17);

it('弟子降级后停止正在研习的三品武学，保留已累计的进度', () => {
  const g = start();
  const d = g.disciples[1];
  d.rank = '内门';
  d.realm = 2;
  g.library.push('xuanmen');
  const skill = { id: 'xuanmen', level: 0, progress: 30 };
  d.skills.push(skill);
  d.task = { kind: '研习', skillId: skill.id };

  expect(setRank(g, d.id, '外门')).toContain('现为外门');
  advanceTurn(g);
  expect(skill.progress).toBe(30);
  expect(d.task).toEqual({ kind: '修炼' });
  expect(g.log.some((entry) => entry.kind === '研习' && entry.text.includes('身份不足'))).toBe(true);
});

it.each([
  [2, 80, '需一流'],
  [3, 60, '属性不足'],
] as const)('研习结算重新检查境界 %i、悟性 %i', (realm, wuxing, reason) => {
  const g = start();
  const d = g.disciples[0];
  d.realm = realm;
  d.attrs.wuxing = wuxing;
  g.library.push('dugu');
  d.task = { kind: '研习', skillId: 'dugu' };

  advanceTurn(g);
  expect(d.skills.some((skill) => skill.id === 'dugu')).toBe(false);
  expect(d.task).toEqual({ kind: '修炼' });
  expect(g.log.some((entry) => entry.kind === '研习' && entry.text.includes(reason))).toBe(true);
});

it('资格不足的已学主修保留等级和效果，普通修炼不再增长该武学进度', () => {
  const g = start();
  const d = g.disciples[1];
  d.rank = '内门';
  d.realm = 2;
  const skill = { id: 'xuanmen', level: 2, progress: 30 };
  d.skills.push(skill);
  d.mainNeigong = skill.id;
  d.task = { kind: '修炼' };

  setRank(g, d.id, '外门');
  const cultivation = d.cultivation;
  advanceTurn(g);
  expect(skill).toEqual({ id: 'xuanmen', level: 2, progress: 30 });
  expect(d.mainNeigong).toBe(skill.id);
  expect(d.cultivation).toBeGreaterThan(cultivation);
});
