import { ATTR_KEYS, ATTR_NAMES } from '../data/core';
import { ITEM_MAP } from '../data/items';
import { ENEMIES } from '../data/names';
import { SKILLS } from '../data/skills';
import { skillDef } from './skillCatalog';
import { EVENTS, REGION_MAP, type EventDef } from '../data/world';
import { assignAspiration } from './aspirations';
import { addHistory, genDisciple, maxNeili, traitMod } from './disciple';
import { applyAftermath, fight, toFighter } from './combat';
import { offerQuest, unmetCondition } from './decisions';
import { adjustResource, type LedgerSource } from './ledger';
import { detachRelations, expeditionFriend } from './relations';
import { chance, clamp, pick, rand, randInt, randRange, weighted } from './rng';
import type { Disciple, GameState } from './types';
import { capacity, gradeLabel, libraryCap, log, makeCandidate, alive } from './world';

export function eligibleExpeditionEvents(g: GameState, d: Disciple, regionId: string) {
  const region = REGION_MAP[regionId];
  return EVENTS.filter((e) => (e.minDanger ?? 1) <= region.danger && !unmetCondition(g, d, e.req, regionId));
}

export function expeditionTurn(g: GameState, d: Disciple) {
  const exp = d.expedition!;
  const region = REGION_MAP[exp.regionId];
  const luck = 1 + d.attrs.fuyuan / 100 + traitMod(d, 'luckEvent');
  const pool = eligibleExpeditionEvents(g, d, region.id);
  const ev = pool.length
    ? weighted(g, pool, (e) => e.weight * (region.bias[e.id] ?? 1) * (e.lucky ? luck : 1))
    : undefined;
  if (!offerQuest(g, d, region.id)) {
    if (ev) resolveEvent(g, d, ev, region.danger, region.name);
    else log(g, '历练', `${d.name}经过${region.name}，一路无事。`);
  }
  exp.remaining--;
  if (d.alive && exp.remaining <= 0) {
    // 特产
    const k = region.specialty;
    const mul = 0.6 + region.danger * 0.4;
    const gain = Math.round(randInt(g, 10, 30) * mul);
    let txt = '';
    if (k === 'silver') {
      adjustResource(g, 'expedition', 'silver', gain * 3);
      txt = `银两 +${gain * 3}`;
    }
    if (k === 'herbs') {
      adjustResource(g, 'expedition', 'herbs', gain);
      txt = `药材 +${gain}`;
    }
    if (k === 'iron') {
      adjustResource(g, 'expedition', 'iron', gain);
      txt = `精铁 +${gain}`;
    }
    if (k === 'fame') {
      g.fame += gain;
      d.fame += gain;
      txt = `声望 +${gain}`;
    }
    if (k === 'skill') {
      const s = d.skills.find((x) => x.level > 0 && x.level < skillDef(g, x.id).maxLevel);
      if (s) {
        s.progress += gain;
        txt = `${skillDef(g, s.id).name}进度 +${gain}`;
      }
    }
    log(g, '历练', `${d.name}结束${region.name}历练，返回山门。${txt ? '特产收获：' + txt : ''}`);
    addHistory(g, d, `结束${region.name}历练`);
    d.expedition = undefined;
    d.task = { kind: '休养' };
  }
}

function fill(t: string, d: Disciple, region: string, enemy = '') {
  return t.replaceAll('{name}', d.name).replaceAll('{region}', region).replaceAll('{enemy}', enemy);
}

function resolveEvent(g: GameState, d: Disciple, ev: EventDef, danger: number, regionName: string) {
  let out = ev.out;
  let text: string;
  let detail: string[] | undefined;
  if (ev.combat) {
    const eDef = pick(
      g,
      ENEMIES.filter((e) => e.minDanger <= danger),
    );
    const realm = clamp(danger - 1 + randInt(g, -1, 1), 0, 5);
    const foe = genDisciple(g, { quality: 32 + danger * 6, realm, skills: eDef.skills });
    g.nextId--; // 临时对象不占用 id
    foe.name = eDef.name;
    const A = toFighter(g, d),
      B = toFighter(g, foe, eDef.mult);
    const friend = expeditionFriend(g, d);
    if (friend) A.damageBonus = 0.15;
    const r = fight(g, A, B, fill(ev.text, d, regionName, eDef.name));
    if (friend) r.log.splice(1, 0, `${friend.name}从旁掩护，${d.name}伤害 +15%。`);
    applyAftermath(g, d, A, r.hpRatio[0], true);
    detail = r.log;
    if (r.winner === 0) {
      d.wins++;
      g.stats.battlesWon++;
      text = fill(ev.win!, d, regionName, eDef.name);
    } else {
      d.losses++;
      g.stats.battlesLost++;
      out = ev.loseOut ?? {};
      text = fill(ev.lose!, d, regionName, eDef.name);
    }
  } else {
    text = fill(ev.text, d, regionName);
  }
  const gains = applyOut(g, d, out, danger);
  if (d.injury >= 100) {
    if (danger >= 3 && chance(g, 0.35)) {
      die(g, d, `在${regionName}伤重不治`);
      log(g, '历练', `${text} ${d.name}伤重不治，客死他乡……`, detail, true);
      return;
    }
    d.injury = 95;
  }
  log(
    g,
    ev.combat ? '战斗' : '历练',
    `${text}${gains.length ? '（' + gains.join('，') + '）' : ''}`,
    detail,
    ev.lucky || ev.id === 'demon',
  );
  if (ev.lucky || ev.combat) addHistory(g, d, text);
}

export function applyOut(
  g: GameState,
  d: Disciple,
  o: EventDef['out'],
  danger: number,
  source: LedgerSource = 'expedition',
): string[] {
  const m = 0.6 + danger * 0.4;
  const res: string[] = [];
  const signed = (v: number) => (v >= 0 ? `+${v}` : String(v));
  const sc = (r: [number, number]) => Math.round(randRange(g, r) * m);
  if (o.silver) {
    const v = Math.max(-g.res.silver, sc(o.silver));
    adjustResource(g, source, 'silver', v);
    res.push(`银两${signed(v)}`);
  }
  if (o.herbs) {
    const v = Math.max(-g.res.herbs, sc(o.herbs));
    adjustResource(g, source, 'herbs', v);
    res.push(`药材${signed(v)}`);
  }
  if (o.iron) {
    const v = Math.max(-g.res.iron, sc(o.iron));
    adjustResource(g, source, 'iron', v);
    res.push(`精铁${signed(v)}`);
  }
  if (o.grain) {
    const v = Math.max(-g.res.grain, sc(o.grain));
    adjustResource(g, source, 'grain', v);
    res.push(`粮食${signed(v)}`);
  }
  if (o.fame) {
    const v = sc(o.fame);
    g.fame = Math.max(0, g.fame + v);
    d.fame = Math.max(0, d.fame + v);
    res.push(`声望${signed(v)}`);
  }
  if (o.cultivation) {
    const v = sc(o.cultivation);
    d.cultivation += v;
    res.push(`修为+${v}`);
  }
  if (o.injury) {
    const v = randRange(g, o.injury);
    d.injury = clamp(d.injury + v, 0, 100);
    res.push(`伤势${signed(v)}`);
  }
  if (o.mood) {
    const v = randRange(g, o.mood);
    d.mood = clamp(d.mood + v, 0, 100);
    res.push(`心情${signed(v)}`);
  }
  if (o.align) {
    const before = g.align;
    g.align = clamp(g.align + o.align, -100, 100);
    res.push(`正邪${signed(g.align - before)}`);
  }
  if (o.learn) {
    const s = d.skills.find((x) => x.level < skillDef(g, x.id).maxLevel);
    if (s) {
      const v = randRange(g, o.learn);
      s.progress += v;
      res.push(`${skillDef(g, s.id).name}进度+${v}`);
      levelUps(g, d);
    }
  }
  if (o.attr) {
    const k = pick(g, ATTR_KEYS);
    const v = randInt(g, 3, 8);
    d.attrs[k] = clamp(d.attrs[k] + v, 1, 100);
    res.push(`${ATTR_NAMES[k]}+${v}`);
  }
  if (o.item) {
    const id = pick(g, o.item);
    g.items[id] = (g.items[id] ?? 0) + 1;
    res.push(`获得${ITEM_MAP[id].name}`);
  }
  if (o.skillDrop !== undefined) {
    const s = dropSkill(g, clamp(danger + o.skillDrop + (rand(g) < d.attrs.fuyuan / 250 ? 1 : 0), 1, 5), source);
    if (s) res.push(s);
  }
  if (o.recruit) {
    const c = makeCandidate(g, 48, true);
    if (alive(g).length < capacity(g)) {
      c.disciple.joinedTurn = g.turn;
      g.disciples.push(c.disciple);
      assignAspiration(g, c.disciple);
      g.stats.recruited++;
      res.push(`${c.disciple.name}入门`);
    } else {
      g.candidates.push(c);
      res.push(`${c.disciple.name}在山门等候`);
    }
  }
  return res;
}

export function dropSkill(g: GameState, grade: number, source: LedgerSource): string | null {
  let pool = SKILLS.filter((s) => s.grade === grade && !g.library.includes(s.id));
  if (!pool.length) pool = SKILLS.filter((s) => s.grade <= grade && !g.library.includes(s.id));
  if (!pool.length) {
    adjustResource(g, source, 'silver', grade * 90);
    return `秘籍已全，折银${grade * 90}`;
  }
  const s = pick(g, pool);
  if (g.library.length >= libraryCap(g)) {
    const v = grade * grade * 30;
    adjustResource(g, source, 'silver', v);
    return `获得《${s.name}》但藏经阁已满，转卖得银${v}`;
  }
  g.library.push(s.id);
  log(g, '研习', `藏经阁新增秘籍《${s.name}》（${gradeLabel(g, s.id)}）！`, undefined, true);
  return `获得秘籍《${s.name}》`;
}

export function levelUps(g: GameState, d: Disciple) {
  for (const s of d.skills) {
    const def = skillDef(g, s.id);
    while (s.progress >= 100 && s.level < def.maxLevel) {
      s.progress -= 100;
      s.level++;
      if (s.level === 1) {
        log(g, '研习', `${d.name}学会了《${def.name}》。`);
        addHistory(g, d, `学会《${def.name}》`);
      } else if (s.level === def.maxLevel) {
        log(g, '研习', `${d.name}将《${def.name}》练至第${s.level}层，臻于化境！`, undefined, true);
        addHistory(g, d, `《${def.name}》大成`);
      } else if (def.grade >= 3 || s.level % 3 === 0)
        log(g, '研习', `${d.name}的《${def.name}》提升至第${s.level}层。`);
      if (def.type === '内功') {
        const before = d.mainNeigong;
        if (!before) d.mainNeigong = s.id;
        d.neili = Math.min(d.neili, maxNeili(g, d));
      }
    }
    if (s.level >= def.maxLevel) s.progress = 0;
  }
}

export function die(g: GameState, d: Disciple, reason: string) {
  d.alive = false;
  detachRelations(g, d, true);
  addHistory(g, d, reason);
  g.graveyard.push(d);
  g.disciples = g.disciples.filter((x) => x !== d);
  g.tournamentEntrants = g.tournamentEntrants.filter((x) => x !== d.id);
  g.stats.deaths++;
  if (d.rank === '掌门') succession(g);
}

export function succession(g: GameState) {
  const list = alive(g).sort((a, b) => b.realm - a.realm || b.loyalty - a.loyalty);
  if (!list.length) {
    g.gameOver = '门派后继无人，就此烟消云散。';
    return;
  }
  list[0].rank = '掌门';
  list[0].loyalty = 100;
  log(g, '人事', `${list[0].name}继任掌门之位，门派薪火相传。`, undefined, true);
}
