import type { Attrs, SkillType } from '../engine/types';

export interface ItemDef {
  id: string;
  name: string;
  kind: '丹药' | '兵器';
  grade: number;
  desc: string;
  price: number;
  /** 丹药效果 */
  use?: {
    heal?: number;
    cultivation?: number;
    neili?: number;
    breakthrough?: number;
    attr?: number;
    mood?: number;
    attrs?: Partial<Attrs>;
    lifespan?: number;
  };
  /** 兵器 */
  weapon?: { type: SkillType; atk: number };
  /** 炼制/打造消耗 */
  craft?: { herbs?: number; iron?: number };
}

export const ITEMS: ItemDef[] = [
  {
    id: 'jinchuang',
    name: '金创药',
    kind: '丹药',
    grade: 1,
    desc: '伤势 -30',
    price: 30,
    use: { heal: 30 },
    craft: { herbs: 6 },
  },
  {
    id: 'huichun',
    name: '回春丹',
    kind: '丹药',
    grade: 2,
    desc: '伤势 -70，心情 +10',
    price: 120,
    use: { heal: 70, mood: 10 },
    craft: { herbs: 20 },
  },
  {
    id: 'peiyuan',
    name: '培元丹',
    kind: '丹药',
    grade: 2,
    desc: '修为 +150',
    price: 200,
    use: { cultivation: 150 },
    craft: { herbs: 25 },
  },
  {
    id: 'dahuan',
    name: '大还丹',
    kind: '丹药',
    grade: 4,
    desc: '修为 +800，内力回满',
    price: 1500,
    use: { cultivation: 800, neili: 9999 },
    craft: { herbs: 120 },
  },
  {
    id: 'pojing',
    name: '破境丹',
    kind: '丹药',
    grade: 3,
    desc: '下次突破成功率 +20%',
    price: 600,
    use: { breakthrough: 0.2 },
    craft: { herbs: 60 },
  },
  {
    id: 'xisui',
    name: '洗髓丹',
    kind: '丹药',
    grade: 4,
    desc: '随机一项先天属性 +3~6',
    price: 2500,
    use: { attr: 1 },
    craft: { herbs: 150 },
  },
  {
    id: 'jiuhua',
    name: '九花玉露丸',
    kind: '丹药',
    grade: 3,
    desc: '心情 +40，伤势 -40',
    price: 400,
    use: { mood: 40, heal: 40 },
    craft: { herbs: 40 },
  },

  {
    id: 'yijin',
    name: '易筋丹',
    kind: '丹药',
    grade: 3,
    desc: '根骨 +2',
    price: 550,
    use: { attrs: { gengu: 2 } },
    craft: { herbs: 70 },
  },
  {
    id: 'qingxin',
    name: '清心丹',
    kind: '丹药',
    grade: 3,
    desc: '心性 +2',
    price: 550,
    use: { attrs: { xinxing: 2 } },
    craft: { herbs: 70 },
  },
  {
    id: 'yanshou',
    name: '延寿丹',
    kind: '丹药',
    grade: 4,
    desc: '寿元 +5 年',
    price: 2200,
    use: { lifespan: 5 },
    craft: { herbs: 180 },
  },
  {
    id: 'jiuzhuan',
    name: '九转还魂丹',
    kind: '丹药',
    grade: 5,
    desc: '伤势 -100，寿元 +5 年',
    price: 7800,
    use: { heal: 100, lifespan: 5 },
  },

  {
    id: 'tiejian',
    name: '精铁剑',
    kind: '兵器',
    grade: 1,
    desc: '剑法 +8',
    price: 80,
    weapon: { type: '剑法', atk: 8 },
    craft: { iron: 12 },
  },
  {
    id: 'gangdao',
    name: '百炼钢刀',
    kind: '兵器',
    grade: 1,
    desc: '刀法 +8',
    price: 80,
    weapon: { type: '刀法', atk: 8 },
    craft: { iron: 12 },
  },
  {
    id: 'qimei',
    name: '齐眉棍',
    kind: '兵器',
    grade: 1,
    desc: '棍法 +7',
    price: 60,
    weapon: { type: '棍法', atk: 7 },
    craft: { iron: 8 },
  },
  {
    id: 'qingfengjian',
    name: '青锋剑',
    kind: '兵器',
    grade: 2,
    desc: '剑法 +16',
    price: 400,
    weapon: { type: '剑法', atk: 16 },
    craft: { iron: 40 },
  },
  {
    id: 'ziyindao',
    name: '紫金刀',
    kind: '兵器',
    grade: 2,
    desc: '刀法 +16',
    price: 400,
    weapon: { type: '刀法', atk: 16 },
    craft: { iron: 40 },
  },
  {
    id: 'hushou',
    name: '精钢护手',
    kind: '兵器',
    grade: 2,
    desc: '拳掌/指法 +12',
    price: 300,
    weapon: { type: '拳掌', atk: 12 },
    craft: { iron: 30 },
  },
  {
    id: 'yitian',
    name: '倚天剑',
    kind: '兵器',
    grade: 5,
    desc: '剑法 +45',
    price: 11500,
    weapon: { type: '剑法', atk: 45 },
  },
  {
    id: 'tulong',
    name: '屠龙刀',
    kind: '兵器',
    grade: 5,
    desc: '刀法 +48',
    price: 11500,
    weapon: { type: '刀法', atk: 48 },
  },
];
export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
