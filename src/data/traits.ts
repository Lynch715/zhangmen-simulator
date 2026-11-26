// 性格表。mod 中的数值为乘数加成（0.2 = +20%）或每旬增减量。
export interface TraitDef {
  name: string;
  desc: string;
  mod: {
    cultivate?: number;
    learn?: number;
    labor?: number;
    trade?: number;
    combat?: number;
    moodPerTurn?: number;
    loyaltyPerTurn?: number;
    wageSensitive?: number;
    luckEvent?: number;
    breakthrough?: number;
    heal?: number;
  };
  align?: number; // 对门派正邪的偏好影响
  exclusive?: string[];
}

export const TRAITS: TraitDef[] = [
  { name: '勤奋', desc: '修炼与研习 +20%', mod: { cultivate: 0.2, learn: 0.2 }, exclusive: ['懒散'] },
  {
    name: '懒散',
    desc: '修炼与研习 -20%，心情易好',
    mod: { cultivate: -0.2, learn: -0.2, moodPerTurn: 1 },
    exclusive: ['勤奋'],
  },
  { name: '聪慧', desc: '研习 +25%', mod: { learn: 0.25 } },
  { name: '愚钝', desc: '研习 -20%，劳作 +15%', mod: { learn: -0.2, labor: 0.15 } },
  { name: '好胜', desc: '战斗伤害 +10%', mod: { combat: 0.1 } },
  { name: '沉稳', desc: '突破成功率 +5%', mod: { breakthrough: 0.05 }, exclusive: ['急躁'] },
  { name: '急躁', desc: '修炼 +10%，突破 -6%', mod: { cultivate: 0.1, breakthrough: -0.06 }, exclusive: ['沉稳'] },
  { name: '侠义', desc: '正派门风下忠诚上升', mod: {}, align: 1, exclusive: ['阴狠'] },
  { name: '阴狠', desc: '邪派门风下忠诚上升，战斗 +5%', mod: { combat: 0.05 }, align: -1, exclusive: ['侠义'] },
  { name: '贪财', desc: '经营 +30%，对月钱敏感', mod: { trade: 0.3, wageSensitive: 1 } },
  { name: '忠厚', desc: '忠诚缓慢上升', mod: { loyaltyPerTurn: 0.4 }, exclusive: ['多疑'] },
  { name: '多疑', desc: '忠诚缓慢下降', mod: { loyaltyPerTurn: -0.3 }, exclusive: ['忠厚'] },
  { name: '豪爽', desc: '心情较好', mod: { moodPerTurn: 0.5 } },
  { name: '孤僻', desc: '修炼 +10%，心情较差', mod: { cultivate: 0.1, moodPerTurn: -0.5 } },
  { name: '福星', desc: '历练奇遇概率提升', mod: { luckEvent: 0.5 } },
  { name: '体弱', desc: '养伤较慢', mod: { heal: -0.4 }, exclusive: ['强健'] },
  { name: '强健', desc: '养伤更快，劳作 +10%', mod: { heal: 0.4, labor: 0.1 }, exclusive: ['体弱'] },
  { name: '武痴', desc: '研习 +15%，劳作 -30%', mod: { learn: 0.15, labor: -0.3 } },
];
export const TRAIT_MAP = Object.fromEntries(TRAITS.map((t) => [t.name, t]));
