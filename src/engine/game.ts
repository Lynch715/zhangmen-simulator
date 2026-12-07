import { BALANCE, BUILDING_IDS, RANKS, RANK_LIMITS, TASKS } from '../data/core';
import { ASPIRATION_RANK_REALM } from '../data/aspirations';
import { assignAspiration, settleAspiration } from './aspirations';
import { buildingCost } from './economy';
import { ITEM_MAP } from '../data/items';
import { GRADE_PRICE } from '../data/skills';
import { skillDef } from './skillCatalog';
import { REGION_MAP, SECTS } from '../data/world';
import { addHistory, canLearn, genDisciple, powerScore } from './disciple';
import { applyAftermath, fight, sparringFighter, toFighter } from './combat';
import { formAlliance } from './diplomacy';
import { validateAspiration, validateAuthoredSkills, validateLedger, validateTrainingHistory } from './dataSchema';
import { saveGameData } from './gameData';
import { adjustResource, openingLedgerMonth } from './ledger';
import { creationCost } from './creation';
import { detachRelations } from './relations';
import { clamp, randInt } from './rng';
import type { Alignment, Assignment, BuildingId, Disciple, GameState, Rank } from './types';
import {
  alive,
  auctionOpen,
  capacity,
  genRival,
  grainPrice,
  libraryCap,
  log,
  marketPrice,
  playerAlign,
  refreshAuction,
  refreshCandidates,
  refreshMarket,
  trimLogDetails,
} from './world';

export const SAVE_VERSION = 11;

export const ORIGINS: Record<
  Alignment,
  { label: string; desc: string; skills: string[]; library: string[]; align: number }
> = {
  正: {
    label: '玄门正宗',
    desc: '道家传承，纯阳功配清风剑法，正道中人多有好感。',
    skills: ['chunyang', 'qingfeng', 'tiyun'],
    library: ['chunyang', 'qingfeng', 'tiyun', 'tuna', 'jichujian', 'luohan'],
    align: 40,
  },
  中: {
    label: '江湖草莽',
    desc: '镖局出身，混元功配狂风快刀，起家银两更多。',
    skills: ['hunyuan', 'kuangfeng', 'caoshang'],
    library: ['hunyuan', 'kuangfeng', 'caoshang', 'tuna', 'wuhudao', 'changquan'],
    align: 0,
  },
  邪: {
    label: '旁门左道',
    desc: '邪派弃徒，血煞功配黑煞掌，进境快但正道不容。',
    skills: ['xuesha', 'heisha', 'caoshang', 'feihuang'],
    library: ['xuesha', 'heisha', 'caoshang', 'tuna', 'feihuang', 'tantui'],
    align: -40,
  },
};

export function newGame(
  sectName: string,
  leaderName: string,
  origin: Alignment,
  seed = Date.now() % 2147483647,
): GameState {
  const o = ORIGINS[origin];
  const res = { silver: origin === '中' ? 800 : 500, grain: 300, herbs: 30, iron: 20 };
  const g: GameState = {
    version: SAVE_VERSION,
    seed,
    history: [],
    trainingHistory: [],
    tutorialDismissed: 0,
    pauseOnSeasonDecision: true,
    rngState: seed,
    turn: 0,
    sectName,
    align: o.align,
    fame: 50,
    res,
    ledger: [openingLedgerMonth(0, res)],
    items: { jinchuang: 3, peiyuan: 1 },
    buildings: Object.fromEntries(BUILDING_IDS.map((b) => [b, 0])) as Record<BuildingId, number>,
    library: [...o.library],
    authoredSkills: {},
    disciples: [],
    graveyard: [],
    candidates: [],
    rivals: [],
    log: [],
    tournaments: [],
    wars: [],
    warPenaltyUntil: 0,
    relations: [],
    decisions: [],
    completedQuests: [],
    grainScarcityUntil: 0,
    leadershipReady: 0,
    tournamentEntrants: [],
    auction: { year: 0, items: [] },
    market: { skills: [], items: [] },
    stats: { recruited: 0, breakthroughs: 0, battlesWon: 0, battlesLost: 0, deaths: 0, deserted: 0 },
    nextId: 1,
  };
  g.buildings['正殿'] = 1;
  g.buildings['练武场'] = 1;
  g.buildings['藏经阁'] = 1;
  g.buildings['农田'] = 1;
  const zm = genDisciple(g, { quality: 58, realm: 2, rank: '掌门', age: [30, 36], skills: o.skills });
  if (leaderName) zm.name = leaderName;
  zm.loyalty = 100;
  zm.task = { kind: '修炼' };
  g.disciples.push(zm);
  addHistory(g, zm, `开创${sectName}`);
  for (let i = 0; i < 3; i++) {
    const d = genDisciple(g, { quality: 40, skills: ['tuna'] });
    g.disciples.push(d);
  }
  g.rivals = SECTS.map((s) => genRival(g, s));
  refreshCandidates(g);
  refreshMarket(g);
  g.log = [];
  log(g, '系统', `${zm.name}于天元元年正月开山立派，${sectName}自此创立！（${o.label}）`, [o.desc], true);
  for (const d of g.disciples) assignAspiration(g, d);
  return g;
}

// ===== 玩家操作（全部返回提示文字；失败以「×」开头） =====
const fail = (s: string) => '×' + s;

export function assignTask(g: GameState, id: string, task: Assignment) {
  if (g.gameOver) return fail('本局已结束');
  if (g.retreat) return fail('掌门正在闭关');
  const d = alive(g).find((member) => member.id === id);
  if (!d) return fail('无此弟子');
  if (d.expedition) return fail('弟子历练中，归山后可改派');
  if (!Object.hasOwn(TASKS, task.kind)) return fail('无此差事');

  let target = '';
  if (task.kind === '研习' && task.skillId) {
    const skill = skillDef(g, task.skillId);
    if (!skill || !g.library.includes(skill.id)) return fail('秘籍未收录');
    const blocked = canLearn(d, skill);
    if (blocked) return fail(blocked);
    target = `《${skill.name}》`;
  } else if (task.kind === '传功' && task.skillId) {
    if (!d.skills.some((skill) => skill.id === task.skillId && skill.level > 0)) return fail('尚未学会此武学');
    target = `《${skillDef(g, task.skillId).name}》`;
  } else if (task.kind === '历练' && task.regionId) {
    if (!Object.hasOwn(REGION_MAP, task.regionId)) return fail('无此历练地区');
    target = REGION_MAP[task.regionId].name;
  }
  d.task = { ...task };
  const text = `${d.name}改派${task.kind}${target ? ' · ' + target : ''}`;
  log(g, '人事', text);
  return text;
}

export function recruit(g: GameState, idx: number) {
  const c = g.candidates[idx];
  if (!c) return fail('无此人');
  if (alive(g).length >= capacity(g)) return fail(`弟子已满（上限${capacity(g)}，升级正殿）`);
  if (g.res.silver < c.cost) return fail('银两不足');
  adjustResource(g, 'recruits', 'silver', -c.cost);
  c.disciple.joinedTurn = g.turn;
  c.disciple.task = { kind: '修炼' };
  g.disciples.push(c.disciple);
  g.candidates.splice(idx, 1);
  g.stats.recruited++;
  addHistory(g, c.disciple, `拜入${g.sectName}`);
  assignAspiration(g, c.disciple);
  log(g, '招徒', `${c.disciple.name}拜入门下，成为外门弟子。（安家银${c.cost}）`);
  return `${c.disciple.name}拜入门下`;
}

export function dismiss(g: GameState, id: string) {
  const d = g.disciples.find((x) => x.id === id);
  if (!d || d.rank === '掌门') return fail('不可');
  detachRelations(g, d);
  g.disciples = g.disciples.filter((x) => x !== d);
  g.tournamentEntrants = g.tournamentEntrants.filter((x) => x !== id);
  for (const o of alive(g)) o.loyalty = clamp(o.loyalty - 2, 0, 100);
  log(g, '人事', `${d.name}被逐出师门。众弟子心有戚戚。`);
  return `已将${d.name}逐出师门`;
}

export function setRank(g: GameState, id: string, rank: Rank) {
  const d = g.disciples.find((x) => x.id === id);
  if (!d || d.rank === '掌门' || rank === '掌门') return fail('不可');
  const lim = RANK_LIMITS[rank];
  if (lim && alive(g).filter((x) => x.rank === rank).length >= lim) return fail(`${rank}名额已满（${lim}）`);
  if (rank !== '外门' && ASPIRATION_RANK_REALM[rank] > d.realm) return fail(`境界不足`);
  const up = RANKS[rank].order < RANKS[d.rank].order;
  d.loyalty = clamp(d.loyalty + (up ? 15 : -25), 0, 100);
  d.mood = clamp(d.mood + (up ? 10 : -20), 0, 100);
  log(g, '人事', `${d.name}由${d.rank}${up ? '晋升' : '贬为'}${rank}。`);
  addHistory(g, d, `${up ? '晋升' : '贬为'}${rank}`);
  d.rank = rank;
  settleAspiration(g, d);
  return `${d.name}现为${rank}`;
}

export function upgradeBuilding(g: GameState, id: BuildingId) {
  const lv = g.buildings[id];
  if (lv === undefined) return fail('无此建筑');
  if (lv >= BALANCE.maxBuildingLevel) return fail('已满级');
  const c = buildingCost(id, lv);
  if (g.res.silver < c.silver || g.res.iron < c.iron) return fail('资源不足');
  adjustResource(g, 'construction', 'silver', -c.silver);
  adjustResource(g, 'construction', 'iron', -c.iron);
  g.buildings[id]++;
  log(g, '经营', `${id}${lv ? '升至' : '建成'}${g.buildings[id]}级。（银${c.silver}${c.iron ? ' 铁' + c.iron : ''}）`);
  if (id === '坊市' && lv === 0) {
    refreshMarket(g);
    refreshAuction(g);
  }
  return `${id}升至${g.buildings[id]}级`;
}

export function chooseAlchemy(g: GameState, id?: string) {
  const lv = g.buildings['丹房'];
  if (!lv) return fail('尚未建成丹房');
  const item = id ? ITEM_MAP[id] : undefined;
  if (id && (!item?.craft?.herbs || item.grade > lv)) return fail('丹房等级不足或无此丹方');
  g.alchemyRecipe = id;
  const text = item ? `丹房每月炼制${item.name}。` : '丹房恢复按现有药材自动配方。';
  log(g, '经营', text);
  return text;
}

export function buySkill(g: GameState, sid: string) {
  const s = skillDef(g, sid);
  if (!s || !g.market.skills.includes(sid) || g.library.includes(sid)) return fail('无此秘籍在售');
  const price = marketPrice(g, GRADE_PRICE[s.grade]);
  if (g.res.silver < price) return fail('银两不足');
  if (g.library.length >= libraryCap(g)) return fail('藏经阁已满');
  adjustResource(g, 'manuals', 'silver', -price);
  g.library.push(sid);
  g.market.skills = g.market.skills.filter((x) => x !== sid);
  log(g, '经营', `于坊市购得秘籍《${s.name}》，花费${price}两。`);
  return `购得《${s.name}》`;
}
export function buyItem(g: GameState, idx: number, auction = false) {
  if (!g.buildings['坊市'] || (auction && !auctionOpen(g))) return fail('坊市尚未开售');
  const stock = auction ? g.auction.items : g.market.items;
  const id = stock[idx];
  const it = ITEM_MAP[id];
  if (!it) return fail('无货');
  const price = marketPrice(g, it.price);
  if (g.res.silver < price) return fail('银两不足');
  adjustResource(g, auction ? 'auction' : 'market', 'silver', -price);
  g.items[id] = (g.items[id] ?? 0) + 1;
  stock.splice(idx, 1);
  log(g, '经营', `于${auction ? '拍卖会' : '坊市'}购得${it.name}，花费${price}两。`);
  return `购得${it.name}`;
}
export function buyGrain(g: GameState, amount: number) {
  if (g.buildings['坊市'] < 1) return fail('尚未建成坊市');
  if (!Number.isSafeInteger(amount) || amount <= 0) return fail('数量无效');
  const cost = grainPrice(g) * amount;
  if (g.res.silver < cost) return fail(`银两不足（需 ${cost} 两）`);
  adjustResource(g, 'market', 'silver', -cost);
  adjustResource(g, 'market', 'grain', amount);
  const text = `从坊市购粮 ${amount}，花费 ${cost} 两。`;
  log(g, '经营', text);
  return text;
}

export function sellItem(g: GameState, id: string) {
  const it = ITEM_MAP[id];
  if (!(g.items[id] > 0)) return fail('无此物');
  const v = Math.round(it.price * 0.5);
  g.items[id]--;
  adjustResource(g, 'market', 'silver', v);
  const text = `卖出${it.name}，得银${v}`;
  log(g, '经营', text);
  return text;
}
export const RES_PRICE = { herbs: 2, iron: 4, grain: 1 } as const;
export function sellRes(g: GameState, k: keyof typeof RES_PRICE, n: number) {
  n = Math.min(n, g.res[k]);
  if (n <= 0) return fail('数量不足');
  adjustResource(g, 'market', k, -n);
  const v = n * RES_PRICE[k];
  adjustResource(g, 'market', 'silver', v);
  const text = `卖出${{ herbs: '药材', iron: '精铁', grain: '粮食' }[k]}${n}，得银${v}`;
  log(g, '经营', text);
  return text;
}
export function forgetSkill(g: GameState, sid: string) {
  const skill = skillDef(g, sid);
  if (!skill || !g.library.includes(sid)) return fail('藏经阁没有此秘籍');
  const price = Object.hasOwn(g.authoredSkills, sid) ? creationCost(skill.grade).silver : GRADE_PRICE[skill.grade];
  g.library = g.library.filter((x) => x !== sid);
  const v = Math.round(price * 0.4);
  adjustResource(g, 'manuals', 'silver', v);
  const text = `《${skill.name}》已转卖，得银${v}（已学弟子不受影响）`;
  log(g, '经营', text);
  return text;
}

export function gift(g: GameState, rid: string) {
  const r = g.rivals.find((x) => x.id === rid)!;
  const cost = 200 + Math.round(r.power * 3);
  if (g.res.silver < cost) return fail(`银两不足（需${cost}）`);
  adjustResource(g, 'diplomacy', 'silver', -cost);
  const alignment = playerAlign(g);
  const opposed = alignment !== '中' && r.align !== '中' && alignment !== r.align;
  const v = randInt(g, 6, 14) - (opposed ? 5 : 0);
  r.relation = clamp(r.relation + v, -100, 100);
  log(g, '江湖', `向${r.name}赠礼（${cost}两），关系 +${v}。`);
  return `关系 +${v}`;
}
export function ally(g: GameState, rid: string) {
  const r = g.rivals.find((x) => x.id === rid);
  if (!r) return fail('无此门派');
  if (r.allied) {
    r.allied = false;
    r.relation -= 20;
    log(g, '江湖', `与${r.name}解除盟约。`);
    return '已解盟';
  }
  return formAlliance(g, r);
}

/** 拜山切磋：派出弟子与对方同境界成员比试 */
export function visit(g: GameState, rid: string, did: string) {
  const r = g.rivals.find((x) => x.id === rid)!;
  const d = alive(g).find((x) => x.id === did);
  if (!d || d.expedition) return fail('该弟子不在山门');
  if (g.turn < r.cooldown) return fail('近期已拜访过');
  const opp = [...r.members]
    .filter((m) => m.alive)
    .sort(
      (a, b) => Math.abs(a.realm - d.realm) - Math.abs(b.realm - d.realm) || powerScore(g, b) - powerScore(g, a),
    )[0];
  if (!opp) return fail('对方无人');
  r.cooldown = g.turn + 6;
  const A = sparringFighter(g, d),
    B = toFighter(g, opp);
  const res = fight(g, A, B, `${d.name}拜访${r.name}，与${opp.name}切磋`);
  applyAftermath(g, d, A, res.hpRatio[0], false);
  const powerF = Math.sqrt(r.power);
  if (res.winner === 0) {
    const f = Math.round(powerF * 6 * (1 + (opp.realm - d.realm) * 0.5));
    g.fame += Math.max(5, f);
    d.fame += Math.max(5, f);
    d.wins++;
    r.relation += r.align === '正' ? 2 : -4;
    log(g, '江湖', `${d.name}拜访${r.name}，胜${opp.name}一招！声望 +${Math.max(5, f)}`, res.log, true);
    addHistory(g, d, `切磋胜${r.name}${opp.name}`);
  } else {
    d.losses++;
    r.relation += 1;
    d.cultivation += 30;
    log(g, '江湖', `${d.name}拜访${r.name}，不敌${opp.name}，颇有所得（修为+30）。`, res.log);
  }
  settleAspiration(g, d);
  return res.winner === 0 ? '切磋获胜' : '切磋落败';
}

export function toggleEntrant(g: GameState, id: string) {
  if (g.tournamentEntrants.includes(id)) g.tournamentEntrants = g.tournamentEntrants.filter((x) => x !== id);
  else if (g.retreat?.discipleId === id) return fail('闭关中的弟子不能报名');
  else if (g.tournamentEntrants.length < 2) g.tournamentEntrants.push(id);
  else return fail('最多派 2 人');
  return '已更新';
}

export function exchangeSkill(g: GameState, rid: string, sid: string) {
  const r = g.rivals.find((x) => x.id === rid)!;
  if (!r.allied) return fail('需结盟');
  const s = skillDef(g, sid);
  const price = Math.round(GRADE_PRICE[s.grade] * 0.6);
  if (g.res.silver < price) return fail(`需${price}两`);
  if (g.library.length >= libraryCap(g)) return fail('藏经阁已满');
  adjustResource(g, 'diplomacy', 'silver', -price);
  g.library.push(sid);
  r.relation -= 5;
  log(g, '江湖', `盟友${r.name}以${price}两的价格传授《${s.name}》抄本。`, undefined, true);
  return `获得《${s.name}》`;
}

// ===== 存档 =====
const previewVersion =
  import.meta.env?.MODE === 'portal' &&
  typeof document !== 'undefined' &&
  document.querySelector<HTMLMetaElement>('meta[name="dadada-game-preview"]')?.content === 'yes'
    ? document.querySelector<HTMLMetaElement>('meta[name="dadada-game-version"]')?.content
    : undefined;
function saveKey() {
  return import.meta.env?.MODE === 'portal'
    ? previewVersion
      ? `zhangmen-simulator:preview:${previewVersion}:saves`
      : 'zhangmen-simulator:saves'
    : 'zhangmen-saves';
}
export function saveGame(g: GameState, slot = 'auto') {
  const all = listSaveSlots();
  all[slot] = { time: Date.now(), name: g.sectName, turn: g.turn, data: g };
  localStorage.setItem(saveKey(), JSON.stringify(all));
}
type SaveSlot = { time: number; name: string; turn: number; data: GameState };

function listSaveSlots(): Record<string, SaveSlot> {
  try {
    const saves = JSON.parse(localStorage.getItem(saveKey()) ?? '{}');
    return saves && typeof saves === 'object' && !Array.isArray(saves) ? saves : {};
  } catch {
    return {};
  }
}

export function listSaves(): Record<string, Pick<SaveSlot, 'time' | 'name' | 'turn'>> {
  return listSaveSlots();
}
export function clearAutoSave() {
  const saves = listSaveSlots();
  delete saves.auto;
  localStorage.setItem(saveKey(), JSON.stringify(saves));
}

export function loadGame(slot: string): GameState | null {
  try {
    return migrateSave(listSaveSlots()[slot]?.data);
  } catch {
    return null;
  }
}
/** 本地存档与导入文件共用迁移入口。 */
export function migrateSave(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as GameState;
  if (
    !Number.isInteger(g.version) ||
    g.version < 1 ||
    g.version > SAVE_VERSION ||
    !Array.isArray(g.disciples) ||
    !Array.isArray(g.rivals) ||
    !Array.isArray(g.tournaments) ||
    !Array.isArray(g.log) ||
    !g.res ||
    !g.items ||
    !g.buildings ||
    !g.market
  )
    return null;
  if (g.version === 1) {
    for (const t of g.tournaments) {
      t.rounds.forEach((round, ri) =>
        round.forEach((m, mi) => {
          const old = m as typeof m & { winner?: string };
          m.aId = `旧档-${t.year}-${ri}-${mi}-甲`;
          m.bId = `旧档-${t.year}-${ri}-${mi}-乙`;
          if (m.a !== m.b) m.winnerId = old.winner === m.a ? m.aId : old.winner === m.b ? m.bId : undefined;
          delete old.winner;
        }),
      );
      t.championId = t.rounds.at(-1)?.[0]?.winnerId;
    }
    trimLogDetails(g.log);
    g.version = 2;
  }
  if (g.version === 2) {
    for (const id of BUILDING_IDS) g.buildings[id] ??= 0;
    g.auction = { year: 0, items: [] };
    g.version = 3;
  }
  if (g.version === 3) {
    g.relations = [];
    g.wars = [];
    g.warPenaltyUntil = 0;
    g.decisions = [];
    g.completedQuests = [];
    g.grainScarcityUntil = 0;
    g.leadershipReady = 0;
    g.version = 4;
  }
  if (g.version === 4) {
    g.history = [];
    g.tutorialDismissed = 0;
    g.version = 5;
  }
  if (g.version === 5) {
    g.pauseOnSeasonDecision = true;
    g.version = 6;
  }
  if (g.version === 6) {
    for (const rival of g.rivals) rival.invitationUntil ??= 0;
    g.version = 7;
  }
  if (g.version === 7) {
    g.authoredSkills = {};
    g.version = 8;
  }
  if (g.version === 8) {
    g.ledger = [openingLedgerMonth(g.turn, g.res)];
    g.version = 9;
  }
  if (g.version === 9) {
    g.trainingHistory = [];
    g.version = 10;
  }
  try {
    validateAuthoredSkills(g.authoredSkills);
    validateLedger(g.ledger, g.turn);
    validateTrainingHistory(g.trainingHistory, g.turn);
    if (g.version === 10) {
      const data = saveGameData(g.mod);
      const skills = new Map(data.skills.SKILLS.map((s) => [s.id, s]));
      for (const d of g.disciples) {
        assignAspiration(
          g,
          d,
          data.aspirations.ASPIRATIONS,
          (_, id) => g.authoredSkills[id]?.definition ?? skills.get(id),
          false,
        );
      }
      g.version = 11;
    }
    for (const d of [...g.disciples, ...(g.graveyard ?? [])]) validateAspiration(d.aspiration, g.turn);
  } catch {
    return null;
  }
  return g;
}
export type { Disciple };
