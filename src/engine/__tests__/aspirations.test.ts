import { expect, it } from 'vitest';
import { ASPIRATIONS, ASPIRATION_RULES } from '../../data/aspirations';
import { REGION_MAP } from '../../data/world';
import { aspirationView, assignAspiration, avengeMaster, settleAspiration } from '../aspirations';
import { chooseDecision, offerQuest } from '../decisions';
import { applyOut, die } from '../expedition';
import { migrateSave, newGame, recruit, setRank } from '../game';
import { assignMaster } from '../relations';
import { chance, keyedRng } from '../rng';
import { runTournament } from '../tournament';
import type { Disciple } from '../types';
import { declareWar } from '../war';
import { validateMod } from '../gameData';

const start = () => newGame('青云门', '掌门', '正', 17);
const vow = (d: Disciple, id: string, deadline?: number) => {
  d.aspiration = { id, start: 0, deadline, status: 'active', baseline: 0, progress: 0 };
  return d.aspiration;
};

it('开派、招徒和历练纳徒都补发可行且可复现的志向，重复分配保持 RNG 和志向', () => {
  const g = start();
  expect(g.disciples.map((d) => d.aspiration)).toEqual(start().disciples.map((d) => d.aspiration));
  expect(g.disciples.every((d) => !!d.aspiration)).toBe(true);
  expect(g.candidates.every((c) => !c.disciple.aspiration)).toBe(true);
  g.buildings['正殿'] = 3;
  g.turn = 25;
  const newcomer = g.candidates[0].disciple;
  expect(recruit(g, 0)).toContain('拜入门下');
  expect(newcomer.aspiration?.start).toBe(25);
  applyOut(g, g.disciples[0], { recruit: true }, 1);
  expect(g.disciples.at(-1)?.aspiration?.start).toBe(25);
  const before = structuredClone(g);
  assignAspiration(g, newcomer);
  expect(g).toEqual(before);
});

it('已达到的目标不再分发，当前不能修习的武学也不作为研习目标', () => {
  const g = start();
  const d = g.disciples[1];
  delete d.aspiration;
  d.realm = 2;
  g.library = ['dugu'];
  const pool = ASPIRATIONS.filter((a) => ['reach-third', 'master-sword', 'reach-first'].includes(a.id));
  const before = g.rngState;
  assignAspiration(g, d, pool);
  expect(aspirationView(g, d)?.id).toBe('reach-first');
  expect(g.rngState).toBe(before);
});

it('临期晋升即时达成，奖励只发一次并记录实际数值', () => {
  const g = start();
  const d = g.disciples[1];
  const a = vow(d, 'rank-inner', 4);
  Object.assign(d, { realm: 1, mood: 30, loyalty: 30 });
  g.turn = 3;
  expect(setRank(g, d.id, '内门')).toContain('现为内门');
  expect([a.status, a.progress, d.mood, d.loyalty]).toEqual(['fulfilled', 1, 60, 60]);
  expect(d.history[0]).toContain('达成志向');
  expect(g.log.at(-1)?.detail).toEqual(expect.arrayContaining(['忠诚 +15', '心情 +20']));
  settleAspiration(g, d);
  expect([d.mood, d.loyalty]).toEqual([60, 60]);
});

it('研习志向按部分层数计进度，满层后达成并能改变一项性格', () => {
  const g = start();
  const d = g.disciples[1];
  const a = vow(d, 'master-sword');
  while (!chance(keyedRng(g.seed, `${d.id}/性情`), ASPIRATION_RULES.traitChance)) g.seed++;
  d.traits = ['好胜', '懒散'];
  d.skills = [{ id: 'qingfeng', level: 6, progress: 50 }];
  const rngBefore = g.rngState;
  expect(aspirationView(g, d)?.progress).toBeCloseTo(6.5 / 7);
  d.skills[0].level = 7;
  settleAspiration(g, d);
  expect(a.status).toBe('fulfilled');
  expect(d.traits).toEqual(['好胜', '勤奋']);
  expect(d.history[0]).toContain('性格由懒散转为勤奋');
  expect(g.rngState).toBe(rngBefore);
});

it('志向过半无进展只在月末扣心情，重新推进后停止，逾期一次扣忠诚', () => {
  const g = start();
  const d = g.disciples[1];
  const a = vow(d, 'reach-third', 12);
  Object.assign(d, { cultivation: 0, realm: 0, mood: 50, loyalty: 50 });
  g.turn = 5;
  settleAspiration(g, d, 6);
  expect([a.halfway, d.mood]).toEqual(['stalled', 48]);
  g.turn = 6;
  settleAspiration(g, d, 7);
  expect(d.mood).toBe(48);
  g.turn = 8;
  d.cultivation = 30;
  settleAspiration(g, d, 9);
  expect(a.progress).toBeCloseTo(0.15);
  expect(d.mood).toBe(48);
  g.turn = 11;
  settleAspiration(g, d, 12);
  expect([a.status, d.loyalty]).toEqual(['expired', 30]);
  settleAspiration(g, d, 13);
  expect(d.loyalty).toBe(30);
});

it('过期后低忠诚弟子可能离派，报名与师徒状态一并清理', () => {
  const g = start();
  const [, d, teacher] = g.disciples;
  const a = vow(d, 'reach-first', 12);
  while (!chance(keyedRng(g.seed, `${d.id}/出走`), ASPIRATION_RULES.leaveChance)) g.seed++;
  d.loyalty = 25;
  teacher.rank = '亲传';
  assignMaster(g, d.id, teacher.id);
  g.tournamentEntrants.push(d.id);
  g.turn = 12;
  settleAspiration(g, d);
  expect([a.status, d.alive, g.stats.deserted]).toEqual(['expired', false, 1]);
  expect(g.disciples).not.toContain(d);
  expect(g.tournamentEntrants).not.toContain(d.id);
  expect(g.relations).toEqual([]);
  expect(g.log.at(-1)?.text).toContain('留书出走');
});

it('不限期志向一直保留，大会名次按弟子 ID 的实战成绩计入', () => {
  const g = start();
  const [d, namesake] = g.disciples;
  namesake.name = d.name;
  const a = vow(d, 'tourney-four');
  const other = vow(namesake, 'tourney-eight');
  g.turn = 300;
  settleAspiration(g, d);
  expect(a.status).toBe('active');
  d.realm = 6;
  g.tournamentEntrants = [d.id];
  runTournament(g);
  expect(g.tournaments.at(-1)?.championId).toBe(d.id);
  expect(a.progress).toBe(1);
  expect(a.status).toBe('fulfilled');
  expect(other.progress).toBe(0);
});

it('记下师父战死的门派，弟子参战获胜后了却师仇', () => {
  const g = start();
  recruit(g, 0);
  g.buildings['正殿'] = 3;
  recruit(g, 0);
  const [, d, teacher] = g.disciples;
  const rival = g.rivals[0];
  const a = vow(d, 'avenge-master');
  teacher.rank = '亲传';
  assignMaster(g, d.id, teacher.id);
  avengeMaster(g, teacher, rival);
  die(g, teacher, '门派战中阵亡');
  expect(a).toMatchObject({ progress: 0.5, rivalId: rival.id });
  expect(d.masterId).toBeUndefined();
  for (const fighter of g.disciples) fighter.realm = fighter === d ? 6 : 0;
  d.skills = [{ id: 'dugu', level: 9, progress: 0 }];
  for (const fighter of rival.members) {
    fighter.realm = 0;
    fighter.skills = [];
  }
  rival.relation = -80;
  expect(declareWar(g, rival.id)).toContain('本派获胜');
  expect(a.status).toBe('fulfilled');
});

it('交手志向从立志时的胜场起算，新增胜场会停止停滞扣分', () => {
  const g = start();
  const d = g.disciples[1];
  d.wins = 10;
  delete d.aspiration;
  const def = ASPIRATIONS.find((a) => a.id === 'win-three')!;
  assignAspiration(g, d, [def]);
  expect(d.aspiration).toMatchObject({ baseline: 0, winsAtStart: 10 });
  g.turn = 143;
  settleAspiration(g, d, 144);
  expect(aspirationView(g, d)?.halfway).toBe('stalled');
  d.wins++;
  const mood = d.mood;
  g.turn = 146;
  settleAspiration(g, d, 147);
  expect(aspirationView(g, d)?.progress).toBeCloseTo(1 / 3);
  expect(d.mood).toBe(mood);
});

it('两名寻亲弟子各有自己的三步奇遇，只有相认结局达成', () => {
  const g = start();
  const [, d, other] = g.disciples;
  const a = vow(d, 'find-family');
  const otherVow = vow(other, 'find-family');
  expect(aspirationView(g, d)?.detail).toContain(REGION_MAP.zhongyuan.name);
  expect(offerQuest(g, d, 'zhongyuan')).toBe(true);
  expect(offerQuest(g, other, 'zhongyuan')).toBe(true);
  const [p, retry] = g.decisions;
  chooseDecision(g, retry.id, 1);
  expect(otherVow.progress).toBe(0);
  chooseDecision(g, p.id, 0);
  expect(a.progress).toBeCloseTo(1 / 3);
  chooseDecision(g, p.id, 1);
  expect(a.progress).toBeCloseTo(2 / 3);
  chooseDecision(g, p.id, 1);
  expect(a.status).toBe('fulfilled');
  expect(g.completedQuests).not.toContain('lost-family');
  expect(offerQuest(g, other, 'zhongyuan')).toBe(true);
});

it('志向存档保留已结算状态，数据校验拒绝无效奇遇引用与无效进度', () => {
  const g = start();
  const [d] = g.disciples;
  const a = vow(d, 'reach-second');
  settleAspiration(g, d);
  expect(migrateSave(JSON.parse(JSON.stringify(g)))?.disciples[0].aspiration).toEqual(a);
  const bad = structuredClone(g);
  bad.disciples[0].aspiration!.progress = 2;
  expect(migrateSave(bad)).toBeNull();
  expect(() =>
    validateMod({
      version: 1,
      tables: { aspirations: { ASPIRATIONS: [{ id: 'find-family', goal: { kind: 'quest', questId: 'sword-tomb' } }] } },
    }),
  ).toThrow(/找不到引用 sword-tomb/);
});
