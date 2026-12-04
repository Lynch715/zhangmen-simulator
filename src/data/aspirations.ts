import type { AttrKey, SkillType } from '../engine/types';

export type AspirationGoal =
  | { kind: 'realm'; level: number }
  | { kind: 'skill'; type: SkillType }
  | { kind: 'tournament'; place: 8 | 4 }
  | { kind: 'rank'; rank: '内门' | '亲传' | '长老' }
  | { kind: 'wins'; count: number }
  | { kind: 'revenge' }
  | { kind: 'quest'; questId: string };

export interface AspirationDef {
  id: string;
  title: string;
  goal: AspirationGoal;
  years?: number;
  weight: number;
  attribute: AttrKey;
  traits: string[];
  rewardTrait: string;
}

export const ASPIRATION_RULES = {
  soonTurns: 12,
  rewardLoyalty: 15,
  rewardMood: 20,
  traitChance: 0.1,
  stalledMood: 2,
  expiredLoyalty: 20,
  leaveBelow: 15,
  leaveChance: 0.25,
};

type AspirationRow = [string, string, AspirationGoal, number | undefined, number, AttrKey, string[], string];

const rows: AspirationRow[] = [
  ['reach-third', '跻身三流', { kind: 'realm', level: 1 }, 3, 8, 'gengu', ['勤奋', '沉稳'], '勤奋'],
  ['reach-second', '晋入二流', { kind: 'realm', level: 2 }, 6, 9, 'gengu', ['勤奋', '孤僻'], '沉稳'],
  ['reach-first', '十年内入一流', { kind: 'realm', level: 3 }, 10, 10, 'wuxing', ['勤奋', '武痴'], '沉稳'],
  ['reach-peak', '登临绝顶', { kind: 'realm', level: 4 }, undefined, 4, 'gengu', ['勤奋', '沉稳'], '沉稳'],
  ['master-sword', '一门剑法练至满层', { kind: 'skill', type: '剑法' }, 8, 8, 'wuxing', ['聪慧', '武痴'], '勤奋'],
  ['master-saber', '一门刀法练至满层', { kind: 'skill', type: '刀法' }, 8, 8, 'bili', ['武痴', '豪爽'], '勤奋'],
  ['master-palm', '一门拳掌练至满层', { kind: 'skill', type: '拳掌' }, 8, 8, 'bili', ['好胜', '武痴'], '勤奋'],
  ['master-lightness', '一门轻功练至满层', { kind: 'skill', type: '轻功' }, 8, 8, 'shenfa', ['聪慧', '孤僻'], '勤奋'],
  ['master-inner', '一门内功练至满层', { kind: 'skill', type: '内功' }, 8, 9, 'xinxing', ['沉稳', '武痴'], '沉稳'],
  ['tourney-eight', '打进武林大会八强', { kind: 'tournament', place: 8 }, 10, 6, 'shenfa', ['好胜', '侠义'], '豪爽'],
  [
    'tourney-four',
    '打进武林大会四强',
    { kind: 'tournament', place: 4 },
    undefined,
    3,
    'bili',
    ['好胜', '武痴'],
    '豪爽',
  ],
  ['rank-inner', '晋为内门弟子', { kind: 'rank', rank: '内门' }, 4, 8, 'xinxing', ['忠厚', '勤奋'], '忠厚'],
  ['rank-direct', '成为亲传弟子', { kind: 'rank', rank: '亲传' }, 8, 7, 'wuxing', ['忠厚', '好胜'], '忠厚'],
  ['rank-elder', '做到门中长老', { kind: 'rank', rank: '长老' }, undefined, 5, 'xinxing', ['忠厚', '沉稳'], '忠厚'],
  ['win-three', '赢下三场交手', { kind: 'wins', count: 3 }, 8, 8, 'bili', ['好胜', '豪爽'], '豪爽'],
  ['avenge-master', '为亡师报仇', { kind: 'revenge' }, undefined, 1, 'xinxing', ['忠厚', '侠义'], '沉稳'],
  [
    'find-family',
    '寻回失散的亲人',
    { kind: 'quest', questId: 'lost-family' },
    undefined,
    5,
    'fuyuan',
    ['侠义', '忠厚'],
    '豪爽',
  ],
];

export const ASPIRATIONS: AspirationDef[] = rows.map(
  ([id, title, goal, years, weight, attribute, traits, rewardTrait]) => ({
    id,
    title,
    goal,
    ...(years === undefined ? {} : { years }),
    weight,
    attribute,
    traits,
    rewardTrait,
  }),
);

export const ASPIRATION_RANK_REALM: Record<Extract<AspirationGoal, { kind: 'rank' }>['rank'], number> = {
  内门: 1,
  亲传: 2,
  长老: 3,
};
