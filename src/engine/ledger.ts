import type { GameState, Resources } from './types';

export const RESOURCE_NAMES = { silver: '银两', grain: '粮食', herbs: '药材', iron: '精铁' } as const;
export type ResourceKey = keyof Resources;
export const RESOURCE_KEYS = Object.keys(RESOURCE_NAMES) as ResourceKey[];

export const LEDGER_SOURCES = {
  labor: '弟子差事',
  buildings: '建筑产出',
  rations: '口粮',
  wages: '实发月钱',
  maintenance: '建筑维护',
  wageShortfall: '欠薪时扣减',
  stockAdjustment: '负库存归零',
  recruits: '招徒安家银',
  construction: '建筑建造与升级',
  market: '坊市买卖',
  auction: '拍卖会',
  manuals: '秘籍购入与转卖',
  creation: '自创武学',
  alchemy: '丹房炼制',
  forge: '铁匠铺打造',
  diplomacy: '门派往来',
  expedition: '弟子历练',
  quest: '奇遇',
  sectEvent: '门务事件',
  war: '门派战事',
  tournament: '武林大会',
} as const;
export type LedgerSource = keyof typeof LEDGER_SOURCES;
type ResourceFlow = Partial<Record<ResourceKey, [income: number, expense: number]>>;

export interface LedgerMonth {
  turn: number;
  opening: Resources;
  flows: Partial<Record<LedgerSource, ResourceFlow>>;
}

export const LEDGER_MONTH_LIMIT = 13;

export function openingLedgerMonth(turn: number, res: Resources): LedgerMonth {
  return { turn, opening: { ...res }, flows: {} };
}

export function openLedgerMonth(g: GameState): LedgerMonth {
  const last = g.ledger.at(-1);
  if (last && Math.floor(last.turn / 3) === Math.floor(g.turn / 3)) return last;
  const entry = openingLedgerMonth(g.turn, g.res);
  g.ledger.push(entry);
  if (g.ledger.length > LEDGER_MONTH_LIMIT) g.ledger.shift();
  return entry;
}

/** 与实际资源变动同时入账。调用处决定费用、舍入和库存边界。 */
export function adjustResource(g: GameState, source: LedgerSource, key: ResourceKey, delta: number) {
  if (delta === 0) return;
  const month = openLedgerMonth(g);
  const flows = (month.flows[source] ??= {});
  const totals = (flows[key] ??= [0, 0]);
  if (delta > 0) totals[0] += delta;
  else totals[1] -= delta;
  g.res[key] += delta;
}

export function ledgerReport(month: LedgerMonth, key: ResourceKey) {
  const sources = (Object.keys(LEDGER_SOURCES) as LedgerSource[]).flatMap((source) => {
    const amounts = month.flows[source]?.[key];
    return amounts ? [{ source, income: amounts[0], expense: amounts[1], net: amounts[0] - amounts[1] }] : [];
  });
  const income = sources.reduce((sum, flow) => sum + flow.income, 0);
  const expense = sources.reduce((sum, flow) => sum + flow.expense, 0);
  const net = income - expense;
  return { sources, income, expense, net, opening: month.opening[key], closing: month.opening[key] + net };
}
