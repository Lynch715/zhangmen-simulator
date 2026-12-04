import type { AttrKey, BuildingId, Rank, TaskKind } from '../engine/types';

export const ATTR_NAMES: Record<AttrKey, string> = {
  gengu: '根骨',
  wuxing: '悟性',
  shenfa: '身法',
  bili: '臂力',
  fuyuan: '福缘',
  xinxing: '心性',
};
export const ATTR_KEYS: AttrKey[] = ['gengu', 'wuxing', 'shenfa', 'bili', 'fuyuan', 'xinxing'];

// ===== 资质 =====
export const APTITUDES = [
  { name: '凡品', min: 0, color: 'var(--ink-3)' },
  { name: '良材', min: 270, color: 'var(--malachite)' },
  { name: '英才', min: 330, color: 'var(--azurite)' },
  { name: '奇才', min: 390, color: 'var(--indigo-ink)' },
  { name: '天纵', min: 450, color: 'var(--ochre)' },
];

// ===== 境界 =====
// need：突破所需修为；base：突破基础成功率；mult：战斗倍率；hp/neili：基础气血/内力
export const REALMS = [
  { name: '不入流', need: 200, base: 0.85, mult: 1.0, hp: 60, neili: 20, life: 0 },
  { name: '三流', need: 800, base: 0.7, mult: 1.25, hp: 120, neili: 50, life: 5 },
  { name: '二流', need: 2500, base: 0.55, mult: 1.6, hp: 220, neili: 100, life: 8 },
  { name: '一流', need: 8000, base: 0.4, mult: 2.05, hp: 350, neili: 180, life: 10 },
  { name: '绝顶', need: 36000, base: 0.28, mult: 2.6, hp: 500, neili: 300, life: 15 },
  { name: '宗师', need: 45000, base: 0.16, mult: 3.3, hp: 660, neili: 480, life: 20 },
  { name: '大宗师', need: null, base: 0, mult: 4.2, hp: 850, neili: 750, life: 30 },
];

// ===== 身份 =====
export const RANKS: Record<Rank, { gradeCap: number; wage: number; order: number }> = {
  掌门: { gradeCap: 5, wage: 0, order: 0 },
  长老: { gradeCap: 5, wage: 50, order: 1 },
  亲传: { gradeCap: 4, wage: 25, order: 2 },
  内门: { gradeCap: 3, wage: 12, order: 3 },
  外门: { gradeCap: 2, wage: 5, order: 4 },
};
export const RANK_LIMITS: Partial<Record<Rank, number>> = { 长老: 3, 亲传: 4 };

// ===== 差事 =====
export const TASKS: Record<TaskKind, { desc: string; stamina: number }> = {
  修炼: { desc: '打坐练气，积累修为与内力', stamina: -5 },
  研习: { desc: '研习藏经阁中的一门武学', stamina: -6 },
  农耕: { desc: '耕作门派田地，产出粮食', stamina: -10 },
  经营: { desc: '打理坊市生意，赚取银两', stamina: -6 },
  采药: { desc: '上山采药，获得药材', stamina: -10 },
  采矿: { desc: '开采矿石，获得精铁', stamina: -12 },
  历练: { desc: '下山闯荡江湖，3 旬后归来', stamina: -6 },
  休养: { desc: '养伤休息，恢复体力与心情', stamina: 30 },
  传功: { desc: '为研习同一武学的同门讲解，提升其进度', stamina: -5 },
};

// ===== 建筑 =====
export interface BuildingDef {
  desc: string;
  base: { silver: number; iron?: number };
  effect: string;
  unbuilt?: string;
  values: { base?: number; perLevel: number | keyof typeof BALANCE }[];
}
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  正殿: {
    desc: '门派门面，决定弟子上限与拜师者质量',
    base: { silver: 300 },
    effect: '弟子上限 {0}',
    values: [{ base: 6, perLevel: 4 }],
  },
  练武场: {
    desc: '修炼加成',
    base: { silver: 200, iron: 10 },
    effect: '修炼 +{0}%，突破 +{1}%',
    values: [{ perLevel: 10 }, { perLevel: 1 }],
  },
  藏经阁: {
    desc: '研习加成与秘籍收藏上限',
    base: { silver: 250 },
    effect: '研习 +{0}%，收藏上限 {1}',
    values: [{ perLevel: 8 }, { base: 8, perLevel: 5 }],
  },
  丹房: {
    desc: '每月自动消耗药材炼制丹药',
    base: { silver: 300, iron: 20 },
    effect: '每月炼丹 {0} 炉',
    unbuilt: '未建造',
    values: [{ perLevel: 1 }],
  },
  药圃: { desc: '每旬产出药材', base: { silver: 150 }, effect: '药材 +{0}/旬', values: [{ perLevel: 3 }] },
  农田: {
    desc: '每旬产出粮食，农耕加成',
    base: { silver: 120 },
    effect: '粮食 +{0}/旬，农耕 +{1}%',
    values: [{ perLevel: 4 }, { perLevel: 15 }],
  },
  坊市: {
    desc: '每旬产出银两，经营加成，可购买秘籍',
    base: { silver: 250 },
    effect: '银两 +{0}/旬，经营 +{1}%',
    values: [{ perLevel: 'marketIncome' }, { perLevel: 15 }],
  },
  演武堂: {
    desc: '提高本派应战表现',
    base: { silver: 230, iron: 8 },
    effect: '大会与切磋伤害 +{0}%',
    values: [{ perLevel: 'sparringPerLevel' }],
  },
  护山大阵: {
    desc: '门派战中庇护守山弟子',
    base: { silver: 320, iron: 15 },
    effect: '守方气血与攻防 +{0}%',
    values: [{ perLevel: 'defensePerLevel' }],
  },
  铁匠铺: {
    desc: '每月消耗精铁打造兵器',
    base: { silver: 220, iron: 30 },
    effect: '每月打造 {0} 件',
    unbuilt: '未建造',
    values: [{ perLevel: 1 }],
  },
};
export const BALANCE = {
  maxBuildingLevel: 10,
  sparringPerLevel: 3,
  defensePerLevel: 5,
  auctionMonth: 10, // 冬月
  marketIncome: 16,
  tournamentTurn: 26, // 九月下旬
};
export const RANK_LOYALTY: Record<Rank, number> = { 掌门: 50, 长老: 20, 亲传: 14, 内门: 7, 外门: 0 };
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];

// ===== 门派称号 =====
export const SECT_TITLES = [
  { name: '无名小派', fame: 0 },
  { name: '小有名气', fame: 500 },
  { name: '一方豪强', fame: 2500 },
  { name: '名门大派', fame: 8000 },
  { name: '武林泰斗', fame: 25000 },
];

export const XUN = ['上旬', '中旬', '下旬'];
export const MONTHS = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
