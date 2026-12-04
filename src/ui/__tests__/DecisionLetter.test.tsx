import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { newGame } from '../../engine/game';
import { decisionStep } from '../../engine/decisions';
import type { GameState, PendingDecision } from '../../engine/types';
import { GameCtx } from '../context';
import { DecisionLetter } from '../DecisionLetter';

const noop = () => {};
const render = (g: GameState, decision: PendingDecision) =>
  renderToStaticMarkup(
    <GameCtx.Provider value={{ g, act: noop, openDisciple: noop, ask: noop, openManagement: noop }}>
      <DecisionLetter decision={decision} />
    </GameCtx.Provider>,
  );

it('门务信笺显示当事人和选项成本，保留事后文案给结算', () => {
  const g = newGame('青云门', '掌门人', '正', 37);
  const decision = { id: 1, kind: '山门', eventId: 'plague', step: 0, expires: 7 } as const;
  const markup = render(g, decision);
  expect(markup).toContain('掌门人立绘');
  expect(markup).toContain('支出银两 180–240');
  expect(markup).toContain('在山弟子伤势增加 18');
  expect(markup).not.toContain(decisionStep(decision)!.options[0].text);
  expect(markup).not.toContain('disabled=""');
});

it('奇遇条件不足时，信笺解释条件并禁用所有选项', () => {
  const g = newGame('青云门', '掌门人', '正', 37);
  const actor = g.disciples[1];
  const decision = {
    id: 1,
    kind: '奇遇',
    eventId: 'sword-tomb',
    region: 'xiyu',
    discipleId: actor.id,
    step: 0,
    expires: 8,
  } as const;
  const markup = render(g, decision);
  expect(markup).toContain(actor.name + '立绘');
  expect(markup).toContain('境界不足');
  expect(markup).toContain('境界至少一流');
  expect(markup).toContain('自身伤势增加 8–15');
  expect(markup.match(/disabled=""/g)).toHaveLength(2);
});

it('结盟来书展示来函门派掌门，玩家闭关时保留展示但暂缓答复', () => {
  const g = newGame('青云门', '掌门人', '正', 37);
  const rival = g.rivals[0];
  rival.relation = 65;
  const sender = rival.members.find((d) => d.rank === '掌门')!;
  const decision = { id: 1, kind: '外交', rivalId: rival.id, eventId: 'alliance-letter', step: 0, expires: 7 } as const;
  g.retreat = { discipleId: g.disciples[0].id, until: 6 };
  const markup = render(g, decision);
  expect(markup).toContain(sender.name + '立绘');
  expect(markup).toContain(`来书 · ${rival.name}`);
  expect(markup).toContain('须满足双方结盟条件');
  expect(markup.match(/disabled=""/g)).toHaveLength(2);
});
