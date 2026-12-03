import { SKILL_MAP } from '../data/skills';
import { addHistory, studyRequirements } from './disciple';
import { adjustResource } from './ledger';
import { clamp } from './rng';
import type { AuthoredSkill, CreationStyle, Disciple, GameState, SkillDef } from './types';
import { alive, libraryCap, log, playerAlign } from './world';

export const CREATION_LIMIT = 12;
export const CREATION_STYLES = {
  传习: { power: 0.9, difficulty: 0.8 },
  精研: { power: 1.12, difficulty: 1.2 },
} satisfies Record<CreationStyle, { power: number; difficulty: number }>;

interface CreationRequest {
  authorId: string;
  sourceId: string;
  name: string;
  style: CreationStyle;
}

export const creationCost = (grade: SkillDef['grade']) => ({ silver: grade * 400, cultivation: grade * 100 });

function creatorBlock(d: Disciple) {
  if (d.rank !== '掌门' && d.rank !== '长老' && d.rank !== '亲传') return '须由掌门、长老或亲传创武';
  if (d.realm < 3) return '创武者须达一流';
  if (d.attrs.wuxing < 55) return '创武者悟性须达 55';
  if (d.expedition || d.injury >= 50) return '创武者须在山且伤势低于 50';
  return '';
}

function creationSources(g: GameState, d: Disciple) {
  return d.skills.flatMap((learned) => {
    if (
      Object.hasOwn(g.authoredSkills, learned.id) ||
      !Object.hasOwn(SKILL_MAP, learned.id) ||
      !g.library.includes(learned.id)
    )
      return [];
    const source = SKILL_MAP[learned.id];
    return learned.level >= Math.ceil(source.maxLevel / 2) && !studyRequirements(d, source) ? [source] : [];
  });
}

export function creationCandidates(g: GameState) {
  return alive(g)
    .filter((d) => !creatorBlock(d))
    .map((author) => ({ author, sources: creationSources(g, author) }))
    .filter(({ sources }) => sources.length > 0);
}

export function creationBlock(g: GameState) {
  if (g.gameOver) return '本局已结束';
  if (g.retreat) return '掌门正在闭关';
  if (g.buildings['藏经阁'] < 3) return '藏经阁须达 3 级';
  if (Object.keys(g.authoredSkills).length >= CREATION_LIMIT) return `本派已创满 ${CREATION_LIMIT} 门武学`;
  if (g.library.length >= libraryCap(g)) return '藏经阁已满';
  return '';
}

export function previewCreation(source: SkillDef, style: CreationStyle) {
  const tuning = CREATION_STYLES[style];
  const power = clamp(Math.round(source.power * tuning.power), 0, 1000000);
  const difficulty = clamp(Math.round(source.difficulty * tuning.difficulty * 100) / 100, 0.01, 100);
  return { power, difficulty, ...creationCost(source.grade) };
}

function blueprint(g: GameState, source: SkillDef, name: string, style: CreationStyle, id: string): SkillDef {
  const { power, difficulty } = previewCreation(source, style);
  return {
    ...structuredClone(source),
    id,
    name,
    align: playerAlign(g),
    power,
    difficulty,
    moves: source.moves.map((_, index) => `${name}·第${index + 1}式`),
    ultimate: source.ultimate ? `${name}·绝式` : undefined,
    desc: `由《${source.name}》${style}而成。`,
  };
}

function createId(g: GameState) {
  let sequence = g.nextId;
  while (Object.hasOwn(SKILL_MAP, `created-${sequence}`) || Object.hasOwn(g.authoredSkills, `created-${sequence}`))
    sequence++;
  return sequence;
}

export function createSkill(g: GameState, request: CreationRequest) {
  const blocked = creationBlock(g);
  if (blocked) return '×' + blocked;
  if (!Object.hasOwn(CREATION_STYLES, request.style)) return '×请选择创武方向';
  const name = request.name.normalize('NFKC').trim();
  if (!name || [...name].length > 24 || /[\p{Cc}\p{Cf}]/u.test(name)) return '×请输入 1–24 字的武学名';
  const usedName = [
    ...Object.values(SKILL_MAP),
    ...Object.values(g.authoredSkills).map((entry) => entry.definition),
  ].some((skill) => skill.name.normalize('NFKC').toLowerCase() === name.toLowerCase());
  if (usedName) return '×武学名已被使用';
  const author = alive(g).find((d) => d.id === request.authorId);
  if (!author) return '×无此创武者';
  const unavailable = creatorBlock(author);
  if (unavailable) return '×' + unavailable;
  const source = creationSources(g, author).find((s) => s.id === request.sourceId);
  if (!source) return '×须选藏经阁已收录且已学至半数层的原传武学';
  const cost = creationCost(source.grade);
  if (g.res.silver < cost.silver || author.cultivation < cost.cultivation)
    return `×需银两 ${cost.silver}、创武者修为 ${cost.cultivation}`;

  const sequence = createId(g);
  const id = `created-${sequence}`;
  const definition = blueprint(g, source, name, request.style, id);
  const entry: AuthoredSkill = {
    definition,
    author: author.name,
    source: source.name,
    style: request.style,
    turn: g.turn,
  };
  g.nextId = sequence + 1;
  adjustResource(g, 'creation', 'silver', -cost.silver);
  author.cultivation -= cost.cultivation;
  author.skills.push({ id, level: 1, progress: 0 });
  g.authoredSkills[id] = entry;
  g.library.push(id);
  const text = `${author.name}自创《${name}》，秘笈已收入藏经阁。`;
  log(
    g,
    '研习',
    text,
    [
      `源于《${source.name}》，取${request.style}之道。`,
      `银两 -${cost.silver}，创武者修为 -${cost.cultivation}，新武学一层。`,
    ],
    true,
  );
  addHistory(g, author, `自创《${name}》`);
  return text;
}
