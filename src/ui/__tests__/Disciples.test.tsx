import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { newGame } from '../../engine/game';
import type { GameState } from '../../engine/types';
import { GameCtx } from '../context';
import { DiscipleDossier } from '../DiscipleDossier';
import { DiscipleDrawer } from '../Disciples';
import { TrainingPanel } from '../TrainingPanel';

const noop = () => {};
const render = (g: GameState, panel: ReactNode) =>
  renderToStaticMarkup(
    <GameCtx.Provider value={{ g, act: noop, openDisciple: noop, ask: noop, openManagement: noop }}>
      {panel}
    </GameCtx.Provider>,
  );

it('账房筛掉传功弟子时，留下的研习者仍显示传功加成', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  const [, learner, teacher] = g.disciples;
  learner.task = { kind: '研习', skillId: 'qingfeng' };
  teacher.task = { kind: '传功', skillId: 'qingfeng' };
  teacher.skills.push({ id: 'qingfeng', level: 4, progress: 0 });

  const markup = render(g, <TrainingPanel members={[learner]} />);
  expect(markup).toContain(learner.name);
  expect(markup).not.toContain(teacher.name);
  expect(markup).toContain('传功加成');
});

it('抽屉按原记录的时间顺序呈现列传，兼容未带日期的条目', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  const d = g.disciples[1];
  const history = ['天元二年二月上旬 结束历练', '天元元年正月上旬 拜入青云门', '旧档附记'];
  d.history = [...history];
  const markup = render(g, <DiscipleDrawer id={d.id} onClose={noop} />);
  const biography = markup.slice(markup.indexOf('aria-label="弟子列传"'));
  const positions = ['旧档附记', '拜入青云门', '结束历练'].map((text) => biography.indexOf(text));
  expect(positions[0]).toBeGreaterThanOrEqual(0);
  expect(positions[1]).toBeGreaterThan(positions[0]);
  expect(positions[2]).toBeGreaterThan(positions[1]);
  expect(biography).toContain('天元元年正月上旬');
  expect(d.history).toEqual(history);
});

it('卷宗以全称展示最高两项，详情保留完整六维', () => {
  const g = newGame('青云门', '掌门', '正', 17);
  const d = g.disciples[1];
  d.attrs = { gengu: 50, wuxing: 88, shenfa: 35, bili: 56, fuyuan: 91, xinxing: 51 };
  const dossier = render(g, <DiscipleDossier d={d} alignment="正" />);
  expect(dossier.replace(/<[^>]*>/g, '')).toContain('长于福缘、悟性');
  expect(dossier).not.toContain('先天属性');
  const drawer = render(g, <DiscipleDrawer id={d.id} onClose={noop} />);
  for (const label of ['根骨', '悟性', '身法', '臂力', '福缘', '心性']) expect(drawer).toContain(label);
});
