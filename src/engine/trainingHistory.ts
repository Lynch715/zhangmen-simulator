import { skillDef } from './skillCatalog';
import type { Disciple, GameState } from './types';

export const TRAINING_HISTORY_LIMIT = 3;

export interface TrainingResult {
  cultivation: number;
  breakthrough: number;
  skills: Record<string, number>;
}

export interface TrainingTurn {
  turn: number;
  disciples: Record<string, TrainingResult>;
}

const round = (amount: number) => Math.round(amount * 100) / 100;

function skillPoints(g: GameState, d: Disciple) {
  return new Map(
    d.skills.map((skill) => {
      const maxLevel = skillDef(g, skill.id)?.maxLevel ?? Infinity;
      return [skill.id, Math.min(skill.level * 100 + skill.progress, maxLevel * 100)];
    }),
  );
}

export function captureTraining(g: GameState, members: Disciple[]) {
  return members.map((disciple) => ({ disciple, cultivation: disciple.cultivation, skills: skillPoints(g, disciple) }));
}

/** 只比较过旬前后的实际值，手动用药、创武等操作在本旬起点之前。 */
export function recordTraining(
  g: GameState,
  before: ReturnType<typeof captureTraining>,
  breakthroughAdjustments: ReadonlyMap<string, number>,
) {
  const disciples: Record<string, TrainingResult> = Object.fromEntries(
    before.map(({ disciple, cultivation, skills }) => {
      const after = skillPoints(g, disciple);
      const changes = Object.fromEntries(
        [...new Set([...skills.keys(), ...after.keys()])].flatMap((id) => {
          const delta = round((after.get(id) ?? 0) - (skills.get(id) ?? 0));
          return delta ? [[id, delta] as const] : [];
        }),
      );
      const breakthrough = breakthroughAdjustments.get(disciple.id) ?? 0;
      return [
        disciple.id,
        {
          cultivation: round(disciple.cultivation - cultivation - breakthrough),
          breakthrough: round(breakthrough),
          skills: changes,
        },
      ];
    }),
  );
  g.trainingHistory.push({ turn: g.turn, disciples });
  if (g.trainingHistory.length > TRAINING_HISTORY_LIMIT) g.trainingHistory.shift();
}
