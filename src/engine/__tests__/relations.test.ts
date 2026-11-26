import { expect, it } from 'vitest';
import { SKILL_MAP } from '../../data/skills';
import { learnRate } from '../disciple';
import { die } from '../expedition';
import { newGame, recruit } from '../game';
import { assignMaster } from '../relations';
import { advanceTurn } from '../turn';

const start = () => newGame('青云门', '掌门', '正', 17);

it('师父收满三徒后第四名不能拜师，解除一段关系后空出名额', () => {
  const g = start();
  recruit(g, 0);
  recruit(g, 0);
  const [, master, first, second, third, fourth] = g.disciples;
  master.rank = '亲传';
  for (const d of [first, second, third]) assignMaster(g, d.id, master.id);
  expect(g.relations.map((r) => r.b)).toEqual([first.id, second.id, third.id]);
  expect(assignMaster(g, fourth.id, master.id)).toBe('×师父已带满三人');
  expect(fourth.masterId).toBeUndefined();
  assignMaster(g, first.id);
  expect(assignMaster(g, fourth.id, master.id)).toContain('拜');
  expect(g.relations.map((r) => r.b)).toEqual([second.id, third.id, fourth.id]);
});

it.each([
  { level: 1, understanding: 1, expected: 0.4 },
  { level: 3, understanding: 60, expected: 0.3 + 3 * 0.06 + 60 / 200 },
])('师徒和传功取较高加成（传功 $level 层）', ({ level, understanding, expected }) => {
  const g = start();
  const [, master, teacher, student] = g.disciples;
  master.rank = '亲传';
  master.skills = [{ id: 'tuna', level: 1, progress: 0 }];
  teacher.skills = [{ id: 'tuna', level, progress: 0 }];
  teacher.attrs.wuxing = understanding;
  teacher.task = { kind: '传功', skillId: 'tuna' };
  student.skills = [];
  student.task = { kind: '研习', skillId: 'tuna' };
  assignMaster(g, student.id, master.id);
  const gain = learnRate(g, student, SKILL_MAP.tuna, expected);
  const stacked = learnRate(g, student, SKILL_MAP.tuna, 0.4 + 0.3 + level * 0.06 + understanding / 200);
  advanceTurn(g);
  expect(student.skills).toEqual([{ id: 'tuna', level: 0, progress: gain }]);
  expect(student.skills[0].progress).toBeLessThan(stacked);
});

it('师父死亡扣除徒弟心情与忠诚，并解除师徒关系', () => {
  const g = start();
  const [, master, student] = g.disciples;
  master.rank = '长老';
  assignMaster(g, student.id, master.id);
  const { mood, loyalty } = student;
  die(g, master, '战死');
  expect(student.masterId).toBeUndefined();
  expect(g.relations).toEqual([]);
  expect(student.mood).toBe(mood - 22);
  expect(student.loyalty).toBe(loyalty - 8);
  expect(g.log.at(-1)?.text).toContain(`师父${master.name}故去`);
});
