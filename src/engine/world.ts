import { BALANCE, MONTHS, REALMS, SECT_TITLES } from '../data/core';
import { ITEMS } from '../data/items';
import { GRADE_NAMES, SKILLS } from '../data/skills';
import { skillDef } from './skillCatalog';
import { REGION_MAP, SECTS } from '../data/world';
import { aptitudeScore, genDisciple, maxNeili, powerScore, yearLabel } from './disciple';
import { offerAllianceInvitation } from './decisions';
import { adjustResource } from './ledger';
import { chance, clamp, pick, rand, randInt, weighted } from './rng';
import { considerRaid } from './war';
import type { Alignment, Candidate, Disciple, GameState, LogEntry, RivalSect } from './types';

const LOG_DETAIL_LIMIT = 300;

export function trimLogDetails(entries: LogEntry[]) {
  for (let i = 0; i < entries.length - LOG_DETAIL_LIMIT; i++) delete entries[i].detail;
}

export function playerAlign(g: GameState): Alignment {
  if (g.align > 25) return '正';
  if (g.align < -25) return '邪';
  return '中';
}

export function log(g: GameState, kind: LogEntry['kind'], text: string, detail?: string[], important = false) {
  g.log.push({ turn: g.turn, kind, text, detail, important });
  const expired = g.log.at(-LOG_DETAIL_LIMIT - 1);
  if (expired?.detail) delete expired.detail;
  if (g.log.length > 1500) g.log.splice(0, g.log.length - 1500);
}

export const capacity = (g: GameState) => 6 + g.buildings['正殿'] * 4;
export const libraryCap = (g: GameState) => 8 + g.buildings['藏经阁'] * 5;
export const alive = (g: GameState) => g.disciples.filter((d) => d.alive);
export const sectTitle = (fame: number) => [...SECT_TITLES].reverse().find((t) => fame >= t.fame)!.name;
export const leader = (g: GameState) => g.disciples.find((d) => d.rank === '掌门');

// ===== 招徒 =====
export function refreshCandidates(g: GameState) {
  const lv = g.buildings['正殿'];
  const n = clamp(2 + Math.floor(Math.sqrt(g.fame) / 15) + Math.floor(lv / 2) + randInt(g, -1, 1), 1, 7);
  const quality = 34 + Math.min(22, Math.sqrt(g.fame) / 4) + lv * 1.5;
  g.candidates = [];
  for (let i = 0; i < n; i++) g.candidates.push(makeCandidate(g, quality));
  log(g, '招徒', `山门外来了 ${n} 名拜师者。`);
}

export function makeCandidate(g: GameState, quality: number, free = false): Candidate {
  const d = genDisciple(g, { quality, age: [10, 22] });
  if (chance(g, 0.3))
    d.skills.push({
      id: pick(g, ['tuna', 'changquan', 'tantui', 'jichujian', 'feihuang']),
      level: randInt(g, 1, 2),
      progress: 0,
    });
  const zm = leader(g);
  const width = Math.round(clamp(32 - (zm?.attrs.wuxing ?? 40) / 3.5, 4, 30));
  const view = {} as Candidate['view'];
  for (const [k, v] of Object.entries(d.attrs)) {
    const lo = clamp(v - randInt(g, 0, width), 1, 100);
    view[k as keyof typeof view] = [lo, clamp(lo + width, 1, 100)];
  }
  const cost = free ? 0 : Math.round(20 + Math.pow(Math.max(0, aptitudeScore(d.attrs) - 180) / 10, 1.6) * 2);
  return { disciple: d, cost, view };
}

// ===== 坊市 =====
export function refreshMarket(g: GameState) {
  const lv = g.buildings['坊市'];
  g.market = { skills: [], items: [] };
  if (lv <= 0) return;
  const pool = SKILLS.filter((s) => s.grade <= Math.min(5, lv + 1) && !g.library.includes(s.id) && s.grade < 5);
  for (let i = 0; i < Math.min(pool.length, 1 + Math.floor(lv / 2)); i++) {
    const s = weighted(
      g,
      pool.filter((x) => !g.market.skills.includes(x.id)),
      (x) => 6 - x.grade,
    );
    if (s) g.market.skills.push(s.id);
  }
  const ipool = ITEMS.filter((i) => i.grade <= lv + 1 && i.grade < 5);
  for (let i = 0; i < 2 + lv; i++) g.market.items.push(pick(g, ipool).id);
}

export function auctionOpen(g: GameState) {
  return g.buildings['坊市'] > 0 && Math.floor((g.turn % 36) / 3) === BALANCE.auctionMonth;
}

export function refreshAuction(g: GameState) {
  const year = Math.floor(g.turn / 36) + 1;
  if (!auctionOpen(g) || g.auction.year === year) return;
  const rare = ITEMS.filter((i) => i.grade === 5);
  const first = rare.length ? pick(g, rare) : undefined;
  const rest = rare.filter((i) => i !== first);
  g.auction = { year, items: first ? [first.id] : [] };
  if (rest.length) g.auction.items.push(pick(g, rest).id);
  log(g, '经营', `${MONTHS[BALANCE.auctionMonth]}拍卖会开场，珍宝限量出让。`, undefined, true);
}

export const grainPrice = (g: GameState) => (g.turn < g.grainScarcityUntil ? 4 : 2);

export function marketPrice(g: GameState, price: number) {
  return Math.round(price * (1 - Math.min(0.3, Math.max(0, g.fame) / 100000)));
}

// ===== 江湖门派 =====
export function genRival(g: GameState, def: (typeof SECTS)[number]): RivalSect {
  const top = clamp(Math.floor(def.power / 19), 1, 5);
  const members: Disciple[] = [];
  const n = 5 + Math.floor(def.power / 20);
  for (let i = 0; i < n; i++) {
    const realm = clamp(top - Math.floor(i / 2) - (i ? 1 : 0), 0, 6);
    const sk = def.skills.filter(
      (id) => (skillDef(g, id).req?.realm ?? 0) <= realm && skillDef(g, id).grade <= realm + 2,
    );
    const d = genDisciple(g, {
      quality: 45 + def.power / 6,
      realm,
      sectId: def.id,
      age: [18 + realm * 6, 28 + realm * 9],
      skills: sk.length ? sk : ['tuna', 'changquan'],
    });
    d.rank = i === 0 ? '掌门' : i < 3 ? '长老' : '内门';
    members.push(d);
  }
  return {
    ...def,
    skills: [...def.skills],
    members,
    relation: def.align === '邪' ? -10 : 5,
    allied: false,
    cooldown: 0,
    invitationUntil: 0,
  };
}

export function sectPower(g: GameState, members: Disciple[]) {
  return members
    .filter((m) => m.alive)
    .map((d) => powerScore(g, d))
    .sort((a, b) => b - a)
    .slice(0, 5)
    .reduce((s, v) => s + v, 0);
}

export function monthlyWorld(g: GameState) {
  for (const r of g.rivals) {
    // 成员成长
    for (const m of r.members) {
      if (!m.alive) continue;
      m.neili = maxNeili(g, m);
      m.injury = Math.max(0, m.injury - 30);
      m.cultivation +=
        (10 + m.realm * 4) * 3 * (0.5 + r.power / 150) * (0.6 + rand(g) * 0.6) * (1 + m.attrs.wuxing / 200);
      if (m.realm < 6 && m.cultivation >= (REALMS[m.realm].need ?? Infinity) && chance(g, REALMS[m.realm].base * 0.6)) {
        m.cultivation -= REALMS[m.realm].need ?? 0;
        m.realm++;
        m.lifespan += REALMS[m.realm].life;
        if (m.realm >= 4) log(g, '江湖', `${r.name}${m.name}突破至【${REALMS[m.realm].name}】境界！`);
      }
      if (chance(g, 0.08)) {
        const s = pick(g, m.skills);
        if (s && s.level < skillDef(g, s.id).maxLevel) s.level++;
      }
    }
    r.fame = Math.round(r.fame + r.power * 0.4 + randInt(g, -20, 20));
    // 关系自然变化
    const alignment = playerAlign(g);
    if (r.align !== '中' && alignment !== '中') r.relation += r.align === alignment ? 0.5 : -0.8;
    r.relation = clamp(r.relation, -100, 100);
  }
  // 随机江湖事件
  if (chance(g, 0.35)) worldEvent(g);
}

function worldEvent(g: GameState) {
  const roll = rand(g);
  const r = pick(g, g.rivals);
  if (roll >= 0.8) {
    if (!offerAllianceInvitation(g, r)) considerRaid(g, r);
    return;
  }
  if (roll < 0.35) {
    const o = pick(
      g,
      g.rivals.filter((x) => x !== r),
    );
    if (r.align !== o.align || chance(g, 0.3)) {
      const pr = sectPower(g, r.members),
        po = sectPower(g, o.members);
      const win = rand(g) < pr / (pr + po);
      const [w, l] = win ? [r, o] : [o, r];
      w.fame += 200;
      l.fame = Math.max(0, l.fame - 150);
      l.power = Math.max(10, l.power - 2);
      w.power += 1;
      log(g, '江湖', `${r.name}与${o.name}爆发冲突，${w.name}占得上风，${l.name}声望受挫。`);
    }
  } else if (roll < 0.55) {
    if (r.relation < -20 && g.fame > 100) {
      const loss = Math.round(g.fame * 0.03);
      g.fame -= loss;
      r.relation -= 3;
      log(g, '江湖', `${r.name}弟子在江湖上散布对本派不利的流言，声望 -${loss}。`, undefined, true);
    } else if (r.relation > 40) {
      const s = randInt(g, 80, 250);
      adjustResource(g, 'diplomacy', 'silver', s);
      log(g, '江湖', `${r.name}遣人送来贺礼，银两 +${s}。`, undefined, true);
    }
  } else if (roll < 0.7) {
    const region = REGION_MAP[pick(g, Object.keys(REGION_MAP))];
    log(
      g,
      '江湖',
      `江湖传闻：${region.name}一带近来${pick(g, ['出现神秘高手', '魔教活动频繁', '有宝物出世', '盗匪猖獗', '瘟疫横行，药价飞涨'])}。`,
    );
  } else if (roll < 0.8) {
    const top = r.members.filter((m) => m.alive).sort((a, b) => b.realm - a.realm)[0];
    if (top)
      log(
        g,
        '江湖',
        `${r.name}${top.rank}${top.name}（${REALMS[top.realm].name}）${pick(g, ['闭关出关，功力大进', '于江湖上连败数名好手', '收得一名天资卓绝的弟子'])}。`,
      );
    if (top) top.fame += 50;
  }
}

export function yearlyWorld(g: GameState) {
  for (const r of g.rivals) {
    r.power = clamp(r.power + rand(g) * 1.5 - 0.5, 10, 120);
    for (const m of r.members) {
      if (!m.alive) continue;
      m.age++;
      if (m.age > m.lifespan) {
        m.alive = false;
        log(g, '江湖', `${r.name}${m.rank}${m.name}寿终正寝，享年${m.age}岁。`);
      }
    }
    r.members = r.members.filter((m) => m.alive);
    // 补充新人
    while (r.members.length < 5 + Math.floor(r.power / 20)) {
      const sk = r.skills.filter((id) => skillDef(g, id).grade <= 2 && !skillDef(g, id).req?.realm);
      r.members.push(
        genDisciple(g, {
          quality: 45 + r.power / 6,
          realm: 0,
          sectId: r.id,
          skills: sk.length ? sk : ['tuna'],
          age: [14, 20],
        }),
      );
    }
    if (!r.members.some((m) => m.rank === '掌门')) {
      const heir = [...r.members].sort((a, b) => b.realm - a.realm)[0];
      heir.rank = '掌门';
      log(g, '江湖', `${heir.name}接任${r.name}掌门。`);
    }
  }
}

// ===== 排行 =====
export function heroRanking(g: GameState, n = 20) {
  const all: { d: Disciple; sect: string; power: number; player: boolean }[] = [];
  for (const d of alive(g)) all.push({ d, sect: g.sectName, power: powerScore(g, d), player: true });
  for (const r of g.rivals)
    for (const d of r.members) if (d.alive) all.push({ d, sect: r.name, power: powerScore(g, d), player: false });
  return all.sort((a, b) => b.power - a.power).slice(0, n);
}
export function sectRanking(g: GameState) {
  const list = g.rivals.map((r) => ({
    name: r.name,
    align: r.align,
    power: Math.round(sectPower(g, r.members) * (g.turn < (r.warPenaltyUntil ?? 0) ? 0.92 : 1)),
    fame: r.fame,
    members: r.members.length,
    player: false,
  }));
  list.push({
    name: g.sectName,
    align: playerAlign(g),
    power: Math.round(sectPower(g, alive(g)) * (g.turn < g.warPenaltyUntil ? 0.92 : 1)),
    fame: g.fame,
    members: alive(g).length,
    player: true,
  });
  return list.sort((a, b) => b.power - a.power);
}

export function gradeLabel(g: GameState, id: string) {
  const s = skillDef(g, id);
  return `${GRADE_NAMES[s.grade]}·${s.type}`;
}

export function yearSummary(g: GameState) {
  const hr = heroRanking(g);
  const sr = sectRanking(g);
  const mine = sr.findIndex((s) => s.player) + 1;
  const members = alive(g);
  g.history.push({
    year: Math.floor(g.turn / 36) + 1,
    silver: g.res.silver,
    grain: g.res.grain,
    fame: g.fame,
    members: members.length,
    realms: REALMS.map((_, i) => members.filter((d) => d.realm === i).length),
    rank: mine,
    sects: sr.length,
  });
  log(
    g,
    '系统',
    `—— ${yearLabel(g.turn)}终 —— 本派实力排名第 ${mine}，声望 ${g.fame}（${sectTitle(g.fame)}）`,
    [
      '【门派排行】',
      ...sr.map((s, i) => `${i + 1}. ${s.name}（${s.align}）实力${s.power} 声望${s.fame}`),
      '【高手榜前二十】',
      ...hr.map(
        (h, i) =>
          `${i + 1}. ${h.d.name}（${h.sect}·${REALMS[h.d.realm].name}）战力${h.power} 名望${h.d.fame} 战绩${h.d.wins}胜${h.d.losses}负`,
      ),
    ],
    true,
  );
}
