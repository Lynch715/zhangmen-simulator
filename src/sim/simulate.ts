/// <reference types="node" />

// 无界面批量模拟：npm run sim -- [年数] [种子]
// 用简单 AI 策略自动经营，输出数值统计，用于调平衡。
import { readFileSync } from 'node:fs';
import { aspirationDef } from '../engine/aspirations';
import { DATA_TABLES, installBaseData } from '../engine/gameData';
import { BALANCE, REALMS, BUILDING_IDS } from '../data/core';
import { buildingCost, wageFor } from '../engine/economy';
import { ITEM_MAP } from '../data/items';
import { QUESTS } from '../data/quests';
import { skillDef } from '../engine/skillCatalog';
import { REGIONS } from '../data/world';
import { chooseDecision, decisionBlock, decisionStep } from '../engine/decisions';
import { createSkill, creationBlock, creationCandidates, creationCost } from '../engine/creation';
import { ledgerReport, RESOURCE_KEYS } from '../engine/ledger';
import { preside, startRetreat } from '../engine/leadership';
import { assignMaster } from '../engine/relations';
import { canDeclareWar, declareWar, demandManual, warTeam } from '../engine/war';
import { canLearn, powerScore } from '../engine/disciple';
import {
  buyGrain,
  buyItem,
  buySkill,
  chooseAlchemy,
  newGame,
  recruit,
  sellRes,
  setRank,
  toggleEntrant,
  upgradeBuilding,
} from '../engine/game';
import { advanceTurn, applyItem } from '../engine/turn';
import { alive, auctionOpen, capacity, heroRanking, marketPrice, sectRanking } from '../engine/world';
import { pick, rand } from '../engine/rng';
import type { GameState } from '../engine/types';

const files = Object.keys(DATA_TABLES).map((name) => [
  name,
  JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url), 'utf8')),
]);
installBaseData(Object.fromEntries(files));
const years = Number(process.argv[2] ?? 10);
const seed = Number(process.argv[3] ?? 12345);
const g: GameState = newGame('青云门', '', '正', seed);
const buildingPlan = [
  ['农田', 4],
  ['坊市', 6],
  ['正殿', 4],
  ['练武场', 5],
  ['藏经阁', 6],
  ['丹房', 4],
  ['演武堂', 6],
  ['护山大阵', 3],
  ['铁匠铺', 2],
  ['药圃', 1],
] as const;
console.log(`开派实力排名 ${sectRanking(g).findIndex((s) => s.player) + 1}`);

function ai(g: GameState) {
  if (g.retreat) return;
  for (const p of [...g.decisions]) {
    if (decisionBlock(g, p)) continue;
    const step = decisionStep(p)!;
    if (p.kind === '外交') {
      chooseDecision(
        g,
        p.id,
        step.options.findIndex((option) => option.out.alliance === true),
      );
      continue;
    }
    const first = step.options[0].out;
    const chooseSafe = first.deathRisk && (g.disciples.find((d) => d.id === p.discipleId)?.injury ?? 0) > 48;
    chooseDecision(g, p.id, chooseSafe ? 1 : 0);
  }
  const ds = alive(g);
  if (g.turn >= 36 * 10 && g.turn % 3 === 0 && !Object.keys(g.authoredSkills).length && !creationBlock(g)) {
    const choice = creationCandidates(g)
      .flatMap(({ author, sources }) => sources.map((source) => ({ author, source, cost: creationCost(source.grade) })))
      .find(({ author, cost }) => g.res.silver >= cost.silver + 2500 && author.cultivation >= cost.cultivation + 200);
    if (choice) {
      createSkill(g, { authorId: choice.author.id, sourceId: choice.source.id, name: '青云会心诀', style: '传习' });
    }
  }
  // 招徒：挑资质好的
  const cands = g.candidates
    .map((c, i) => ({ c, i, v: Object.values(c.view).reduce((s, r) => s + r[0] + r[1], 0) }))
    .sort((a, b) => b.v - a.v);
  for (const x of cands)
    if (ds.length < capacity(g) && g.res.silver > x.c.cost + 300) {
      recruit(g, x.i);
      break;
    }
  // 建筑
  for (const [b, target] of buildingPlan) {
    const c = buildingCost(b, g.buildings[b]);
    if (
      g.buildings[b] < Math.min(BALANCE.maxBuildingLevel, target) &&
      g.res.silver > c.silver * 1.15 + 300 &&
      g.res.iron >= c.iron
    ) {
      upgradeBuilding(g, b);
      break;
    }
  }
  if (g.turn % 3 === 0 && g.buildings['丹房'] >= 3) {
    const recipe = g.buildings['丹房'] >= 4 && g.res.herbs > 250 ? 'yanshou' : 'yijin';
    if (g.alchemyRecipe !== recipe) chooseAlchemy(g, recipe);
  }
  const best = [...ds].sort((a, b) => powerScore(g, b) - powerScore(g, a));
  const champion = best[0];
  const matchesWeapon = (id: string) => {
    const weapon = ITEM_MAP[id].weapon;
    return weapon && champion.skills.some((s) => s.level > 0 && skillDef(g, s.id).type === weapon.type);
  };
  if (g.turn % 3 === 0) {
    if (g.res.herbs > 700 && g.res.silver < 1800) sellRes(g, 'herbs', 150);
    if (g.res.iron > 600 && g.res.silver < 6200) sellRes(g, 'iron', 80);
    const weapon = champion.weapon ? ITEM_MAP[champion.weapon].weapon!.atk : 0;
    const auctionIndex =
      auctionOpen(g) &&
      g.auction.items.findIndex(
        (id) =>
          matchesWeapon(id) &&
          ITEM_MAP[id].weapon!.atk > weapon &&
          g.res.silver > marketPrice(g, ITEM_MAP[id].price) + 2500,
      );
    if (auctionIndex !== false && auctionIndex >= 0) {
      const id = g.auction.items[auctionIndex];
      if (!buyItem(g, auctionIndex, true).startsWith('×')) applyItem(g, champion, id);
    } else {
      const index = g.market.items.findIndex(
        (id) => matchesWeapon(id) && ITEM_MAP[id].weapon!.atk > weapon && g.res.silver > ITEM_MAP[id].price + 450,
      );
      if (index >= 0) {
        const id = g.market.items[index];
        if (!buyItem(g, index).startsWith('×')) applyItem(g, champion, id);
      }
    }
    const manual = g.market.skills.find((id) => skillDef(g, id).grade >= 3 && !g.library.includes(id));
    if (manual && g.res.silver > 6500) buySkill(g, manual);
    if (champion.attrs.gengu < 80 && g.items.yijin > 0) applyItem(g, champion, 'yijin');
    if (champion.lifespan - champion.age <= 8 && g.items.yanshou > 0) applyItem(g, champion, 'yanshou');
  }
  // 晋升
  for (const d of ds) {
    if (d.rank === '外门' && d.realm >= 1) setRank(g, d.id, '内门');
    if (d.rank === '内门' && d.realm >= 2) setRank(g, d.id, '亲传');
    const goal = d.aspiration?.status === 'active' ? aspirationDef(d)?.goal : undefined;
    if (goal?.kind === 'rank' && goal.rank === '长老' && d.rank === '亲传' && d.realm >= 3 && g.res.silver > 3500)
      setRank(g, d.id, '长老');
  }
  if (g.turn % 3 === 0) {
    for (const student of ds.filter((d) => d.realm < 3 && d.rank !== '掌门' && !d.masterId)) {
      const master = best.find(
        (d) =>
          d !== student &&
          d.realm > student.realm &&
          (d.rank === '亲传' || d.rank === '长老') &&
          ds.filter((s) => s.masterId === d.id).length < 3,
      );
      if (master) assignMaster(g, student.id, master.id);
    }
  }
  // 差事
  const needGrain = g.res.grain < ds.length * 15;
  if (g.res.grain < ds.length * 3 && g.res.silver > 1400) buyGrain(g, 50);
  const needSilver = g.res.silver < 650 + g.turn * 6;
  let farmers = 0,
    traders = 0,
    miners = 0;
  const prepare = g.turn % 36 >= BALANCE.tournamentTurn - 3 && g.turn % 36 <= BALANCE.tournamentTurn;
  if (g.turn % 36 === BALANCE.tournamentTurn - 3) {
    g.tournamentEntrants = [];
    for (const d of best.filter((d) => !d.expedition).slice(0, 2)) toggleEntrant(g, d.id);
  }
  for (const d of [...ds].sort((a, b) => a.realm - b.realm)) {
    if (d.expedition) continue;
    if (prepare && g.tournamentEntrants.includes(d.id)) {
      if (d.injury >= 20 && g.items.jinchuang > 0) applyItem(g, d, 'jinchuang');
      d.task = { kind: d.injury > 0 || d.stamina < 50 ? '休养' : '修炼' };
      continue;
    }
    if (d.injury > 40) {
      d.task = { kind: '休养' };
      if (g.items['huichun'] > 0) applyItem(g, d, 'huichun');
      else if (g.items['jinchuang'] > 0) applyItem(g, d, 'jinchuang');
      continue;
    }
    if (d.stamina < 25) {
      d.task = { kind: '休养' };
      continue;
    }
    if (needGrain && farmers < 2 && d.rank !== '掌门') {
      d.task = { kind: '农耕' };
      farmers++;
      continue;
    }
    if (needSilver && traders < 2 && d.rank !== '掌门') {
      d.task = { kind: '经营' };
      traders++;
      continue;
    }
    if (g.res.iron < 180 && miners < 1 && g.turn > 36 && d.realm < 2 && d.rank !== '掌门') {
      d.task = { kind: '采矿' };
      miners++;
      continue;
    }
    if (d.cultivation >= (REALMS[d.realm].need ?? Infinity) * 0.9 && g.items['pojing'] > 0) applyItem(g, d, 'pojing');
    if (g.items['peiyuan'] > 0 && d.realm >= 1) applyItem(g, d, 'peiyuan');
    // 研习可学的最好武学
    const learnable = g.library
      .map((id) => skillDef(g, id))
      .filter((s) => !canLearn(d, s))
      .sort((a, b) => b.grade - a.grade);
    const goal = d.aspiration?.status === 'active' ? aspirationDef(d)?.goal : undefined;
    const wanted =
      goal?.kind === 'skill'
        ? learnable
            .filter((s) => s.type === goal.type)
            .sort((a, b) => {
              const fraction = (id: string, maxLevel: number) => {
                const learned = d.skills.find((s) => s.id === id);
                return ((learned?.level ?? 0) + (learned?.progress ?? 0) / 100) / maxLevel;
              };
              return fraction(b.id, b.maxLevel) - fraction(a.id, a.maxLevel) || a.difficulty - b.difficulty;
            })[0]
        : undefined;
    const r = rand(g);
    if (r < 0.12 && d.injury < 10) {
      const reg = REGIONS.filter((x) => x.danger <= d.realm + 1);
      const personalRegion = goal?.kind === 'quest' && QUESTS.find((q) => q.id === goal.questId)?.steps[0].req?.region;
      d.task = { kind: '历练', regionId: personalRegion || pick(g, reg).id };
    } else if (r < (best.slice(0, 5).includes(d) ? 0.46 : 0.72) && learnable.length)
      d.task = { kind: '研习', skillId: wanted?.id ?? pick(g, learnable.slice(0, 3)).id };
    else d.task = { kind: '修炼' };
  }
  if (g.turn % 36 === 28 && g.turn > 108) {
    const sumPower = (members: typeof ds) => warTeam(g, members).reduce((s, d) => s + powerScore(g, d), 0);
    const war = g.rivals.find((r) => !canDeclareWar(g, r) && sumPower(ds) > sumPower(r.members) * 1.42);
    if (war) {
      declareWar(g, war.id);
      const last = g.wars.at(-1);
      const book = last?.concessions.find((id) => !g.library.includes(id));
      if (last && book) demandManual(g, last.id, book);
    }
  }
  if (g.turn % 72 === 9 && g.res.silver > 800 && g.res.grain > ds.length * 10) startRetreat(g);
  else if (g.turn % 36 === 0 && ds.some((d) => d.mood < 48)) preside(g);
}

const t0 = Date.now();
for (let y = 0; y < years; y++) {
  for (let t = 0; t < 36; t++) {
    const month = g.ledger.at(-1)!;
    ai(g);
    advanceTurn(g);
    const closing = g.ledger.at(-1) === month ? g.res : g.ledger.at(-1)!.opening;
    for (const key of RESOURCE_KEYS)
      if (ledgerReport(month, key).closing !== closing[key])
        throw new Error(`第 ${g.turn} 旬的资源账本未对平（${key}）`);
    if (g.gameOver) break;
  }
  const ds = alive(g);
  const realms = REALMS.map((r, i) => `${r.name}${ds.filter((d) => d.realm === i).length}`)
    .filter((_, i) => ds.some((d) => d.realm === i))
    .join(' ');
  const sr = sectRanking(g).findIndex((s) => s.player) + 1;
  const last = g.tournaments.at(-1);
  console.log(
    `Y${y + 1}: 弟子${ds.length} [${realms}] 银${g.res.silver} 粮${g.res.grain} 药${g.res.herbs} 铁${g.res.iron} 声望${g.fame} 正邪${g.align} 秘籍${g.library.length} 实力排名${sr} 大会:${last?.playerBest}(冠军${last?.champion}/${last?.championSect})`,
  );
  if (g.gameOver) {
    console.log('GAME OVER', g.gameOver);
    break;
  }
}
console.log('stats', g.stats, 'buildings', BUILDING_IDS.map((b) => b + g.buildings[b]).join(' '));
console.log(
  '志向结算',
  Object.fromEntries(
    ['active', 'fulfilled', 'expired'].map((status) => [
      status,
      g.disciples.filter((d) => d.aspiration?.status === status).length,
    ]),
  ),
);
console.log('高手榜:');
for (const h of heroRanking(g, 12))
  console.log(`  ${h.d.name} ${h.sect} ${REALMS[h.d.realm].name} 战力${h.power} 年龄${h.d.age}`);
console.log('本派:');
for (const d of alive(g))
  console.log(
    `  ${d.name} ${d.rank} ${REALMS[d.realm].name} 修为${Math.round(d.cultivation)} 战力${powerScore(g, d)} 忠${Math.round(d.loyalty)} 武学:${d.skills.map((s) => skillDef(g, s.id).name + s.level).join(',')} 月钱${wageFor(d.rank, d.realm)}`,
  );
console.log(
  '新系统',
  '关系',
  g.relations.length,
  '战事',
  g.wars.length,
  '奇遇完成',
  g.completedQuests.length,
  '盟友',
  g.rivals.filter((r) => r.allied).length,
  '自创武学',
  Object.keys(g.authoredSkills).length,
);
console.log('log entries', g.log.length, 'json KB', Math.round(JSON.stringify(g).length / 1024), 'ms', Date.now() - t0);
