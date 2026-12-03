import { REALMS } from '../data/core';
import { breakthroughChance, canLearn, cultivateRate, learnRate, mainNeigong } from './disciple';
import { restInjury } from './economy';
import { skillDef } from './skillCatalog';
import type { Disciple, GameState, LearnedSkill, SkillDef, TaskKind } from './types';

interface Teacher {
  id: string;
  level: number;
  bonus: number;
}

export function trainingContext(members: Disciple[]) {
  const teachers = new Map<string, Teacher>();
  for (const d of members) {
    if (!d.alive || d.task.kind !== '传功' || !d.task.skillId || d.expedition || d.injury >= 80) continue;
    const skill = d.skills.find((s) => s.id === d.task.skillId);
    if (!skill) continue;
    const bonus = 0.3 + skill.level * 0.06 + d.attrs.wuxing / 200;
    const best = teachers.get(skill.id);
    if (!best || best.bonus < bonus) teachers.set(skill.id, { id: d.id, level: skill.level, bonus });
  }
  return { members, teachers };
}

type TrainingContext = ReturnType<typeof trainingContext>;
type PracticeSource = '研习' | '主修内功' | '传功' | '已学';
interface Practice {
  source: PracticeSource;
  def: SkillDef;
  learned?: LearnedSkill;
  block: string | null;
  gain: number;
  aid?: '师徒' | '传功';
}

const taskGains = { 农耕: 2, 经营: 1, 采药: 2, 采矿: 2, 传功: 5, 休养: 0, 历练: 0 } as const;

function forcedRest(d: Disciple) {
  if (d.task.kind === '休养') return null;
  if (d.injury >= 80) return '伤势过重，只能卧床休养。';
  if (d.stamina <= 5) return '体力透支，被迫休息。';
  return null;
}

function practicePlan(g: GameState, d: Disciple, kind: TaskKind, context: TrainingContext): Practice | undefined {
  if (kind === '修炼') {
    const learned = mainNeigong(d);
    if (!learned) return undefined;
    const def = skillDef(g, learned.id);
    const block = canLearn(d, def);
    return { source: '主修内功', def, learned, block, gain: block ? 0 : learnRate(g, d, def) * 0.3 };
  }
  if (kind !== '研习' || !d.task.skillId) return undefined;
  const def = skillDef(g, d.task.skillId);
  if (!def || !g.library.includes(def.id)) return undefined;
  const learned = d.skills.find((s) => s.id === def.id);
  const block = canLearn(d, def);
  if (block) return { source: '研习', def, learned, block, gain: 0 };
  const teacher = context.teachers.get(def.id);
  const master = context.members.find((m) => m.id === d.masterId && m.alive && !m.expedition && m.injury < 80);
  const mentorBonus = master?.skills.some((s) => s.id === def.id && s.level > 0) ? 0.4 : 0;
  const teacherBonus = teacher && teacher.id !== d.id && teacher.level > (learned?.level ?? 0) ? teacher.bonus : 0;
  const bonus = Math.max(mentorBonus, teacherBonus);
  const aid = bonus ? (mentorBonus >= teacherBonus ? '师徒' : '传功') : undefined;
  return { source: '研习', def, learned, block, gain: learnRate(g, d, def, bonus), aid };
}

/** 在山差事结算，同时供培养面板预览当前分派。 */
export function trainingPlan(g: GameState, d: Disciple, context: TrainingContext) {
  const rest = forcedRest(d);
  const kind = rest ? '休养' : d.task.kind;
  const practice = practicePlan(g, d, kind, context);
  let growth: number;
  if (kind === '修炼') growth = cultivateRate(g, d).value;
  else if (kind === '研习') growth = practice ? (practice.block ? 0 : 4) : 3;
  else growth = taskGains[kind];
  return { kind, rest, practice, growth };
}

export const retreatGrowth = (g: GameState, d: Disciple) => cultivateRate(g, d).value * 3;

function displayedPractice(g: GameState, d: Disciple, practice?: Practice): Practice | undefined {
  if (practice) return practice;
  const active = d.task.kind === '研习' || d.task.kind === '传功';
  const assigned = active && d.task.skillId ? skillDef(g, d.task.skillId) : undefined;
  if (assigned) {
    const source = d.task.kind === '传功' ? '传功' : '研习';
    const block = source === '研习' && !g.library.includes(assigned.id) ? '秘籍未收录' : null;
    return { source, def: assigned, learned: d.skills.find((s) => s.id === assigned.id), block, gain: 0 };
  }
  const main = mainNeigong(d);
  const learned = main ?? d.skills[0];
  if (!learned) return undefined;
  return { source: main ? '主修内功' : '已学', def: skillDef(g, learned.id), learned, block: null, gain: 0 };
}

function forecastBreakthrough(
  g: GameState,
  d: Disciple,
  growth: number | null,
  kind: TaskKind | undefined,
  retreating: boolean,
) {
  const chance = breakthroughChance(g, d);
  const need = REALMS[d.realm].need;
  if (chance === null || need === null) return { chance: null, status: '境界已满' };
  if (g.gameOver) return { chance, status: '本局已结束' };
  if (growth === null) return { chance, status: '历练中，待结算' };
  const injury = kind === '休养' ? restInjury(d, d.injury) : d.injury;
  if (injury - (retreating ? 0 : 2) > 50) return { chance, status: '伤势超 50' };
  const shortage = Math.ceil(need - (d.cultivation + growth));
  return { chance, status: shortage > 0 ? `下旬仍差 ${shortage} 修为` : '下旬可冲关' };
}

export function forecastTraining(g: GameState, d: Disciple, context: TrainingContext) {
  const retreating = g.retreat?.discipleId === d.id;
  const plan = g.gameOver || retreating || d.expedition ? undefined : trainingPlan(g, d, context);
  const traveling = !retreating && (!!d.expedition || plan?.kind === '历练');
  const growth = g.gameOver ? 0 : retreating ? retreatGrowth(g, d) : traveling ? null : (plan?.growth ?? 0);
  const practice = displayedPractice(g, d, plan?.practice);
  const level = practice?.learned?.level ?? 0;
  const progress = practice?.learned?.progress ?? 0;
  const skill = practice && {
    ...practice,
    level,
    progress: level >= practice.def.maxLevel ? 100 : progress,
    gain: Math.max(0, Math.min(practice.gain, (practice.def.maxLevel - level) * 100 - progress)),
  };
  const taskNote = g.gameOver
    ? '本局已结束'
    : retreating
      ? '闭关静修'
      : traveling
        ? '历练收益待结算'
        : (plan?.rest ?? (plan?.kind === '研习' && !plan.practice ? '未指定馆藏武学' : null));
  return { growth, skill, taskNote, breakthrough: forecastBreakthrough(g, d, growth, plan?.kind, retreating) };
}
