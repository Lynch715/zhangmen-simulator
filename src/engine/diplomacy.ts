import type { GameState, RivalSect } from './types';
import { log } from './world';

export function allianceBlock(rival?: RivalSect) {
  if (!rival) return '无此门派';
  if (rival.allied) return '双方已结盟';
  return rival.relation < 60 ? '关系需达到 60' : '';
}

export function formAlliance(g: GameState, rival: RivalSect) {
  const blocked = allianceBlock(rival);
  if (blocked) return '×' + blocked;
  rival.allied = true;
  g.decisions = g.decisions.filter((p) => p.kind !== '外交' || p.rivalId !== rival.id);
  log(g, '江湖', `与${rival.name}缔结盟约！`, undefined, true);
  return `与${rival.name}结盟`;
}
