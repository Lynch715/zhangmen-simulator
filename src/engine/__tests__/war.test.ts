import { expect, it } from 'vitest';
import { SKILL_MAP } from '../../data/skills';
import { SECTS } from '../../data/world';
import { toFighter } from '../combat';
import { newGame, recruit } from '../game';
import { canDeclareWar, considerRaid, declareWar, demandManual, warTeam } from '../war';
import { libraryCap } from '../world';

function matchup() {
  const g = newGame('青云门', '掌门', '正', 17);
  recruit(g, 0);
  const rival = g.rivals.find((r) => r.id === 'xingxiu')!;
  rival.relation = -60;
  return { g, rival };
}

function openings(detail: string[]) {
  return detail.flatMap((line, index) => {
    const match = /^(.+?)（气血(\d+) 内力(\d+)） 对阵 /.exec(line);
    return match ? [{ index, name: match[1], hp: Number(match[2]), neili: Number(match[3]) }] : [];
  });
}

it('守擂者下一场继承上一场剩余气血与内力', () => {
  const { g, rival } = matchup();
  for (const d of g.disciples) {
    d.realm = 3;
    d.skills = [{ id: 'dugu', level: 4, progress: 0 }];
  }
  for (const [i, d] of rival.members.entries()) {
    d.name = '对手' + i;
    d.realm = 2;
    d.skills = [{ id: 'heisha', level: 4, progress: 0 }];
  }
  declareWar(g, rival.id);
  const { detail } = g.wars[0];
  const [first, second] = openings(detail);
  expect(second.name).toBe(first.name);
  const firstRound = detail.slice(first.index + 1, second.index);
  const hit = firstRound.findLast(
    (line) => line.includes(`击中${first.name}，伤`) || line.includes(`正中要害，${first.name}，伤`),
  )!;
  const lastHp = Number(/（(\d+)\/\d+）$/.exec(hit)![1]);
  expect(second.hp).toBe(lastHp);
  expect(second.hp).toBeGreaterThan(0);
  expect(second.hp).toBeLessThan(first.hp);
  expect(second.neili).toBeLessThan(first.neili);
});

it.each([false, true])('护山大阵只提高守方登场气血（守山 %s）', (defending) => {
  const { g, rival } = matchup();
  g.buildings['护山大阵'] = 4;
  const baseHp = toFighter(g, warTeam(g, g.disciples)[0]).hp;
  g.rngState = 7;
  if (defending) considerRaid(g, rival);
  else declareWar(g, rival.id);
  expect(g.wars).toHaveLength(1);
  const war = g.wars[0];
  expect(war.defending).toBe(defending);
  expect(openings(war.detail)[0].hp).toBe(defending ? Math.round(baseHp * 1.2) : baseHp);
  expect(war.detail.some((line) => line.includes('护山大阵庇护'))).toBe(defending);
});

it.each(['本派', '敌派'])('%s不足五人时拒绝宣战并保留存档', (side) => {
  const { g, rival } = matchup();
  if (side === '本派') g.disciples.length = 4;
  else rival.members.length = 4;
  const before = structuredClone(g);
  expect(canDeclareWar(g, rival)).toBe('双方须各有五人可迎战');
  expect(declareWar(g, rival.id)).toBe('×双方须各有五人可迎战');
  expect(g).toEqual(before);
});

it('交战后进入七十二旬休战，期内不得再战', () => {
  const { g, rival } = matchup();
  declareWar(g, rival.id);
  expect(rival.warUntil).toBe(g.turn + 72);
  g.turn = rival.warUntil! - 1;
  expect(declareWar(g, rival.id)).toBe('×双方仍在休战');
  expect(g.wars).toHaveLength(1);
});

it('胜方藏经阁满时保留割让机会，腾出位置后只能领一册', () => {
  const { g, rival } = matchup();
  for (const d of g.disciples) {
    d.realm = 6;
    d.skills = [{ id: 'dugu', level: 9, progress: 0 }];
  }
  g.library = Object.keys(SKILL_MAP)
    .filter((id) => !rival.skills.includes(id))
    .slice(0, libraryCap(g));
  declareWar(g, rival.id);
  const war = g.wars[0];
  const [first, second] = war.concessions;
  expect(war.won).toBe(true);
  expect(war.concessions.length).toBeGreaterThanOrEqual(2);
  expect(demandManual(g, war.id, first)).toBe('×藏经阁已满');
  expect(war.claimedSkill).toBeUndefined();
  expect(g.library).not.toContain(first);
  g.library.pop();
  expect(demandManual(g, war.id, first)).toContain(SKILL_MAP[first].name);
  expect(g.library).toContain(first);
  expect(war.claimedSkill).toBe(first);
  expect(demandManual(g, war.id, second)).toBe('×无此可要求的秘籍');
  expect(g.library).not.toContain(second);
});

it('掌门在团战中阵亡后由存活的候任弟子继任', () => {
  const { g, rival } = matchup();
  const [oldLeader, , heir] = g.disciples;
  heir.loyalty = 99;
  for (const d of g.disciples) {
    d.realm = d === oldLeader ? 1 : 0;
    d.skills = [];
  }
  for (const d of rival.members) {
    d.realm = 6;
    d.skills = [{ id: 'dugu', level: 9, progress: 0 }];
  }
  g.rngState = 11;
  declareWar(g, rival.id);
  expect(g.graveyard).toContain(oldLeader);
  expect(g.stats.deaths).toBe(1);
  expect(g.wars[0].detail).toContain('青云门掌门战死。');
  const successor = g.disciples.find((d) => d.rank === '掌门');
  expect(successor).toBe(heir);
  expect(successor?.loyalty).toBe(100);
  expect(g.log.some((entry) => entry.text.includes(`${heir.name}继任掌门`))).toBe(true);
});

it('战败后对手夺走的秘籍只进入当局，不改写数据表和同进程的新档', () => {
  const opening = () => newGame('青云门', '掌门', '正', 17);
  const baseline = structuredClone(opening());
  const g = opening();
  recruit(g, 0);
  const rival = g.rivals.find((r) => r.id === 'riyue')!;
  const template = SECTS.find((r) => r.id === rival.id)!;
  const initialSkills = [...template.skills];
  rival.relation = -60;
  for (const d of g.disciples) {
    d.realm = 0;
    d.skills = [];
  }
  for (const d of rival.members) {
    d.realm = 6;
    d.skills = [{ id: 'dugu', level: 9, progress: 0 }];
  }
  declareWar(g, rival.id);
  const { won, lootSkill } = g.wars[0];
  expect(won).toBe(false);
  expect(lootSkill).toBeDefined();
  expect(initialSkills).not.toContain(lootSkill);
  expect(rival.skills).toContain(lootSkill);
  expect(g.library).not.toContain(lootSkill);
  expect(template.skills).toEqual(initialSkills);
  expect(opening()).toEqual(baseline);
});
