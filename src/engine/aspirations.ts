import { ASPIRATIONS, ASPIRATION_RANK_REALM, ASPIRATION_RULES, type AspirationDef } from '../data/aspirations';
import { RANKS, REALMS } from '../data/core';
import { QUESTS } from '../data/quests';
import { TRAIT_MAP } from '../data/traits';
import { REGION_MAP } from '../data/world';
import { addHistory, canLearn } from './disciple';
import { leaveSect } from './relations';
import { chance, clamp, keyedRng, weighted } from './rng';
import { skillDef } from './skillCatalog';
import type { Disciple, GameState, RivalSect, SkillDef, SkillType } from './types';
import { alive, log } from './world';

const rules = ASPIRATION_RULES;

export function aspirationDef(d: Disciple) {
  return ASPIRATIONS.find((def) => def.id === d.aspiration?.id);
}

function realmProgress(d: Disciple, target: number) {
  if (d.realm >= target) return 1;
  const need = REALMS[d.realm].need!;
  return (d.realm + clamp(d.cultivation / need, 0, 0.99)) / target;
}

function bestStudy(g: GameState, d: Disciple, type: SkillType, lookup: SkillLookup) {
  let best: { skill: SkillDef; level: number; progress: number } | undefined;
  for (const s of d.skills) {
    const skill = lookup(g, s.id);
    if (skill?.type !== type) continue;
    const progress = s.level >= skill.maxLevel ? 1 : (s.level + clamp(s.progress / 100, 0, 0.99)) / skill.maxLevel;
    if (!best || progress > best.progress) best = { skill, level: s.level, progress };
  }
  return best;
}

type SkillLookup = (g: GameState, id: string) => SkillDef | undefined;

function currentProgress(g: GameState, d: Disciple, def: AspirationDef, lookup: SkillLookup = skillDef) {
  const goal = def.goal;
  switch (goal.kind) {
    case 'realm':
      return realmProgress(d, goal.level);
    case 'rank':
      return RANKS[d.rank].order <= RANKS[goal.rank].order
        ? 1
        : realmProgress(d, ASPIRATION_RANK_REALM[goal.rank]) * 0.9;
    case 'skill':
      return bestStudy(g, d, goal.type, lookup)?.progress ?? 0;
    case 'wins':
      return clamp((d.wins - (d.aspiration?.winsAtStart ?? d.wins)) / goal.count, 0, 1);
    default:
      return d.aspiration?.progress ?? 0;
  }
}

export function assignAspiration(
  g: GameState,
  d: Disciple,
  pool = ASPIRATIONS,
  lookup: SkillLookup = skillDef,
  announce = true,
) {
  if (!d.alive || d.aspiration) return;
  const eligible = pool.filter((def) => {
    const goal = def.goal;
    if (currentProgress(g, d, def, lookup) >= 1) return false;
    if (goal.kind === 'revenge' && d.rank === '掌门') return false;
    if (goal.kind !== 'skill') return true;
    return g.library.some((id) => {
      const skill = lookup(g, id);
      return skill?.type === goal.type && !canLearn(d, skill);
    });
  });
  if (!eligible.length) return;
  const def = weighted(keyedRng(g.seed, `${d.id}/志向`), eligible, (def) => {
    const matchingTraits = d.traits.filter((trait) => def.traits.includes(trait)).length;
    return def.weight * ((d.attrs[def.attribute] + 30) / 80) * (1 + matchingTraits * 0.8);
  });
  const progress = currentProgress(g, d, def, lookup);
  d.aspiration = {
    id: def.id,
    start: g.turn,
    ...(def.years ? { deadline: g.turn + def.years * 36 } : {}),
    status: 'active',
    progress,
    baseline: progress,
    ...(def.goal.kind === 'wins' ? { winsAtStart: d.wins } : {}),
  };
  if (announce) log(g, '人事', `${d.name}立志「${def.title}」。`);
}

export function aspirationView(g: GameState, d: Disciple) {
  const a = d.aspiration;
  const def = aspirationDef(d);
  if (!a || !def) return;
  const progress = a.status === 'active' ? Math.max(a.progress, currentProgress(g, d, def)) : a.progress;
  const remaining = a.deadline === undefined ? undefined : Math.max(0, a.deadline - g.turn);
  const rival = a.rivalId && g.rivals.find((r) => r.id === a.rivalId);
  let detail: string | undefined;
  const goal = def.goal;
  if (goal.kind === 'skill') {
    const best = bestStudy(g, d, goal.type, skillDef);
    detail = best
      ? `最接近目标的是《${best.skill.name}》 · ${best.level} / ${best.skill.maxLevel} 层`
      : `安排研习一门${goal.type}`;
  }
  if (goal.kind === 'rank') {
    const required = ASPIRATION_RANK_REALM[goal.rank];
    detail = d.realm < required ? `晋升须达到${REALMS[required].name}` : `境界已达要求，可调整身份为${goal.rank}`;
  }
  if (goal.kind === 'revenge') detail = rival ? `亲自出战并击败${rival.name}` : '师父在门派战阵亡后方有复仇目标';
  if (goal.kind === 'quest') {
    const pending = g.decisions.find((p) => p.discipleId === d.id && p.eventId === goal.questId);
    const quest = QUESTS.find((q) => q.id === goal.questId);
    const region = quest?.steps[0]?.req?.region;
    detail = pending
      ? `奇遇待决 · ${quest?.steps[pending.step]?.title}`
      : region
        ? `前往${REGION_MAP[region]?.name}历练寻访`
        : '历练时寻访';
  }
  if (goal.kind === 'wins')
    detail = `立志以来获胜 ${Math.max(0, d.wins - (a.winsAtStart ?? d.wins))} / ${goal.count} 场`;
  return { ...a, def, progress, remaining, detail };
}

function changeTrait(g: GameState, d: Disciple, def: AspirationDef) {
  const trait = TRAIT_MAP[def.rewardTrait];
  if (!trait || d.traits.includes(trait.name) || !chance(keyedRng(g.seed, `${d.id}/性情`), rules.traitChance))
    return '';
  const conflicting = d.traits.filter(
    (name) => trait.exclusive?.includes(name) || TRAIT_MAP[name]?.exclusive?.includes(trait.name),
  );
  if (conflicting.length > 1) return '';
  const index = conflicting.length ? d.traits.indexOf(conflicting[0]) : -1;
  const replace = index >= 0 ? index : d.traits.length >= 2 ? 1 : d.traits.length;
  const old = d.traits[replace];
  d.traits[replace] = trait.name;
  return old ? `性格由${old}转为${trait.name}` : `性格新增${trait.name}`;
}

function adjust(d: Disciple, key: 'mood' | 'loyalty', amount: number) {
  const before = d[key];
  d[key] = clamp(before + amount, 0, 100);
  const delta = Math.round((d[key] - before) * 100) / 100;
  return `${key === 'mood' ? '心情' : '忠诚'} ${delta > 0 ? '+' : ''}${delta}`;
}

export function settleAspiration(g: GameState, d: Disciple, at = g.turn) {
  const a = d.aspiration;
  const def = aspirationDef(d);
  if (!d.alive || !a || a.status !== 'active' || !def) return;
  a.progress = Math.max(a.progress, currentProgress(g, d, def));
  if (a.progress >= 1 && (a.deadline === undefined || at <= a.deadline)) {
    a.status = 'fulfilled';
    const text = `达成志向「${def.title}」`;
    const detail = [adjust(d, 'loyalty', rules.rewardLoyalty), adjust(d, 'mood', rules.rewardMood)];
    const trait = changeTrait(g, d, def);
    if (trait) detail.push(trait);
    addHistory(g, d, [text, trait].filter(Boolean).join('，'));
    log(g, '人事', d.name + text, detail, true);
    return;
  }
  if (a.deadline === undefined) return;
  if (at >= a.deadline) {
    a.status = 'expired';
    const text = `志向「${def.title}」逾期未成`;
    addHistory(g, d, text);
    log(g, '人事', d.name + text, [adjust(d, 'loyalty', -rules.expiredLoyalty)], true);
    if (
      d.rank !== '掌门' &&
      !d.expedition &&
      d.loyalty < rules.leaveBelow &&
      chance(keyedRng(g.seed, `${d.id}/出走`), rules.leaveChance)
    )
      leaveSect(g, d, `${d.name}志愿已负，留书出走！`);
    return;
  }
  if (at >= a.start + Math.ceil((a.deadline - a.start) / 2)) {
    a.halfway ??= a.progress > a.baseline ? 'advanced' : 'stalled';
    if (at > g.turn && at % 3 === 0 && a.halfway === 'stalled' && a.progress <= a.baseline)
      log(g, '人事', `${d.name}为志向「${def.title}」迟无进展忧心。`, [adjust(d, 'mood', -rules.stalledMood)]);
  }
}

export function creditAspiration(g: GameState, d: Disciple, progress: number) {
  const a = d.aspiration;
  if (a?.status !== 'active') return;
  a.progress = Math.max(a.progress, progress);
  settleAspiration(g, d);
}

export function avengeMaster(g: GameState, master: Disciple, rival: RivalSect) {
  for (const d of alive(g)) {
    const a = d.aspiration;
    if (d.masterId !== master.id || a?.status !== 'active' || a.rivalId || aspirationDef(d)?.goal.kind !== 'revenge')
      continue;
    a.rivalId = rival.id;
    a.progress = 0.5;
    log(g, '人事', `${d.name}记下师父${master.name}战死之仇，誓要击败${rival.name}。`, undefined, true);
  }
}
