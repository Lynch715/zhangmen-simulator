import type { AttrKey, BuildingId, Rank, TaskKind } from '../engine/types';

export const ATTR_NAMES: Record<AttrKey, string> = {
  gengu: '根骨', wuxing: '悟性', shenfa: '身法', bili: '臂力', fuyuan: '福缘', xinxing: '心性',
};
export const ATTR_KEYS: AttrKey[] = ['gengu', 'wuxing', 'shenfa', 'bili', 'fuyuan', 'xinxing'];

// ===== 资质 =====
export const APTITUDES = [
  { name: '凡品', min: 0, color: '#8a8a8a' },
  { name: '良材', min: 270, color: '#4f9d5d' },
  { name: '英才', min: 330, color: '#3c7fc4' },
  { name: '奇才', min: 390, color: '#9a52c7' },
  { name: '天纵', min: 450, color: '#d4892a' },
];

// ===== 境界 =====
// need：突破所需修为；base：突破基础成功率；mult：战斗倍率；hp/neili：基础气血/内力
export const REALMS = [
  { name: '不入流', need: 200, base: 0.85, mult: 1.0, hp: 60, neili: 20, life: 0 },
  { name: '三流', need: 800, base: 0.7, mult: 1.25, hp: 120, neili: 50, life: 5 },
  { name: '二流', need: 2500, base: 0.55, mult: 1.6, hp: 220, neili: 100, life: 8 },
  { name: '一流', need: 8100, base: 0.4, mult: 2.05, hp: 350, neili: 180, life: 10 },
  { name: '绝顶', need: 36000, base: 0.28, mult: 2.6, hp: 500, neili: 300, life: 15 },
  { name: '宗师', need: 45000, base: 0.16, mult: 3.3, hp: 660, neili: 480, life: 20 },
  { name: '大宗师', need: Infinity, base: 0, mult: 4.2, hp: 850, neili: 750, life: 30 },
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
export const BUILDINGS: Record<BuildingId, { desc: string; base: { silver: number; iron?: number }; effect: (lv: number) => string }> = {
  正殿: { desc: '门派门面，决定弟子上限与拜师者质量', base: { silver: 300 }, effect: lv => `弟子上限 ${6 + lv * 4}` },
  练武场: { desc: '修炼加成', base: { silver: 200, iron: 10 }, effect: lv => `修炼 +${lv * 10}%，突破 +${lv}%` },
  藏经阁: { desc: '研习加成与秘籍收藏上限', base: { silver: 250 }, effect: lv => `研习 +${lv * 8}%，收藏上限 ${8 + lv * 5}` },
  丹房: { desc: '每月自动消耗药材炼制丹药', base: { silver: 300, iron: 20 }, effect: lv => lv ? `每月炼丹 ${lv} 炉` : '未建造' },
  药圃: { desc: '每旬产出药材', base: { silver: 150 }, effect: lv => `药材 +${lv * 3}/旬` },
  农田: { desc: '每旬产出粮食，农耕加成', base: { silver: 120 }, effect: lv => `粮食 +${lv * 4}/旬，农耕 +${lv * 15}%` },
  坊市: { desc: '每旬产出银两，经营加成，可购买秘籍', base: { silver: 250 }, effect: lv => `银两 +${lv * MARKET_INCOME}/旬，经营 +${lv * 15}%` },
  演武堂: { desc: '提高本派应战表现', base: { silver: 230, iron: 8 }, effect: lv => `大会与切磋伤害 +${lv * SPARRING_PER_LEVEL}%` },
  护山大阵: { desc: '门派战中庇护守山弟子', base: { silver: 320, iron: 15 }, effect: lv => `守方气血与攻防 +${lv * DEFENSE_PER_LEVEL}%` },
  铁匠铺: { desc: '每月消耗精铁打造兵器', base: { silver: 220, iron: 30 }, effect: lv => lv ? `每月打造 ${lv} 件` : '未建造' },
};
export const MAX_BUILDING_LEVEL = 10;
export const SPARRING_PER_LEVEL = 3;
export const DEFENSE_PER_LEVEL = 5;
export const AUCTION_MONTH = 10; // 冬月
export const MARKET_INCOME = 14;
export const wageFor = (rank: Rank, realm: number) => Math.round(RANKS[rank].wage * (1 + 0.2 * realm));
export const maintenance = (b: Record<BuildingId, number>) => Math.round(Object.values(b).reduce((s, lv) => s + Math.pow(lv, 1.6) * 5, 0));
export const RANK_LOYALTY: Record<Rank, number> = { 掌门: 50, 长老: 20, 亲传: 14, 内门: 7, 外门: 0 };
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const buildingCost = (id: BuildingId, lv: number) => {
  const b = BUILDINGS[id].base;
  const f = Math.pow(1.8, lv);
  return { silver: Math.round(b.silver * f), iron: Math.round(Math.max(lv >= 5 ? 8 : 0, b.iron ?? 0) * f) };
};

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
export const TOURNAMENT_TURN = 8 * 3 + 2; // 九月下旬
