// 无界面批量模拟：npm run sim -- [年数] [种子]
// 用简单 AI 策略自动经营，输出数值统计，用于调平衡。
import { REALMS, RANKS, buildingCost, BUILDING_IDS } from '../data/core';
import { SKILL_MAP } from '../data/skills';
import { REGIONS } from '../data/world';
import { canLearn, powerScore } from '../engine/disciple';
import { newGame, recruit, setRank, toggleEntrant, upgradeBuilding } from '../engine/game';
import { advanceTurn, useItem } from '../engine/turn';
import { alive, capacity, heroRanking, sectRanking } from '../engine/world';
import type { GameState } from '../engine/types';

declare const process: { argv: string[] };
const years = Number(process.argv[2] ?? 10);
const seed = Number(process.argv[3] ?? 12345);
const g: GameState = newGame('青云门', '', '正', seed);

function ai(g: GameState) {
  const ds = alive(g);
  // 招徒：挑资质好的
  const cands = g.candidates.map((c, i) => ({ c, i, v: Object.values(c.view).reduce((s, r) => s + r[0] + r[1], 0) })).sort((a, b) => b.v - a.v);
  for (const x of cands) if (ds.length < capacity(g) && g.res.silver > x.c.cost + 300) { recruit(g, x.i); break; }
  // 建筑
  for (const b of ['农田', '正殿', '练武场', '藏经阁', '坊市', '药圃', '丹房', '铁匠铺'] as const) {
    const c = buildingCost(b, g.buildings[b]);
    if (g.buildings[b] < 5 && g.res.silver > c.silver * 1.6 + 200 && g.res.iron >= c.iron) { upgradeBuilding(g, b); break; }
  }
  // 晋升
  for (const d of ds) {
    if (d.rank === '外门' && d.realm >= 1) setRank(g, d.id, '内门');
    if (d.rank === '内门' && d.realm >= 2) setRank(g, d.id, '亲传');
  }
  // 差事
  const needGrain = g.res.grain < ds.length * 15;
  const needSilver = g.res.silver < 200;
  let farmers = 0, traders = 0;
  for (const d of [...ds].sort((a, b) => a.realm - b.realm)) {
    if (d.expedition) continue;
    if (d.injury > 40) { d.task = { kind: '休养' }; if (g.items['huichun'] > 0) useItem(g, d, 'huichun'); else if (g.items['jinchuang'] > 0) useItem(g, d, 'jinchuang'); continue; }
    if (d.stamina < 25) { d.task = { kind: '休养' }; continue; }
    if (needGrain && farmers < 2 && d.rank !== '掌门') { d.task = { kind: '农耕' }; farmers++; continue; }
    if (needSilver && traders < 2 && d.rank !== '掌门') { d.task = { kind: '经营' }; traders++; continue; }
    if (d.cultivation >= REALMS[d.realm].need * 0.9 && g.items['pojing'] > 0) useItem(g, d, 'pojing');
    if (g.items['peiyuan'] > 0 && d.realm >= 1) useItem(g, d, 'peiyuan');
    // 研习可学的最好武学
    const learnable = g.library.map(id => SKILL_MAP[id]).filter(s => !canLearn(d, s)).sort((a, b) => b.grade - a.grade);
    const r = Math.random();
    if (r < 0.15 && d.injury < 10) {
      const reg = REGIONS.filter(x => x.danger <= d.realm + 1);
      d.task = { kind: '历练', regionId: reg[Math.floor(Math.random() * reg.length)].id };
    } else if (r < 0.55 && learnable.length) d.task = { kind: '研习', skillId: learnable[Math.floor(Math.random() * Math.min(3, learnable.length))].id };
    else d.task = { kind: '修炼' };
  }
  // 大会人选
  if (g.turn % 36 === 20) {
    g.tournamentEntrants = [];
    for (const d of [...ds].filter(d => d.rank !== '掌门').sort((a, b) => powerScore(b) - powerScore(a)).slice(0, 2)) toggleEntrant(g, d.id);
  }
}

const t0 = Date.now();
for (let y = 0; y < years; y++) {
  for (let t = 0; t < 36; t++) { ai(g); advanceTurn(g); if (g.gameOver) break; }
  const ds = alive(g);
  const realms = REALMS.map((r, i) => `${r.name}${ds.filter(d => d.realm === i).length}`).filter((_, i) => ds.some(d => d.realm === i)).join(' ');
  const sr = sectRanking(g).findIndex(s => s.player) + 1;
  const last = g.tournaments.at(-1);
  console.log(`Y${y + 1}: 弟子${ds.length} [${realms}] 银${g.res.silver} 粮${g.res.grain} 药${g.res.herbs} 铁${g.res.iron} 声望${g.fame} 正邪${g.align} 秘籍${g.library.length} 实力排名${sr} 大会:${last?.playerBest}(冠军${last?.champion}/${last?.championSect})`);
  if (g.gameOver) { console.log('GAME OVER', g.gameOver); break; }
}
console.log('stats', g.stats, 'buildings', BUILDING_IDS.map(b => b + g.buildings[b]).join(' '));
console.log('高手榜:');
for (const h of heroRanking(g, 12)) console.log(`  ${h.d.name} ${h.sect} ${REALMS[h.d.realm].name} 战力${h.power} 年龄${h.d.age}`);
console.log('本派:');
for (const d of alive(g)) console.log(`  ${d.name} ${d.rank} ${REALMS[d.realm].name} 修为${Math.round(d.cultivation)} 战力${powerScore(d)} 忠${Math.round(d.loyalty)} 武学:${d.skills.map(s => SKILL_MAP[s.id].name + s.level).join(',')} 月钱${RANKS[d.rank].wage}`);
console.log('log entries', g.log.length, 'json KB', Math.round(JSON.stringify(g).length / 1024), 'ms', Date.now() - t0);
