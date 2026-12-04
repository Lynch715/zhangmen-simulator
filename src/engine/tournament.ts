import { REALMS } from '../data/core';
import { aspirationDef, creditAspiration } from './aspirations';
import { addHistory, genDisciple, maxNeili, powerScore, yearLabel } from './disciple';
import { applyAftermath, fight, sparringFighter, toFighter } from './combat';
import { dropSkill } from './expedition';
import { adjustResource } from './ledger';
import { pick, randInt } from './rng';
import type { Disciple, GameState, TournamentResult } from './types';
import { alive, log } from './world';

interface Entrant {
  d: Disciple;
  sect: string;
  player: boolean;
}

const BRACKET_SIZE = 16;

export function runTournament(g: GameState) {
  const year = Math.floor(g.turn / 36) + 1;
  const entrants: Entrant[] = [];
  for (const id of [...new Set(g.tournamentEntrants)].slice(0, 2)) {
    const d = alive(g).find((x) => x.id === id);
    if (d && g.retreat?.discipleId !== d.id && !d.expedition && d.injury < 80)
      entrants.push({ d, sect: g.sectName, player: true });
  }
  // 先给有合格代表的每派留一席，再用余位邀请大派的第二名。
  const delegations = [...g.rivals]
    .sort((a, b) => b.power - a.power)
    .map((r) => ({
      r,
      members: r.members
        .filter((m) => m.alive && m.age < 46 && m.rank !== '掌门')
        .sort((a, b) => powerScore(g, b) - powerScore(g, a)),
    }))
    .filter(({ members }) => members.length > 0);
  let extras = BRACKET_SIZE - entrants.length - delegations.length;
  for (const { r, members } of delegations) {
    if (entrants.length === BRACKET_SIZE) break;
    entrants.push({ d: members[0], sect: r.name, player: false });
    if (extras > 0 && r.power >= 80 && members[1]) {
      entrants.push({ d: members[1], sect: r.name, player: false });
      extras--;
    }
  }
  while (entrants.length < BRACKET_SIZE) {
    const d = genDisciple(g, {
      quality: 50,
      realm: randInt(g, 1, 3),
      skills: [pick(g, ['kaibei', 'kuangfeng', 'qingfeng', 'mianzhang']), pick(g, ['hunyuan', 'chunyang']), 'caoshang'],
    });
    d.name = d.name + '（散人）';
    entrants.push({ d, sect: '江湖散人', player: false });
  }
  for (const e of entrants) e.d.neili = maxNeili(g, e.d);
  // 打乱
  for (let i = entrants.length - 1; i > 0; i--) {
    const j = randInt(g, 0, i);
    [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
  }

  const result: TournamentResult = { year, rounds: [], champion: '', championSect: '', playerBest: '未参赛' };
  const ROUND_NAMES = ['十六强', '八强', '半决赛', '决赛'];
  let cur = entrants;
  const placement = new Map<Disciple, number>(); // 止步轮次
  let r = 0;
  while (cur.length > 1) {
    const next: Entrant[] = [];
    const matches: TournamentResult['rounds'][number] = [];
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i],
        b = cur[i + 1];
      const A = a.player ? sparringFighter(g, a.d) : toFighter(g, a.d);
      const B = b.player ? sparringFighter(g, b.d) : toFighter(g, b.d);
      const res = fight(g, A, B, `武林大会${ROUND_NAMES[r]}：${a.d.name}（${a.sect}）vs ${b.d.name}（${b.sect}）`);
      const w = res.winner === 0 ? a : b,
        l = res.winner === 0 ? b : a;
      applyAftermath(g, a.d, A, res.hpRatio[0], false);
      applyAftermath(g, b.d, B, res.hpRatio[1], false);
      w.d.wins++;
      l.d.losses++;
      w.d.fame += 15 * (r + 1);
      placement.set(l.d, r);
      next.push(w);
      const keep = a.player || b.player || cur.length === 2;
      matches.push({
        a: a.d.name,
        b: b.d.name,
        aSect: a.sect,
        bSect: b.sect,
        aId: a.d.id,
        bId: b.d.id,
        winnerId: w.d.id,
        log: keep ? res.log : [],
      });
    }
    result.rounds.push(matches);
    cur = next;
    r++;
  }
  const champ = cur[0];
  placement.set(champ.d, 4);
  result.champion = champ.d.name;
  result.championId = champ.d.id;
  result.championSect = champ.sect;

  const PLACE = ['十六强', '八强', '四强', '亚军', '冠军'];
  const FAME = [20, 60, 150, 350, 800];
  const SILVER = [0, 100, 300, 600, 1200];
  let best = -1;
  const lines: string[] = [];
  for (const e of entrants.filter((e) => e.player)) {
    const p = placement.get(e.d)!;
    best = Math.max(best, p);
    g.fame += FAME[p];
    adjustResource(g, 'tournament', 'silver', SILVER[p]);
    e.d.fame += FAME[p];
    e.d.mood = Math.min(100, e.d.mood + (p >= 2 ? 20 : -5));
    addHistory(g, e.d, `武林大会${PLACE[p]}`);
    const goal = aspirationDef(e.d)?.goal;
    if (goal?.kind === 'tournament') creditAspiration(g, e.d, Math.min(1, (p + 1) / (goal.place === 8 ? 2 : 3)));
    lines.push(`${e.d.name}：${PLACE[p]}（声望+${FAME[p]} 银两+${SILVER[p]}）`);
  }
  if (best === 4) {
    const s = dropSkill(g, 4, 'tournament');
    lines.push(`盟主赏赐：${s}`);
  }
  // AI 门派声望
  for (const e of entrants.filter((e) => !e.player)) {
    const rv = g.rivals.find((x) => x.name === e.sect);
    if (rv) rv.fame += FAME[placement.get(e.d)!];
  }
  result.playerBest = best >= 0 ? PLACE[best] : '未参赛';
  g.tournaments.push(result);
  if (g.tournaments.length > 30) g.tournaments.shift();
  log(
    g,
    '大会',
    `${yearLabel(g.turn)}武林大会落幕！${champ.d.name}（${champ.sect}·${REALMS[champ.d.realm].name}）技压群雄，夺得魁首。本派最佳：${result.playerBest}`,
    lines,
    true,
  );
}
