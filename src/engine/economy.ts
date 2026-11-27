import { BALANCE, BUILDINGS, RANKS, TASKS } from '../data/core';
import { traitMod } from './disciple';
import type { BuildingId, Disciple, GameState, Rank } from './types';

export const wageFor = (rank: Rank, realm: number) => Math.round(RANKS[rank].wage * (1 + 0.2 * realm));
export const maintenance = (b: Record<BuildingId, number>) =>
  Math.round(Object.values(b).reduce((s, lv) => s + Math.pow(lv, 1.6) * 5, 0));
export const rankWage = (g: GameState) => g.disciples.reduce((s, d) => s + (d.alive ? wageFor(d.rank, d.realm) : 0), 0);

export function farmOutput(d: Disciple, level: number) {
  return (4 + d.attrs.bili / 12 + d.attrs.gengu / 20) * (1 + level * 0.15) * (1 + traitMod(d, 'labor'));
}

export function tradeOutput(d: Disciple, level: number) {
  return (6 + d.attrs.wuxing / 8 + d.attrs.fuyuan / 10) * (1 + level * 0.15) * (1 + traitMod(d, 'trade'));
}

export const fieldOutput = (g: GameState) => g.buildings['农田'] * 4;
export const marketOutput = (g: GameState) => g.buildings['坊市'] * BALANCE.marketIncome;
export const restInjury = (d: Disciple, injury: number) =>
  Math.max(0, Math.min(100, Math.round(injury - (12 + d.attrs.gengu / 10) * (1 + traitMod(d, 'heal')))));

const monthLength = 3;
type Livelihood = '经营' | '农耕';

function workOverMonth(g: GameState, d: Disciple, job: Livelihood, output: number) {
  let { injury, stamina } = d;
  return Array.from({ length: monthLength }, (_, offset) => {
    if (d.expedition) return 0;
    if (g.retreat?.discipleId === d.id && g.turn + offset < g.retreat.until) {
      stamina = Math.min(100, stamina + 5);
      return 0;
    }
    const resting = injury >= 80 || stamina <= 5;
    if (resting) injury = restInjury(d, injury);
    stamina = Math.min(100, Math.max(0, stamina + (resting ? TASKS['休养'].stamina : TASKS[job].stamina + 3)));
    injury = Math.max(0, injury - 2);
    return resting ? 0 : output;
  });
}

function estimateIncome(
  g: GameState,
  members: Disciple[],
  job: Livelihood,
  fixed: number,
  expense: number,
  estimate: (d: Disciple) => number,
) {
  const shifts = members.map((d) => ({ d, amounts: workOverMonth(g, d, job, estimate(d)) }));
  const total = Array<number>(monthLength).fill(0);
  const add = (amounts: number[]) =>
    amounts.forEach((v, i) => {
      total[i] += v;
    });
  for (const { d, amounts } of shifts) if (d.task.kind === job) add(amounts);
  const incomeByTurn = total.map((amount) => Math.round(amount + fixed));
  const monthlyIncome = () => total.reduce((n, amount) => n + Math.round(amount + fixed), 0);
  const income = monthlyIncome();
  let additionalWorkers: number | null = null;
  if (income < expense) {
    const candidates = shifts
      .filter(
        ({ d }) => d.task.kind !== '经营' && d.task.kind !== '农耕' && !d.expedition && g.retreat?.discipleId !== d.id,
      )
      .map(({ amounts }) => ({ amounts, value: amounts.reduce((n, v) => n + v, 0) }))
      .filter(({ value }) => value > 0)
      .sort((a, b) => b.value - a.value);
    for (const [i, { amounts }] of candidates.entries()) {
      add(amounts);
      if (monthlyIncome() >= expense) {
        additionalWorkers = i + 1;
        break;
      }
    }
  }
  return { laborIncome: income - fixed * monthLength, net: income - expense, additionalWorkers, incomeByTurn };
}

const monthsOfStock = (stock: number, net: number) => (net < 0 ? Math.max(0, stock) / -net : Infinity);

/** 未来三旬固定收支。按现有人员、差事、建筑及可预见的休养估算。 */
export function forecastMonth(g: GameState) {
  const members = g.disciples.filter((d) => d.alive);
  const expense = { wages: rankWage(g), maintenance: maintenance(g.buildings) };
  const due = expense.wages + expense.maintenance;
  const market = marketOutput(g);
  const silver = estimateIncome(g, members, '经营', market, due, (d) => tradeOutput(d, g.buildings['坊市']));
  const turns = monthLength - (g.turn % monthLength);
  const available = g.res.silver + silver.incomeByTurn.slice(0, turns).reduce((n, income) => n + income, 0);
  const fields = fieldOutput(g);
  const consumption = members.length * monthLength;
  const grain = estimateIncome(g, members, '农耕', fields, consumption, (d) => farmOutput(d, g.buildings['农田']));
  return {
    income: { trade: silver.laborIncome, market: market * monthLength },
    expense,
    net: silver.net,
    monthsLeft: monthsOfStock(g.res.silver, silver.net),
    additionalWorkers: silver.additionalWorkers,
    nextPayroll: { turns, due, available, shortfall: Math.max(0, due - available) },
    grain: {
      income: { farming: grain.laborIncome, fields: fields * monthLength },
      consumption,
      net: grain.net,
      monthsLeft: monthsOfStock(g.res.grain, grain.net),
      additionalWorkers: grain.additionalWorkers,
    },
  };
}

export function forecastUpgrade(g: GameState, id: BuildingId) {
  const level = g.buildings[id];
  const silver = g.res.silver - buildingCost(id, level).silver;
  const upgraded = { ...g, buildings: { ...g.buildings, [id]: level + 1 }, res: { ...g.res, silver } };
  const { monthsLeft, nextPayroll } = forecastMonth(upgraded);
  return { silver, monthsLeft, payrollShortfall: nextPayroll.shortfall };
}

export function buildingCost(id: BuildingId, lv: number) {
  const b = BUILDINGS[id].base;
  const f = Math.pow(1.8, lv);
  return { silver: Math.round(b.silver * f), iron: Math.round(Math.max(lv >= 5 ? 8 : 0, b.iron ?? 0) * f) };
}

export function buildingEffect(id: BuildingId, lv: number) {
  const b = BUILDINGS[id];
  if (!lv && b.unbuilt) return b.unbuilt;
  return b.effect.replace(/\{(\d+)\}/g, (_, token: string) => {
    const field = b.values[Number(token)];
    const perLevel = typeof field.perLevel === 'number' ? field.perLevel : BALANCE[field.perLevel];
    return String((field.base ?? 0) + lv * perLevel);
  });
}
