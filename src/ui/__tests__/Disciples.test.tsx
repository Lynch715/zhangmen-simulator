import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { newGame } from '../../engine/game';
import type { GameState } from '../../engine/types';
import { GameCtx } from '../context';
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
