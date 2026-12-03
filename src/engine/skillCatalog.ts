import { SKILL_MAP } from '../data/skills';
import type { GameState, SkillDef } from './types';

export function skillDef(g: GameState, id: string): SkillDef {
  return (Object.hasOwn(g.authoredSkills, id) ? g.authoredSkills[id].definition : undefined) ?? SKILL_MAP[id];
}
