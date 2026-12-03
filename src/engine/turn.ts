import { BALANCE, ATTR_KEYS, ATTR_NAMES, RANK_LOYALTY, REALMS, TASKS } from '../data/core';
import { farmOutput, fieldOutput, maintenance, marketOutput, rankWage, restInjury, tradeOutput } from './economy';
import { ITEMS, ITEM_MAP } from '../data/items';
import { skillDef } from './skillCatalog';
import { REGION_MAP } from '../data/world';
import { addHistory, canLearn, cultivateRate, learnRate, mainNeigong, maxNeili, traitMod, turnLabel } from './disciple';
import { die, expeditionTurn, levelUps } from './expedition';
import { decisionActor, decisionStep, expireDecisions, offerSectEvent } from './decisions';
import { finishRetreat, retreatTurn } from './leadership';
import { adjustResource, openLedgerMonth, RESOURCE_NAMES } from './ledger';
import { detachRelations, masterBreakthrough, monthlyRelations, rivalTraining } from './relations';
import { chance, clamp, pick, randInt, weighted } from './rng';
import { runTournament } from './tournament';
import type { Disciple, GameState } from './types';
import {
  alive,
  log,
  monthlyWorld,
  refreshAuction,
  refreshCandidates,
  refreshMarket,
  yearSummary,
  yearlyWorld,
} from './world';
import { TRAIT_MAP } from '../data/traits';

function logShortage(g: GameState, previousTurn: number, prefix: string, text: string) {
  const ongoing = g.log.some(
    (entry) => entry.turn === previousTurn && entry.kind === '经营' && entry.text.startsWith(prefix),
  );
  log(g, '经营', text, undefined, !ongoing);
}

function appendChanges(report: string[], subject: string, changes: [string, number][]) {
  const parts: string[] = [];
  for (const [label, difference] of changes) {
    const amount = Math.round(difference * 100) / 100;
    if (amount) parts.push(`${label} ${amount > 0 ? '+' : ''}${amount}`);
  }
  if (parts.length) report.push(`${subject} · ${parts.join('，')}`);
}

/** 推进至多十二旬。返回是否因待决事件暂停。 */
export function advanceSeason(g: GameState) {
  const shouldPause = () =>
    g.pauseOnSeasonDecision &&
    g.decisions.some((p) => g.turn < p.expires && decisionStep(p) && decisionActor(g, p)?.alive);
  const end = g.turn + 12;
  while (g.turn < end && !g.gameOver && !shouldPause()) advanceTurn(g);
  return !g.gameOver && shouldPause();
}

/** 推进一旬。直接修改传入的 state（调用方负责 clone）。 */
export function advanceTurn(g: GameState) {
  if (g.gameOver) return;
  const xun = g.turn % 3;
  const ds = alive(g);
  const trained = new Set<string>();
  const prod = { grain: 0, silver: 0, herbs: 0, iron: 0 };
  const report: string[] = [];

  // —— 传功加成：skillId -> 最高加成
  const teach: Record<string, { bonus: number; level: number; id: string }> = {};
  for (const d of ds) {
    if (d.task.kind !== '传功' || !d.task.skillId || d.expedition || d.injury >= 80) continue;
    const s = d.skills.find((x) => x.id === d.task.skillId);
    if (!s) continue;
    const bonus = 0.3 + s.level * 0.06 + d.attrs.wuxing / 200;
    if (!teach[s.id] || teach[s.id].bonus < bonus) teach[s.id] = { bonus, level: s.level, id: d.id };
  }

  for (const d of ds) {
    if (!d.alive || retreatTurn(g, d)) continue;
    // 历练中
    if (d.expedition) {
      expeditionTurn(g, d);
      continue;
    }
    let kind = d.task.kind;
    if (d.injury >= 80 && kind !== '休养') {
      kind = '休养';
      log(g, '人事', `${d.name}伤势过重，只能卧床休养。`);
    } else if (d.stamina <= 5 && kind !== '休养') {
      kind = '休养';
      log(g, '人事', `${d.name}体力透支，被迫休息。`);
    }

    const labor = 1 + traitMod(d, 'labor');
    const { cultivation, neili, stamina, injury, mood } = d;
    const skillId = kind === '研习' ? d.task.skillId : kind === '修炼' ? d.mainNeigong : undefined;
    const learned = skillId ? d.skills.find((s) => s.id === skillId) : undefined;
    const skillPoints = learned ? learned.level * 100 + learned.progress : 0;
    switch (kind) {
      case '修炼': {
        trained.add(d.id);
        const r = cultivateRate(g, d).value;
        d.cultivation += r;
        d.neili = Math.min(maxNeili(g, d), d.neili + Math.round(maxNeili(g, d) * 0.15));
        const ng = mainNeigong(d);
        if (ng && !canLearn(d, skillDef(g, ng.id))) {
          ng.progress += learnRate(g, d, skillDef(g, ng.id)) * 0.3;
          levelUps(g, d);
        }
        break;
      }
      case '研习': {
        const def = d.task.skillId ? skillDef(g, d.task.skillId) : undefined;
        if (!def || !g.library.includes(def.id)) {
          d.cultivation += 3;
          break;
        }
        const blocked = canLearn(d, def);
        if (blocked) {
          d.task = { kind: '修炼' };
          log(g, '研习', `${d.name}停止研习《${def.name}》（${blocked}），改为修炼。`);
          break;
        }
        let s = d.skills.find((x) => x.id === def.id);
        if (!s) {
          s = { id: def.id, level: 0, progress: 0 };
          d.skills.push(s);
        }
        const t = teach[def.id];
        trained.add(d.id);
        const master = ds.find((m) => m.id === d.masterId && m.alive && !m.expedition && m.injury < 80);
        const mentorBonus = master?.skills.some((skill) => skill.id === def.id && skill.level > 0) ? 0.4 : 0;
        const bonus = Math.max(mentorBonus, t && t.id !== d.id && t.level > s.level ? t.bonus : 0);
        s.progress += learnRate(g, d, def, bonus);
        d.cultivation += 4;
        levelUps(g, d);
        break;
      }
      case '农耕':
        prod.grain += farmOutput(d, g.buildings['农田']);
        d.cultivation += 2;
        break;
      case '经营':
        prod.silver += tradeOutput(d, g.buildings['坊市']);
        d.cultivation += 1;
        break;
      case '采药':
        prod.herbs += (2 + d.attrs.fuyuan / 20 + d.attrs.wuxing / 25) * (1 + g.buildings['药圃'] * 0.1) * labor;
        d.cultivation += 2;
        break;
      case '采矿':
        prod.iron += (2 + d.attrs.bili / 15) * labor;
        d.cultivation += 2;
        break;
      case '休养': {
        d.injury = restInjury(d, d.injury);
        d.mood = clamp(d.mood + 4, 0, 100);
        d.neili = Math.min(maxNeili(g, d), d.neili + Math.round(maxNeili(g, d) * 0.25));
        if (d.task.kind === '休养' && d.injury === 0 && d.stamina >= 95 && d.rank !== '掌门') {
          d.task = { kind: '修炼' };
        }
        break;
      }
      case '传功':
        d.cultivation += 5;
        d.mood = clamp(d.mood + 1, 0, 100);
        break;
      case '历练': {
        const rid = d.task.regionId ?? 'zhongyuan';
        d.expedition = { regionId: rid, remaining: 3 };
        log(g, '历练', `${d.name}辞别师门，前往${REGION_MAP[rid].name}历练。`);
        addHistory(g, d, `前往${REGION_MAP[rid].name}历练`);
        expeditionTurn(g, d);
        break;
      }
    }
    d.stamina = clamp(d.stamina + TASKS[kind].stamina + (kind === '休养' ? 0 : 3), 0, 100);
    d.injury = clamp(d.injury - 2, 0, 100);
    const changes: [string, number][] = [
      ['修为', d.cultivation - cultivation],
      ['内力', d.neili - neili],
      ['体力', d.stamina - stamina],
      ['伤势', d.injury - injury],
      ['心情', d.mood - mood],
    ];
    const trainedSkill = skillId ? d.skills.find((s) => s.id === skillId) : undefined;
    if (trainedSkill) {
      changes.push([
        `《${skillDef(g, trainedSkill.id).name}》进度`,
        trainedSkill.level * 100 + trainedSkill.progress - skillPoints,
      ]);
    }
    appendChanges(report, `${d.name} · ${kind}`, changes);
  }

  rivalTraining(g, trained);

  // —— 突破
  for (const d of alive(g)) tryBreakthrough(g, d);

  // —— 建筑产出
  const fixed = { grain: fieldOutput(g), silver: marketOutput(g), herbs: g.buildings['药圃'] * 3, iron: 0 };
  for (const k of Object.keys(prod) as (keyof typeof prod)[]) {
    const output = Math.round(prod[k] + fixed[k]);
    const building = Math.round(fixed[k]);
    adjustResource(g, 'buildings', k, building);
    adjustResource(g, 'labor', k, output - building);
    if (output)
      report.push(
        `${RESOURCE_NAMES[k]}产出 ${output > 0 ? '+' : ''}${output}（差事 ${output - building}，建筑 ${building}）`,
      );
  }

  // —— 口粮
  const eat = alive(g).length;
  const consumed = Math.max(0, Math.min(eat, g.res.grain));
  report.push(`口粮消耗 ${consumed}／应耗 ${eat}`);
  const starving = g.res.grain < eat;
  adjustResource(g, 'rations', 'grain', -consumed);
  if (starving) {
    if (g.res.grain < 0) adjustResource(g, 'stockAdjustment', 'grain', -g.res.grain);
    logShortage(g, g.turn - 1, '粮仓见底', '粮仓见底！弟子们饿着肚子，人心浮动。');
  }

  // —— 月末：月钱、丹房、铁匠铺
  let unpaid = false;
  if (xun === 2) {
    const wage = rankWage(g);
    const upkeep = maintenance(g.buildings);
    const upkeepPaid = Math.min(g.res.silver, upkeep);
    adjustResource(g, upkeepPaid < 0 ? 'stockAdjustment' : 'maintenance', 'silver', -upkeepPaid);
    if (g.res.silver >= wage) {
      adjustResource(g, 'wages', 'silver', -wage);
      log(g, '经营', `发放月钱 ${wage} 两，建筑维护 ${upkeep} 两。`);
    } else {
      unpaid = true;
      adjustResource(g, 'wageShortfall', 'silver', -g.res.silver);
      logShortage(g, g.turn - 3, '银两不足，无法发放月钱', `银两不足，无法发放月钱（需${wage}），弟子怨声载道。`);
    }
    alchemy(g);
    forge(g);
  }

  // —— 心情与忠诚
  const ld = alive(g).find((x) => x.rank === '掌门');
  for (const d of alive(g)) {
    const { mood, loyalty } = d;
    const reasons = [
      starving ? '缺粮' : '',
      unpaid && d.rank !== '掌门' ? '欠薪' : '',
      d.stamina < 20 ? '疲惫' : '',
      d.injury > 50 ? '伤重' : '',
    ].filter(Boolean);
    const status = `${d.name} · 日常状态${reasons.length ? '（' + reasons.join('、') + '）' : ''}`;
    d.mood = clamp(
      d.mood +
        (60 - d.mood) * 0.05 +
        traitMod(d, 'moodPerTurn') -
        (starving ? 6 : 0) -
        (d.stamina < 20 ? 2 : 0) -
        (d.injury > 50 ? 1 : 0),
      0,
      100,
    );
    if (d.rank === '掌门') {
      d.loyalty = 100;
      appendChanges(report, status, [['心情', d.mood - mood]]);
      continue;
    }
    // 忠诚向「目标值」缓慢靠拢：心情、身份、门风、掌门威望、性格共同决定
    let target = 40 + (d.mood - 50) * 0.6 + RANK_LOYALTY[d.rank] + traitMod(d, 'loyaltyPerTurn') * 25;
    for (const t of d.traits) {
      const a = TRAIT_MAP[t].align;
      if (a) target += (g.align * a) / 5;
    }
    if (ld) target += (ld.attrs.xinxing - 50) * 0.2 + ld.realm * 2;
    target += Math.min(10, ((g.turn - d.joinedTurn) / 36) * 2); // 入门越久越有归属感
    let dl = (clamp(target, 0, 100) - d.loyalty) * 0.05;
    if (unpaid) dl -= 6 * (1 + traitMod(d, 'wageSensitive'));
    if (starving) dl -= 2;
    d.loyalty = clamp(d.loyalty + dl, 0, 100);
    appendChanges(report, status, [
      ['心情', d.mood - mood],
      ['忠诚', d.loyalty - loyalty],
    ]);
    if (d.loyalty < 15 && !d.expedition && chance(g, 0.12)) {
      log(g, '人事', `${d.name}对门派心灰意冷，留书出走！`, undefined, true);
      d.alive = false;
      addHistory(g, d, '叛出师门');
      detachRelations(g, d);
      g.disciples = g.disciples.filter((x) => x !== d);
      g.tournamentEntrants = g.tournamentEntrants.filter((x) => x !== d.id);
      g.stats.deserted++;
    }
  }
  log(g, '旬报', '本旬差事与收支已结算。', report);

  // —— 月度世界
  if (xun === 2) {
    monthlyRelations(g);
    monthlyWorld(g);
    offerSectEvent(g, false);
  }
  if (g.turn % 36 === BALANCE.tournamentTurn) runTournament(g);

  // —— 年终
  if (g.turn % 36 === 35) yearEnd(g);

  g.turn++;
  if (g.turn % 3 === 0) openLedgerMonth(g);
  finishRetreat(g);
  expireDecisions(g);
  if (g.turn % 36 === 0 && !g.gameOver) offerSectEvent(g, true);
  // —— 新月：招徒、坊市
  if (g.turn % 3 === 0) {
    refreshCandidates(g);
    refreshMarket(g);
    refreshAuction(g);
  }
}

export function tryBreakthrough(g: GameState, d: Disciple) {
  if (d.realm >= REALMS.length - 1) return;
  const need = REALMS[d.realm].need;
  if (need === null || d.cultivation < need || d.injury > 50 || d.expedition) return;
  const ng = mainNeigong(d);
  const p = clamp(
    REALMS[d.realm].base +
      (d.attrs.wuxing + d.attrs.xinxing - 100) * 0.002 +
      (ng ? skillDef(g, ng.id).grade * 0.03 : 0) +
      g.buildings['练武场'] * 0.01 +
      traitMod(d, 'breakthrough') +
      d.btBoost +
      d.bottleneck * 0.03,
    0.02,
    0.98,
  );
  d.btBoost = 0;
  if (chance(g, p)) {
    d.cultivation -= need;
    d.realm++;
    d.bottleneck = 0;
    d.lifespan += REALMS[d.realm].life;
    d.neili = maxNeili(g, d);
    d.fame += d.realm * d.realm * 10;
    g.fame += d.realm * d.realm * 8;
    g.stats.breakthroughs++;
    log(
      g,
      '突破',
      `${d.name}冲破瓶颈，晋入【${REALMS[d.realm].name}】之境！（成功率${Math.round(p * 100)}%）`,
      undefined,
      d.realm >= 2,
    );
    masterBreakthrough(g, d);
    addHistory(g, d, `突破至${REALMS[d.realm].name}`);
  } else {
    d.bottleneck++;
    const inj = randInt(g, 15, 35);
    d.injury = clamp(d.injury + inj, 0, 100);
    d.cultivation = Math.round(d.cultivation - need * 0.1);
    let extra = '';
    if (d.attrs.xinxing < 35 && chance(g, 0.2)) {
      const k = pick(g, ATTR_KEYS);
      const v = randInt(g, 1, 3);
      d.attrs[k] = Math.max(1, d.attrs[k] - v);
      extra = `，走火入魔，${ATTR_NAMES[k]} -${v}`;
      addHistory(g, d, `走火入魔`);
    }
    log(
      g,
      '突破',
      `${d.name}冲击${REALMS[d.realm + 1].name}失败，气血翻涌，伤势 +${inj}${extra}（成功率${Math.round(p * 100)}%）`,
      undefined,
      !!extra,
    );
  }
}

function alchemy(g: GameState) {
  const lv = g.buildings['丹房'];
  const made: string[] = [];
  let spent = 0;
  for (let i = 0; i < lv; i++) {
    const pool = ITEMS.filter(
      (it) =>
        (!g.alchemyRecipe || it.id === g.alchemyRecipe) &&
        it.kind === '丹药' &&
        it.craft?.herbs &&
        it.grade <= lv &&
        g.res.herbs >= it.craft.herbs,
    );
    if (!pool.length) break;
    const it = g.alchemyRecipe ? pool[0] : weighted(g, pool, (x) => 6 - x.grade);
    const cost = it.craft!.herbs!;
    adjustResource(g, 'alchemy', 'herbs', -cost);
    spent += cost;
    g.items[it.id] = (g.items[it.id] ?? 0) + 1;
    made.push(it.name);
  }
  if (made.length) log(g, '经营', `丹房炼成：${made.join('、')}（耗药材 ${spent}）`);
}
function forge(g: GameState) {
  const lv = g.buildings['铁匠铺'];
  const made: string[] = [];
  let spent = 0;
  for (let i = 0; i < lv; i++) {
    const pool = ITEMS.filter(
      (it) => it.kind === '兵器' && it.craft?.iron && it.grade <= Math.ceil(lv / 2) && g.res.iron >= it.craft.iron,
    );
    if (!pool.length) break;
    const it = pick(g, pool);
    const cost = it.craft!.iron!;
    adjustResource(g, 'forge', 'iron', -cost);
    spent += cost;
    g.items[it.id] = (g.items[it.id] ?? 0) + 1;
    made.push(it.name);
  }
  if (made.length) log(g, '经营', `铁匠铺打造：${made.join('、')}（耗精铁 ${spent}）`);
}

function yearEnd(g: GameState) {
  for (const d of alive(g)) {
    d.age++;
    if (d.age > d.lifespan || (d.age > d.lifespan - 5 && chance(g, 0.2))) {
      log(g, '人事', `${d.rank}${d.name}寿元已尽，安然坐化，享年${d.age}岁。`, undefined, true);
      die(g, d, `享年${d.age}岁，坐化`);
    }
  }
  yearlyWorld(g);
  yearSummary(g);
  log(g, '系统', `${turnLabel(g.turn + 1)}，新的一年开始了。`);
}

export function applyItem(g: GameState, d: Disciple, itemId: string): string {
  const it = ITEM_MAP[itemId];
  if (!it || !(g.items[itemId] > 0)) return '×物品不足';
  if (it.kind === '兵器') {
    if (d.weapon) g.items[d.weapon] = (g.items[d.weapon] ?? 0) + 1;
    d.weapon = itemId;
    g.items[itemId]--;
    const text = `${d.name}装备了${it.name}`;
    log(g, '人事', text);
    return text;
  }
  const u = it.use!;
  const parts: string[] = [];
  if (u.heal) {
    d.injury = Math.max(0, d.injury - u.heal);
    parts.push(`伤势-${u.heal}`);
  }
  if (u.mood) {
    d.mood = Math.min(100, d.mood + u.mood);
    parts.push(`心情+${u.mood}`);
  }
  if (u.cultivation) {
    d.cultivation += u.cultivation;
    parts.push(`修为+${u.cultivation}`);
  }
  if (u.neili) {
    d.neili = maxNeili(g, d);
    parts.push('内力回满');
  }
  if (u.breakthrough) {
    d.btBoost += u.breakthrough;
    parts.push(`突破率+${u.breakthrough * 100}%`);
  }
  if (u.attr) {
    const k = pick(g, ATTR_KEYS);
    const v = randInt(g, 3, 6);
    d.attrs[k] = Math.min(100, d.attrs[k] + v);
    parts.push(`${ATTR_NAMES[k]}+${v}`);
  }
  for (const k of ATTR_KEYS) {
    const amount = u.attrs?.[k];
    if (!amount) continue;
    const next = Math.min(100, d.attrs[k] + amount);
    parts.push(`${ATTR_NAMES[k]}+${next - d.attrs[k]}`);
    d.attrs[k] = next;
  }
  if (u.lifespan) {
    d.lifespan += u.lifespan;
    parts.push(`寿元+${u.lifespan}年`);
  }
  g.items[itemId]--;
  const t = `${d.name}服下${it.name}：${parts.join('，')}`;
  log(g, '人事', t);
  return t;
}
