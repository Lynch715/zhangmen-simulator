import { BALANCE, REALMS } from '../data/core';
import { ITEM_MAP } from '../data/items';
import { skillDef } from './skillCatalog';
import { attrFactor, mainNeigong, maxHp, maxNeili, traitMod } from './disciple';
import { clamp, pick, rand } from './rng';
import type { Disciple, GameState, SkillDef } from './types';

interface Attack {
  def: SkillDef;
  level: number;
  base: number;
}
export interface Fighter {
  name: string;
  hp: number;
  maxHp: number;
  neili: number;
  mult: number;
  shenfa: number;
  crit: number;
  defense: number;
  dodge: number;
  init: number;
  attacks: Attack[];
  weaponType?: string;
  weaponAtk: number;
  damageBonus?: number;
}

export function toFighter(g: GameState, d: Disciple, scale = 1): Fighter {
  const mult = REALMS[d.realm].mult * scale;
  const attacks: Attack[] = [];
  let dodge = 0,
    init = 0;
  for (const s of d.skills) {
    const def = skillDef(g, s.id);
    if (s.level <= 0) continue;
    if (def.type === '轻功') {
      dodge = Math.max(dodge, (def.power * s.level) / 1000);
      init = Math.max(init, s.level * 3);
      continue;
    }
    if (def.type === '内功') continue;
    attacks.push({
      def,
      level: s.level,
      base: def.power * (1 + s.level * 0.12) * attrFactor(d, def) * (1 + traitMod(d, 'combat')),
    });
  }
  if (!attacks.length)
    attacks.push({
      def: {
        id: 'fist',
        name: '王八拳',
        type: '拳掌',
        grade: 1,
        align: '中',
        scale: { bili: 1 },
        difficulty: 1,
        maxLevel: 1,
        power: 6,
        moves: ['乱拳', '胡抓', '猛扑'],
        desc: '',
      },
      level: 1,
      base: 6 * attrFactor(d, { scale: { bili: 1 } } as SkillDef),
    });
  const ng = mainNeigong(d);
  const w = d.weapon ? ITEM_MAP[d.weapon] : undefined;
  const hpMax = Math.round(maxHp(d) * scale);
  return {
    name: d.name,
    hp: Math.round(hpMax * (1 - d.injury / 200)),
    maxHp: hpMax,
    neili: d.neili,
    mult,
    shenfa: d.attrs.shenfa,
    crit: 0.05 + d.attrs.fuyuan / 1000,
    defense: (d.attrs.gengu * 0.05 + (ng ? ng.level * 0.8 : 0)) * mult,
    dodge,
    init: d.attrs.shenfa + init,
    attacks,
    weaponType: w?.weapon?.type,
    weaponAtk: w?.weapon?.atk ?? 0,
  };
}

export function sparringFighter(g: GameState, d: Disciple): Fighter {
  return { ...toFighter(g, d), damageBonus: (g.buildings['演武堂'] * BALANCE.sparringPerLevel) / 100 };
}

export interface FightResult {
  winner: 0 | 1;
  log: string[];
  hpRatio: [number, number];
  rounds: number;
}

const DMG_SCALE = 1;

export function fight(g: GameState, A: Fighter, B: Fighter, title?: string): FightResult {
  const f = [A, B];
  const log: string[] = [];
  if (title) log.push(title);
  log.push(`${A.name}（气血${A.hp} 内力${A.neili}） 对阵 ${B.name}（气血${B.hp} 内力${B.neili}）`);
  let first = A.init + rand(g) * 20 >= B.init + rand(g) * 20 ? 0 : 1;
  log.push(`${f[first].name}抢得先手。`);
  let round = 0;
  const MAX = 30;
  outer: for (round = 1; round <= MAX; round++) {
    for (const i of [first, 1 - first]) {
      const atk = f[i],
        dfn = f[1 - i];
      // 选招：按威力加权
      const a =
        atk.attacks.length === 1
          ? atk.attacks[0]
          : (() => {
              const tot = atk.attacks.reduce((s, x) => s + x.base, 0);
              let r = rand(g) * tot;
              for (const x of atk.attacks) {
                r -= x.base;
                if (r <= 0) return x;
              }
              return atk.attacks[0];
            })();
      const ultCost = a.def.grade * 25;
      const useUlt = !!a.def.ultimate && atk.neili >= ultCost && rand(g) < 0.22;
      const move = useUlt ? a.def.ultimate! : a.def.moves.length ? pick(g, a.def.moves) : a.def.name;
      if (useUlt) atk.neili -= ultCost;
      const hit = clamp(0.78 + (atk.shenfa - dfn.shenfa) * 0.004 - dfn.dodge, 0.3, 0.95);
      const head = `第${round}合 ${atk.name}使出【${a.def.name}】${useUlt ? '绝招' : ''}「${move}」`;
      if (rand(g) > hit) {
        log.push(`${head}，${dfn.name}身形一晃避了开去。`);
        continue;
      }
      const weapon =
        atk.weaponType && (atk.weaponType === a.def.type || (atk.weaponType === '拳掌' && a.def.type === '指法'))
          ? atk.weaponAtk
          : 0;
      let dmg = (a.base + weapon) * atk.mult * DMG_SCALE * (0.85 + rand(g) * 0.3);
      if (useUlt) dmg *= 1.6;
      const crit = rand(g) < atk.crit;
      if (crit) dmg *= 1.5;
      dmg = Math.max(dmg * 0.15, dmg - dfn.defense);
      dmg = Math.round(dmg * (1 + (atk.damageBonus ?? 0)));
      dfn.hp -= dmg;
      log.push(`${head}，${crit ? '正中要害，' : '击中'}${dfn.name}，伤 ${dmg}（${Math.max(0, dfn.hp)}/${dfn.maxHp}）`);
      if (dfn.hp <= 0) {
        log.push(`${dfn.name}支撑不住，败下阵来。`);
        break outer;
      }
    }
    first = A.init + rand(g) * 30 >= B.init + rand(g) * 30 ? 0 : 1;
  }
  let winner: 0 | 1;
  if (A.hp <= 0) winner = 1;
  else if (B.hp <= 0) winner = 0;
  else {
    winner = A.hp / A.maxHp >= B.hp / B.maxHp ? 0 : 1;
    log.push(`三十合未分胜负，${f[winner].name}略占上风，判胜。`);
  }
  return {
    winner,
    log,
    hpRatio: [Math.max(0, A.hp) / A.maxHp, Math.max(0, B.hp) / B.maxHp],
    rounds: Math.min(round, MAX),
  };
}

/** 战斗后同步内力与伤势回弟子 */
export function applyAftermath(g: GameState, d: Disciple, F: Fighter, hpRatio: number, lethal: boolean) {
  d.neili = clamp(F.neili, 0, maxNeili(g, d));
  const loss = (1 - hpRatio) * (lethal ? 70 : 30);
  d.injury = clamp(Math.round(d.injury + loss), 0, 100);
}
