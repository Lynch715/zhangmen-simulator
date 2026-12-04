import { QUESTS, SECT_EVENTS } from '../data/quests';
import type { DecisionOutcome } from '../data/quests';
import { skillDef } from './skillCatalog';
import { ATTR_NAMES } from '../data/core';
import { ITEM_MAP } from '../data/items';
import { REGION_MAP } from '../data/world';
import { addHistory } from './disciple';
import { aspirationDef, creditAspiration } from './aspirations';
import { allianceBlock, formAlliance } from './diplomacy';
import { applyOut, die } from './expedition';
import { chance, clamp, weighted } from './rng';
import type { AttrKey, Disciple, EventCondition, GameState, PendingDecision, RivalSect } from './types';
import { alive, leader, libraryCap, log, playerAlign } from './world';

export function decisionStep(p: PendingDecision) {
  return p.kind === '奇遇'
    ? QUESTS.find((q) => q.id === p.eventId)?.steps[p.step]
    : SECT_EVENTS.find((e) => e.id === p.eventId);
}

export function decisionActor(g: GameState, p: PendingDecision) {
  return p.kind === '奇遇' ? alive(g).find((d) => d.id === p.discipleId) : leader(g);
}

export function unmetCondition(g: GameState, d: Disciple, req?: EventCondition, region?: string) {
  if (!req) return '';
  if (req.region && req.region !== region) return `须在${REGION_MAP[req.region].name}历练`;
  if (req.alignments && !req.alignments.includes(playerAlign(g))) return `门风须为${req.alignments.join('或')}`;
  if (req.realm !== undefined && d.realm < req.realm) return '境界不足';
  if (req.item && !(g.items[req.item] > 0)) return `须持有${ITEM_MAP[req.item].name}`;
  for (const [attr, limit] of Object.entries(req.attrs ?? {})) {
    const key = attr as AttrKey;
    if (d.attrs[key] < limit) return `${ATTR_NAMES[key]}至少须为 ${limit}`;
  }
  return '';
}

export function decisionBlock(g: GameState, p: PendingDecision) {
  const step = decisionStep(p),
    d = decisionActor(g, p);
  if (!step || !d?.alive || g.turn >= p.expires) return '此事已经结束';
  if (p.kind === '外交') {
    const blocked = allianceBlock(g.rivals.find((r) => r.id === p.rivalId));
    if (blocked) return blocked;
  }
  return unmetCondition(g, d, step.req, p.region);
}

export function offerQuest(g: GameState, d: Disciple, region: string) {
  if (g.decisions.some((p) => p.discipleId === d.id)) return false;
  const goal = aspirationDef(d)?.goal;
  let q =
    goal?.kind === 'quest' && d.aspiration?.status === 'active'
      ? QUESTS.find((q) => q.personal && q.id === goal.questId && !unmetCondition(g, d, q.steps[0].req, region))
      : undefined;
  if (!q) {
    if (g.turn < (g.questCooldownUntil ?? 0)) return false;
    const pool = QUESTS.filter(
      (q) =>
        !q.personal &&
        q.steps.length &&
        !g.completedQuests.includes(q.id) &&
        !g.decisions.some((p) => p.eventId === q.id) &&
        !unmetCondition(g, d, q.steps[0].req, region),
    );
    if (!pool.length || !chance(g, 0.022)) return false;
    q = weighted(g, pool, (x) => x.weight);
    g.questCooldownUntil = g.turn + 6;
  }
  g.decisions.push({
    id: g.nextId++,
    kind: '奇遇',
    eventId: q.id,
    step: 0,
    discipleId: d.id,
    region,
    expires: g.turn + q.expires,
  });
  log(g, '奇遇', `${d.name}在${REGION_MAP[region].name}遇到「${q.steps[0].title}」，请在奇遇页决定。`, undefined, true);
  return true;
}

export function offerSectEvent(g: GameState, annual: boolean) {
  const pool = SECT_EVENTS.filter(
    (e) => !e.trigger && Boolean(e.annual) === annual && !g.decisions.some((p) => p.eventId === e.id),
  );
  if (!pool.length || !chance(g, annual ? 0.7 : 0.12)) return;
  const e = weighted(g, pool, (x) => x.weight);
  g.decisions.push({ id: g.nextId++, kind: '山门', eventId: e.id, step: 0, expires: g.turn + 7 });
  log(g, '奇遇', `山门事务「${e.title}」待掌门定夺。`, [e.text], true);
}

export function offerAllianceInvitation(g: GameState, rival: RivalSect) {
  const actor = leader(g);
  if (g.gameOver || !actor?.alive || allianceBlock(rival) || g.turn < (rival.invitationUntil ?? 0)) return false;
  if (g.decisions.some((p) => p.kind === '外交' && p.rivalId === rival.id)) return false;
  const event = SECT_EVENTS.find((e) => e.trigger === 'alliance');
  if (!event || unmetCondition(g, actor, event.req)) return false;
  g.decisions.push({
    id: g.nextId++,
    kind: '外交',
    eventId: event.id,
    step: 0,
    expires: g.turn + 7,
    rivalId: rival.id,
  });
  rival.invitationUntil = g.turn + 36;
  log(g, '江湖', `${rival.name}来书邀本派结盟，可在「奇遇与门务」答复。`, undefined, true);
  return true;
}

export function expireDecisions(g: GameState) {
  g.decisions = g.decisions.filter((p) => {
    const canAnswer = p.kind !== '外交' || !allianceBlock(g.rivals.find((r) => r.id === p.rivalId));
    if (g.turn < p.expires && decisionActor(g, p)?.alive && canAnswer) return true;
    log(g, '奇遇', `「${decisionStep(p)?.title ?? p.eventId}」已过时机。`);
    return false;
  });
}

function resolveOutcome(g: GameState, d: Disciple, out: DecisionOutcome, kind: '奇遇' | '山门') {
  const changes = applyOut(g, d, out, 1, kind === '奇遇' ? 'quest' : 'sectEvent');
  if (out.manual) {
    const name = skillDef(g, out.manual).name;
    if (g.library.includes(out.manual)) changes.push(`藏经阁已收录《${name}》`);
    else if (g.library.length >= libraryCap(g)) {
      // 固定剧情奖励跨过藏经阁上限，以免玩家选择后失去唯一奖励。
      g.library.push(out.manual);
      changes.push(`取得《${name}》，藏经阁暂时超额收录`);
    } else {
      g.library.push(out.manual);
      changes.push(`取得《${name}》`);
    }
  }
  if (out.grainPriceMonths) {
    g.grainScarcityUntil = Math.max(g.grainScarcityUntil, g.turn + out.grainPriceMonths * 3);
    changes.push(`粮价上涨，持续 ${out.grainPriceMonths} 个月`);
  }
  if (out.sectInjury) {
    const affected = alive(g).filter((o) => !o.expedition);
    for (const o of affected) o.injury = clamp(o.injury + out.sectInjury, 0, 100);
    changes.push(`在山弟子 ${affected.length} 人染病，伤势 +${out.sectInjury}`);
  }
  return changes;
}

export function chooseDecision(g: GameState, id: number, optionIndex: number) {
  if (g.retreat) return '×掌门正在闭关';
  const p = g.decisions.find((event) => event.id === id);
  if (!p) return '×无此待决事件';
  const blocked = decisionBlock(g, p);
  if (blocked) return '×' + blocked;
  const step = decisionStep(p)!;
  const option = step.options[optionIndex];
  if (!option) return '×无此选项';
  if (p.kind === '外交') {
    const rival = g.rivals.find((r) => r.id === p.rivalId)!;
    if (option.out.alliance === true) return formAlliance(g, rival);
    if (option.out.alliance !== false) return '×无此外交选项';
    g.decisions = g.decisions.filter((event) => event !== p);
    const text = `已婉拒${rival.name}的结盟来书。`;
    log(g, '江湖', text, [option.text]);
    return text;
  }
  const d = decisionActor(g, p)!;
  const quest = p.kind === '奇遇' ? QUESTS.find((q) => q.id === p.eventId) : undefined;
  const changes = resolveOutcome(g, d, option.out, p.kind);
  if (option.out.deathRisk && chance(g, option.out.deathRisk)) {
    die(g, d, `在「${step.title}」中罹难`);
    changes.push(`${d.name}罹难`);
  }
  if (p.kind === '奇遇' && option.next !== undefined && d.alive) {
    p.step = option.next;
    p.expires = g.turn + quest!.expires;
    changes.push(`后续：${decisionStep(p)!.title}`);
  } else {
    g.decisions = g.decisions.filter((event) => event !== p);
    if (quest && !quest.personal) g.completedQuests.push(p.eventId);
  }
  const text = `${d.name} · ${step.title} · ${option.label}`;
  log(g, '奇遇', text, [option.text, ...changes], true);
  addHistory(g, d, `${step.title}：${option.label}`);
  const goal = aspirationDef(d)?.goal;
  if (d.alive && quest?.personal && goal?.kind === 'quest' && goal.questId === quest.id) {
    if (option.fulfillsAspiration) creditAspiration(g, d, 1);
    else if (option.next !== undefined) creditAspiration(g, d, option.next / quest.steps.length);
  }
  return `${option.text}${changes.length ? '（' + changes.join('，') + '）' : ''}`;
}
