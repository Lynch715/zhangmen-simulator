// ===== 核心类型定义 =====
import type { GameMod } from './gameData';
import type { LedgerMonth } from './ledger';
import type { TrainingTurn } from './trainingHistory';

export type AttrKey = 'gengu' | 'wuxing' | 'shenfa' | 'bili' | 'fuyuan' | 'xinxing';
export type Attrs = Record<AttrKey, number>;

export type SkillType = '内功' | '拳掌' | '剑法' | '刀法' | '棍法' | '腿法' | '指法' | '轻功' | '暗器';
export type Alignment = '正' | '中' | '邪';

export interface EventCondition {
  region?: string;
  alignments?: Alignment[];
  attrs?: Partial<Attrs>;
  realm?: number;
  item?: string;
}

export interface SkillDef {
  id: string;
  name: string;
  type: SkillType;
  grade: 1 | 2 | 3 | 4 | 5;
  align: Alignment;
  /** 属性系数：伤害/效果由这些属性加权 */
  scale: Partial<Attrs>;
  /** 研习难度，1.0 为标准 */
  difficulty: number;
  maxLevel: number;
  /** 外功基础威力；内功为内力上限加成；轻功为闪避加成 */
  power: number;
  /** 内功：修为速度加成（每层） */
  cultivateBonus?: number;
  moves: string[];
  ultimate?: string;
  req?: { realm?: number; attrs?: Partial<Attrs> };
  desc: string;
}

export type CreationStyle = '传习' | '精研';

export interface AuthoredSkill {
  definition: SkillDef;
  author: string;
  source: string;
  style: CreationStyle;
  turn: number;
}

export interface LearnedSkill {
  id: string;
  level: number;
  progress: number; // 0-100
}

export type Rank = '掌门' | '长老' | '亲传' | '内门' | '外门';

export type TaskKind = '修炼' | '研习' | '农耕' | '经营' | '采药' | '采矿' | '历练' | '休养' | '传功';

export interface Assignment {
  kind: TaskKind;
  skillId?: string; // 研习 / 传功 用
  regionId?: string; // 历练用
}

export interface Aspiration {
  id: string;
  start: number;
  deadline?: number;
  status: 'active' | 'fulfilled' | 'expired';
  /** 已达最高进度，范围为 0–1。 */
  progress: number;
  baseline: number; // 初始进度
  winsAtStart?: number;
  halfway?: 'advanced' | 'stalled';
  /** 亡师之仇对应的对方门派 ID。 */
  rivalId?: string;
}

export interface Disciple {
  id: string;
  name: string;
  gender: '男' | '女';
  age: number;
  lifespan: number;
  attrs: Attrs;
  traits: string[];
  rank: Rank;
  realm: number;
  cultivation: number; // 当前境界修为
  neili: number;
  stamina: number;
  injury: number;
  mood: number;
  loyalty: number;
  fame: number;
  wins: number;
  losses: number;
  skills: LearnedSkill[];
  mainNeigong?: string;
  weapon?: string; // item id
  task: Assignment;
  masterId?: string;
  aspiration?: Aspiration;
  expedition?: { regionId: string; remaining: number };
  joinedTurn: number;
  /** 突破失败次数（瓶颈） */
  bottleneck: number;
  /** 破境丹加成 */
  btBoost: number;
  history: string[];
  alive: boolean;
  /** 来源门派（AI 门派成员用） */
  sectId?: string;
}

export interface Candidate {
  disciple: Disciple;
  cost: number;
  /** 模糊显示区间 */
  view: Record<AttrKey, [number, number]>;
}

export interface Resources {
  silver: number;
  grain: number;
  herbs: number;
  iron: number;
}

export type BuildingId =
  '正殿' | '练武场' | '藏经阁' | '丹房' | '药圃' | '农田' | '坊市' | '铁匠铺' | '演武堂' | '护山大阵';

export interface RivalSect {
  id: string;
  name: string;
  align: Alignment;
  region: string;
  power: number;
  fame: number;
  relation: number;
  allied: boolean;
  skills: string[];
  members: Disciple[];
  desc: string;
  /** 下次可拜访的回合 */
  cooldown: number;
  warUntil?: number;
  invitationUntil?: number;
  warPenaltyUntil?: number;
}

export type LogKind =
  | '系统'
  | '修炼'
  | '研习'
  | '劳作'
  | '历练'
  | '战斗'
  | '突破'
  | '招徒'
  | '江湖'
  | '大会'
  | '经营'
  | '人事'
  | '战事'
  | '奇遇'
  | '旬报';

export interface LogEntry {
  turn: number;
  kind: LogKind;
  text: string;
  detail?: string[];
  important?: boolean;
}

export interface TournamentResult {
  year: number;
  rounds: {
    a: string;
    b: string;
    aId: string;
    bId: string;
    winnerId?: string;
    aSect: string;
    bSect: string;
    log: string[];
  }[][];
  champion: string;
  championId?: string;
  championSect: string;
  playerBest: string;
}

export interface Relation {
  a: string;
  b: string;
  kind: '师徒' | '同门挚友' | '宿敌' | '情缘';
  value: number;
}

export interface WarResult {
  id: number;
  turn: number;
  rivalId: string;
  rivalName: string;
  defending: boolean;
  won: boolean;
  detail: string[];
  lootSkill?: string;
  concessions: string[];
  claimedSkill?: string;
}

export interface PendingDecision {
  id: number;
  kind: '奇遇' | '山门' | '外交';
  eventId: string;
  step: number;
  expires: number;
  discipleId?: string;
  region?: string;
  rivalId?: string;
}

export interface YearRecord {
  year: number;
  silver: number;
  grain: number;
  fame: number;
  members: number;
  realms: number[];
  rank: number;
  sects: number;
}

export interface GameState {
  version: number;
  seed: number;
  mod?: GameMod;
  history: YearRecord[];
  trainingHistory: TrainingTurn[];
  tutorialDismissed: number;
  pauseOnSeasonDecision: boolean;
  rngState: number;
  turn: number; // 0-based, 36 per year
  sectName: string;
  align: number; // -100..100
  fame: number;
  res: Resources;
  ledger: LedgerMonth[];
  items: Record<string, number>;
  buildings: Record<BuildingId, number>;
  library: string[];
  authoredSkills: Record<string, AuthoredSkill>;
  disciples: Disciple[];
  graveyard: Disciple[];
  candidates: Candidate[];
  rivals: RivalSect[];
  log: LogEntry[];
  tournaments: TournamentResult[];
  wars: WarResult[];
  warPenaltyUntil: number;
  relations: Relation[];
  decisions: PendingDecision[];
  completedQuests: string[];
  questCooldownUntil?: number;
  grainScarcityUntil: number;
  leadershipReady: number;
  retreat?: { discipleId: string; until: number };
  tournamentEntrants: string[];
  alchemyRecipe?: string;
  auction: { year: number; items: string[] };
  market: { skills: string[]; items: string[] };
  stats: {
    recruited: number;
    breakthroughs: number;
    battlesWon: number;
    battlesLost: number;
    deaths: number;
    deserted: number;
  };
  nextId: number;
  gameOver?: string;
}
