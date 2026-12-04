import { BALANCE } from '../data/core';
import { avengeMaster, creditAspiration } from './aspirations';
import { skillDef } from './skillCatalog';
import { fight, applyAftermath, toFighter } from './combat';
import { powerScore, turnLabel } from './disciple';
import { die } from './expedition';
import { adjustResource } from './ledger';
import { chance, clamp, pick } from './rng';
import type { Disciple, GameState, RivalSect, WarResult } from './types';
import { libraryCap, log } from './world';

const TEAM_SIZE = 5;
const WAR_TRUCE = 72;

export function warTeam(g: GameState, members: Disciple[]) {
  return members
    .filter((d) => d.alive && !d.expedition && d.injury < 80)
    .sort((a, b) => powerScore(g, b) - powerScore(g, a))
    .slice(0, TEAM_SIZE);
}

export function canDeclareWar(g: GameState, rival: RivalSect) {
  if (rival.relation > -60 || rival.allied) return '关系须降至 -60 且无盟约';
  if (g.turn < (rival.warUntil ?? 0)) return '双方仍在休战';
  if (
    warTeam(
      g,
      g.disciples.filter((d) => d.id !== g.retreat?.discipleId),
    ).length < TEAM_SIZE ||
    warTeam(g, rival.members).length < TEAM_SIZE
  )
    return '双方须各有五人可迎战';
  return '';
}

export function declareWar(g: GameState, rivalId: string) {
  const rival = g.rivals.find((r) => r.id === rivalId);
  if (!rival) return '×无此门派';
  const reason = canDeclareWar(g, rival);
  if (reason) return '×' + reason;
  return runWar(g, rival, false);
}

export function considerRaid(g: GameState, rival: RivalSect) {
  if (rival.align === '邪' && !canDeclareWar(g, rival) && chance(g, 0.16)) runWar(g, rival, true);
}

function runWar(g: GameState, rival: RivalSect, defending: boolean) {
  const a = warTeam(
      g,
      g.disciples.filter((d) => d.id !== g.retreat?.discipleId),
    ),
    b = warTeam(g, rival.members);
  const guard = defending ? 1 + (g.buildings['护山大阵'] * BALANCE.defensePerLevel) / 100 : 1;
  const playerFighters = a.map((d) => toFighter(g, d, guard));
  const rivalFighters = b.map((d) => toFighter(g, d));
  const avengers = a.filter((d) => d.aspiration?.rivalId === rival.id);
  const fought = new Set<string>();
  const detail = [
    `${defending ? rival.name + '来攻山' : g.sectName + '宣战'} · ${turnLabel(g.turn)}`,
    `${g.sectName}出战：${a.map((d) => d.name).join('、')}`,
    `${rival.name}出战：${b.map((d) => d.name).join('、')}`,
  ];
  if (guard > 1) detail.push(`护山大阵庇护本派，攻防与气血 +${g.buildings['护山大阵'] * BALANCE.defensePerLevel}%`);
  let i = 0,
    j = 0;
  while (i < TEAM_SIZE && j < TEAM_SIZE) {
    const d = a[i],
      enemy = b[j],
      A = playerFighters[i],
      B = rivalFighters[j];
    fought.add(d.id);
    const aStart = A.hp / A.maxHp,
      bStart = B.hp / B.maxHp;
    const result = fight(g, A, B, `${d.name} 对阵 ${enemy.name}`);
    detail.push(...result.log);
    applyAftermath(g, d, A, 1 - aStart + result.hpRatio[0], true);
    applyAftermath(g, enemy, B, 1 - bStart + result.hpRatio[1], true);
    if (result.winner === 0) {
      d.wins++;
      enemy.losses++;
      g.stats.battlesWon++;
      if (B.hp <= 0 && chance(g, 0.13)) {
        enemy.alive = false;
        detail.push(`${rival.name}${enemy.name}战死。`);
      }
      j++;
    } else {
      enemy.wins++;
      d.losses++;
      g.stats.battlesLost++;
      if (A.hp <= 0 && chance(g, 0.13)) {
        avengeMaster(g, d, rival);
        die(g, d, `与${rival.name}门派战中阵亡`);
        detail.push(`${g.sectName}${d.name}战死。`);
      }
      i++;
    }
    // 判负者离场。胜者的气血、内力由 Fighter 保留，继续守擂。
  }

  const won = j === TEAM_SIZE;
  const report: WarResult = {
    id: g.nextId++,
    turn: g.turn,
    rivalId: rival.id,
    rivalName: rival.name,
    defending,
    won,
    detail,
    concessions: [],
  };
  const rivalSilver = Math.round(rival.power * 18);
  if (won) {
    const fame = Math.round(150 + rival.power * 2);
    adjustResource(g, 'war', 'silver', rivalSilver);
    g.fame += fame;
    rival.fame = Math.max(0, rival.fame - fame);
    rival.power = Math.max(10, rival.power - 3);
    rival.warPenaltyUntil = g.turn + 36;
    detail.push(`本派缴得 ${rivalSilver} 两，声望 +${fame}。对方声望减少 ${fame}，势力 -3。`);
    const skills = rival.skills.filter((id) => !g.library.includes(id));
    if (skills.length && g.library.length < libraryCap(g)) {
      report.lootSkill = pick(g, skills);
      g.library.push(report.lootSkill);
      detail.push(`缴得抄本《${skillDef(g, report.lootSkill).name}》。`);
    }
    report.concessions = skills.filter((id) => id !== report.lootSkill);
  } else {
    const silver = Math.min(Math.round(g.res.silver * 0.15), rivalSilver);
    const fame = Math.min(g.fame, Math.round(200 + rival.power * 3));
    adjustResource(g, 'war', 'silver', -silver);
    g.fame -= fame;
    rival.fame += fame;
    g.warPenaltyUntil = Math.max(g.warPenaltyUntil, g.turn + 36);
    detail.push(`本派损失 ${silver} 两，声望 -${fame}，门派排行战力一年内下降 8%。`);
    const pool = g.library.filter((id) => skillDef(g, id).grade >= 2);
    if (pool.length) {
      report.lootSkill = pick(g, pool);
      g.library = g.library.filter((id) => id !== report.lootSkill);
      if (!rival.skills.includes(report.lootSkill)) rival.skills.push(report.lootSkill);
      detail.push(`《${skillDef(g, report.lootSkill).name}》被对方夺走。`);
    }
  }
  rival.relation = clamp(rival.relation - 10, -100, 100);
  rival.warUntil = g.turn + WAR_TRUCE;
  g.wars.push(report);
  const text = `${defending ? rival.name + '攻山' : '出战' + rival.name}：本派${won ? '获胜' : '落败'}。`;
  log(g, '战事', text, [...detail], true);
  if (won) for (const d of avengers) if (d.alive && fought.has(d.id)) creditAspiration(g, d, 1);
  return text;
}

export function demandManual(g: GameState, warId: number, skillId: string) {
  const report = g.wars.find((w) => w.id === warId);
  if (!report?.won || report.claimedSkill || !report.concessions.includes(skillId)) return '×无此可要求的秘籍';
  if (g.library.includes(skillId)) return '×已收录该秘籍';
  if (g.library.length >= libraryCap(g)) return '×藏经阁已满';
  report.claimedSkill = skillId;
  g.library.push(skillId);
  const text = `${report.rivalName}依战后约定割让《${skillDef(g, skillId).name}》抄本。`;
  report.detail.push(text);
  log(g, '战事', text, undefined, true);
  return text;
}
