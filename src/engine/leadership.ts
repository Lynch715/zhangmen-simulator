import { cultivateRate } from './disciple';
import { clamp } from './rng';
import type { Disciple, GameState } from './types';
import { alive, leader, log } from './world';

const RETREAT_TURNS = 6;

export function startRetreat(g: GameState) {
  const d = leader(g);
  if (g.retreat) return '×掌门正在闭关';
  if (g.turn < g.leadershipReady) return '×近期已亲理门务';
  if (!d || d.expedition || d.injury >= 50) return '×掌门须在山且伤势低于 50';
  g.retreat = { discipleId: d.id, until: g.turn + RETREAT_TURNS };
  g.leadershipReady = g.turn + 36;
  const text = `${d.name}闭关 ${RETREAT_TURNS} 旬，期间由弟子照常处理已分派的差事。`;
  log(g, '人事', text, undefined, true);
  return text;
}

export function preside(g: GameState) {
  const d = leader(g);
  if (g.retreat) return '×掌门正在闭关';
  if (g.turn < g.leadershipReady) return '×近期已亲理门务';
  if (!d || d.expedition || d.injury >= 50) return '×掌门须在山且伤势低于 50';
  g.leadershipReady = g.turn + 12;
  const members = alive(g);
  const detail = members.map((o) => {
    const mood = Math.min(5, 100 - o.mood);
    const loyalty = Math.min(3, 100 - o.loyalty);
    o.mood += mood;
    o.loyalty += loyalty;
    return `${o.name} 心情 +${Math.round(mood)}、忠诚 +${Math.round(loyalty)}`;
  });
  const text = `${d.name}亲自坐镇，向 ${members.length} 名弟子传话慰勉。`;
  log(g, '人事', text, detail, true);
  return text;
}

export function retreatTurn(g: GameState, d: Disciple) {
  if (g.retreat?.discipleId !== d.id) return false;
  const gain = cultivateRate(g, d).value * 3;
  d.cultivation += gain;
  d.stamina = clamp(d.stamina + 5, 0, 100);
  log(g, '修炼', `${d.name}闭关静修，修为 +${gain}。`);
  return true;
}

export function finishRetreat(g: GameState) {
  if (!g.retreat) return;
  const d = leader(g);
  if (g.turn < g.retreat.until && g.retreat.discipleId === d?.id) return;
  log(
    g,
    '人事',
    g.retreat.discipleId === d?.id ? `${d?.name}闭关期满，出关处理门务。` : '掌门更替，闭关结束。',
    undefined,
    true,
  );
  delete g.retreat;
}
