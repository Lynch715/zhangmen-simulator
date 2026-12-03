import { expect, it } from 'vitest';
import { REALMS } from '../../data/core';
import { breakthroughChance, learnRate } from '../disciple';
import { assignTask, newGame } from '../game';
import { skillDef } from '../skillCatalog';
import { forecastTraining, trainingContext } from '../training';
import { advanceTurn } from '../turn';
import type { Disciple, GameState } from '../types';

function start() {
  const g = newGame('青云门', '掌门', '正', 17);
  for (const d of g.disciples) {
    d.cultivation = 0;
    d.traits = [];
  }
  return g;
}
const preview = (g: GameState, d: Disciple) => forecastTraining(g, d, trainingContext(g.disciples));
const total = (d: Disciple, id: string) => {
  const skill = d.skills.find((s) => s.id === id);
  return skill ? skill.level * 100 + skill.progress : 0;
};

it('查看和比较弟子培养数据不修改存档或推进随机数', () => {
  const g = start();
  const before = structuredClone(g);
  const context = trainingContext(g.disciples);
  const forecasts = () => g.disciples.map((d) => forecastTraining(g, d, context));
  expect(forecasts()).toEqual(forecasts());
  expect(g).toEqual(before);
});

it('修炼的修为与主修内功进度对齐实际过旬', () => {
  const g = start();
  const d = g.disciples[1];
  const estimate = preview(g, d);
  const known = total(d, 'tuna');
  expect(estimate.growth).toBeGreaterThan(0);
  expect(estimate.skill).toMatchObject({ source: '主修内功', def: { id: 'tuna' } });
  advanceTurn(g);
  expect(d.cultivation).toBe(estimate.growth);
  expect(total(d, 'tuna') - known).toBeCloseTo(estimate.skill!.gain);
});

it('直接研习采用师徒与传功中的较高加成，并对齐实际过旬', () => {
  const g = start();
  const [master, learner, teacher] = g.disciples;
  learner.masterId = master.id;
  learner.task = { kind: '研习', skillId: 'qingfeng' };
  teacher.task = { kind: '传功', skillId: 'qingfeng' };
  teacher.skills.push({ id: 'qingfeng', level: 4, progress: 0 });
  teacher.attrs.wuxing = 80;
  const expected = learnRate(g, learner, skillDef(g, 'qingfeng'), 0.3 + 4 * 0.06 + 80 / 200);
  const estimate = preview(g, learner);
  expect(estimate.skill).toMatchObject({ aid: '传功', gain: expected, level: 0, progress: 0 });
  advanceTurn(g);
  expect(learner.cultivation).toBe(4);
  expect(total(learner, 'qingfeng')).toBeCloseTo(expected);
});

it('本旬将武学练至大成时，预估只计剩余进度', () => {
  const g = start();
  const d = g.disciples[1];
  d.task = { kind: '研习', skillId: 'tuna' };
  d.skills[0].level = 4;
  d.skills[0].progress = 99.9;
  const before = total(d, 'tuna');
  const expected = preview(g, d).skill!;
  expect(expected.gain).toBeCloseTo(0.1);
  advanceTurn(g);
  expect(d.skills[0]).toMatchObject({ level: 5, progress: 0 });
  expect(total(d, 'tuna') - before).toBeCloseTo(expected.gain);
});

it('研习资质不符的旧差事，本旬不增修为和武学，下旬改修炼', () => {
  const g = start();
  const d = g.disciples[1];
  d.task = { kind: '研习', skillId: 'jiuyang' };
  g.library.push('jiuyang');
  const estimate = preview(g, d);
  expect(estimate).toMatchObject({ growth: 0, skill: { gain: 0 } });
  expect(estimate.skill?.block).toContain('身份不足');
  advanceTurn(g);
  expect(d.cultivation).toBe(0);
  expect(d.task.kind).toBe('修炼');
});

it('疲劳休养和历练分开显示，疗伤可恢复下旬冲关资格', () => {
  const g = start();
  const [, tired, wounded, traveling] = g.disciples;
  tired.stamina = 5;
  tired.injury = 53;
  wounded.injury = 53;
  tired.cultivation = wounded.cultivation = REALMS[0].need!;
  traveling.task = { kind: '历练', regionId: 'zhongyuan' };
  const rest = preview(g, tired);
  expect(rest.growth).toBe(0);
  expect(rest.taskNote).toContain('体力透支');
  expect(rest.breakthrough.status).toBe('下旬可冲关');
  expect(preview(g, wounded).breakthrough.status).toBe('伤势超 50');
  expect(preview(g, traveling)).toMatchObject({ growth: null, breakthrough: { status: '历练中，待结算' } });
});

it('闭关修为与实结一致，并保留当前冲关概率的丹药和瓶颈加成', () => {
  const g = start();
  const d = g.disciples[0];
  g.retreat = { discipleId: d.id, until: 6 };
  d.attrs.wuxing = d.attrs.xinxing = 50;
  d.btBoost = 0.06;
  d.bottleneck = 2;
  const estimate = preview(g, d);
  expect(estimate.taskNote).toBe('闭关静修');
  expect(estimate.breakthrough.chance).toBe(breakthroughChance(g, d));
  expect(estimate.breakthrough.chance).toBeCloseTo(0.74);
  advanceTurn(g);
  expect(d.cultivation).toBe(estimate.growth);
});

it('下旬修为刚好够冲关时，面板判断与结算纪事的概率一致', () => {
  const g = start();
  const d = g.disciples[1];
  d.attrs.wuxing = d.attrs.xinxing = 50;
  d.cultivation = REALMS[0].need! - preview(g, d).growth!;
  const estimate = preview(g, d).breakthrough;
  expect(estimate).toEqual({ chance: 0.89, status: '下旬可冲关' });
  advanceTurn(g);
  expect(g.log.find((entry) => entry.kind === '突破' && entry.text.startsWith(d.name))?.text).toContain('成功率89%');
});

it('行内改派立即改写预计增长并登记纪事，历练中的弟子不能改派', () => {
  const g = start();
  const d = g.disciples[1];
  const initial = preview(g, d).growth;
  expect(assignTask(g, d.id, { kind: '经营' })).toContain('改派经营');
  expect(initial).not.toBe(1);
  expect(preview(g, d).growth).toBe(1);
  expect(g.log.at(-1)?.text).toContain('改派经营');
  d.expedition = { regionId: 'zhongyuan', remaining: 1 };
  expect(assignTask(g, d.id, { kind: '修炼' })).toMatch(/^×/);
  expect(d.task.kind).toBe('经营');
});
