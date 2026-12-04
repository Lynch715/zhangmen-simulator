import type { GameData } from './gameData';
import { LEDGER_MONTH_LIMIT, LEDGER_SOURCES, RESOURCE_KEYS } from './ledger';
import { TRAINING_HISTORY_LIMIT } from './trainingHistory';
import type { EventCondition } from './types';

type Check = (value: unknown, path: string) => void;
type Fields = Record<string, Check>;

function invalid(path: string, reason: string): never {
  throw new Error(`${path}：${reason}`);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path, '须为对象');
  return value as Record<string, unknown>;
}

const object =
  (fields: Fields): Check =>
  (value, path) => {
    const row = record(value, path);
    for (const key of Object.keys(row)) {
      if (!Object.hasOwn(fields, key)) invalid(`${path}.${key}`, '未知字段');
    }
    for (const [key, check] of Object.entries(fields)) check(row[key], `${path}.${key}`);
  };

const map =
  (check: Check): Check =>
  (value, path) => {
    for (const [key, item] of Object.entries(record(value, path))) {
      id(key, `${path}.${key}`);
      check(item, `${path}.${key}`);
    }
  };

const optional =
  (check: Check): Check =>
  (value, path) => {
    if (value !== undefined) check(value, path);
  };

const list =
  (check: Check, min = 0, max = 5000): Check =>
  (value, path) => {
    if (!Array.isArray(value) || value.length < min || value.length > max) {
      invalid(path, min === max ? `须为长度 ${min} 的数组` : `须为包含 ${min}–${max} 项的数组`);
    }
    value.forEach((entry, i) => check(entry, `${path}[${i}]`));
  };

const number =
  (min: number, max: number, integer = false): Check =>
  (value, path) => {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      (integer && !Number.isInteger(value))
    ) {
      invalid(path, `须为 ${min}–${max} 的${integer ? '整数' : '数值'}`);
    }
  };

const int = (min: number, max: number) => number(min, max, true);
const oneOf =
  (values: string[]): Check =>
  (value, path) => {
    if (typeof value !== 'string' || !values.includes(value)) invalid(path, `须为 ${values.join('、')} 之一`);
  };
const str: Check = (value, path) => {
  if (typeof value !== 'string' || !value.trim()) invalid(path, '须为非空文字');
};
const id: Check = (value, path) => {
  str(value, path);
  if (Object.hasOwn(Object.prototype, value as string) || value === 'prototype') invalid(path, '使用了保留名称');
};
const bool: Check = (value, path) => {
  if (typeof value !== 'boolean') invalid(path, '须为 true 或 false');
};

const keys = ['gengu', 'wuxing', 'shenfa', 'bili', 'fuyuan', 'xinxing'];
const ranks = ['掌门', '长老', '亲传', '内门', '外门'];
const tasks = ['修炼', '研习', '农耕', '经营', '采药', '采矿', '历练', '休养', '传功'];
const buildings = ['正殿', '练武场', '藏经阁', '丹房', '药圃', '农田', '坊市', '铁匠铺', '演武堂', '护山大阵'];
const fromKeys = (names: string[], check: Check) => Object.fromEntries(names.map((k) => [k, check]));
const forKeys = (names: string[], check: Check) => object(fromKeys(names, check));
const grade = int(1, 5);
const realm = int(0, 6);
const amount = int(0, 1000000);
const align = oneOf(['正', '中', '邪']);
const skillType = oneOf(['内功', '拳掌', '剑法', '刀法', '棍法', '腿法', '指法', '轻功', '暗器']);
const portraitPath: Check = (value, path) => {
  if (
    typeof value !== 'string' ||
    value.length > 4096 ||
    !/^[Mm]\s*[-+.\d][AaCcEeHhLlMmQqSsTtVvZz\d.,+\s-]+$/.test(value)
  )
    invalid(path, '须为以 M 起笔的 SVG 路径坐标，最多 4096 字符');
};
const portraitOutline = { id, d: portraitPath };
const portraitGender = oneOf(['男', '女']);
const range = list(int(-100000, 100000), 2, 2);
const attrRequirements = forKeys(keys, optional(int(1, 100)));
const eventCondition = optional(
  object({
    region: optional(id),
    alignments: optional(list(align, 1, 3)),
    attrs: optional(attrRequirements),
    realm: optional(realm),
    item: optional(id),
  }),
);

const effectFields = {
  ...fromKeys(['fame', 'silver', 'herbs', 'iron', 'grain', 'injury', 'cultivation', 'mood', 'learn'], optional(range)),
  attr: optional(bool),
  recruit: optional(bool),
  align: optional(int(-100, 100)),
  skillDrop: optional(int(-5, 5)),
  item: optional(list(id, 1)),
};
const decision = {
  title: str,
  text: str,
  req: eventCondition,
  options: list(
    object({
      label: str,
      text: str,
      next: optional(int(0, 4)),
      fulfillsAspiration: optional(bool),
      out: object({
        ...effectFields,
        manual: optional(id),
        deathRisk: optional(number(0, 1)),
        grainPriceMonths: optional(int(1, 12)),
        sectInjury: optional(int(1, 100)),
        alliance: optional(bool),
      }),
    }),
    2,
    3,
  ),
};
const settings: Fields = {
  maxBuildingLevel: int(1, 10),
  sparringPerLevel: int(0, 50),
  defensePerLevel: int(0, 50),
  auctionMonth: int(0, 11),
  marketIncome: amount,
  tournamentTurn: int(0, 35),
};

const skillDefinition = object({
  id,
  name: str,
  type: skillType,
  grade,
  align,
  scale: forKeys(keys, optional(number(0, 100))),
  difficulty: number(0.01, 100),
  maxLevel: int(1, 50),
  power: amount,
  cultivateBonus: optional(number(0, 5)),
  moves: list(str),
  ultimate: optional(str),
  req: optional(object({ realm: optional(realm), attrs: optional(attrRequirements) })),
  desc: str,
});

const authoredSkillEntry = object({
  definition: skillDefinition,
  author: str,
  source: str,
  style: oneOf(['传习', '精研']),
  turn: int(0, Number.MAX_SAFE_INTEGER),
});

export function validateAuthoredSkills(input: unknown) {
  const entries = Object.entries(record(input, '存档.authoredSkills'));
  for (const [key, entry] of entries) {
    const path = `存档.authoredSkills.${key}`;
    if (!/^created-\d+$/.test(key)) invalid(path, '自创武学 ID 格式错误');
    authoredSkillEntry(entry, path);
    const definition = record(record(entry, path).definition, path + '.definition');
    if (definition.id !== key) invalid(path + '.definition.id', '武学 ID 与索引不一致');
  }
}

const ledgerAmount = number(0, Number.MAX_SAFE_INTEGER);
const ledgerMonth = object({
  turn: int(0, Number.MAX_SAFE_INTEGER),
  opening: forKeys(RESOURCE_KEYS, number(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)),
  flows: forKeys(Object.keys(LEDGER_SOURCES), optional(forKeys(RESOURCE_KEYS, optional(list(ledgerAmount, 2, 2))))),
});

export function validateLedger(input: unknown, turn: number) {
  let previous = -1;
  list(
    (entry, path) => {
      ledgerMonth(entry, path);
      const start = record(entry, path).turn as number;
      const month = Math.floor(start / 3);
      if (month <= previous || start > turn) invalid(path + '.turn', '账期日期无效');
      previous = month;
    },
    1,
    LEDGER_MONTH_LIMIT,
  )(input, '存档.ledger');
  if (previous !== Math.floor(turn / 3)) invalid('存档.ledger', '缺少当前账期');
}

const trainingDelta = number(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
const trainingTurn = object({
  turn: int(0, Number.MAX_SAFE_INTEGER),
  disciples: map(object({ cultivation: trainingDelta, breakthrough: trainingDelta, skills: map(trainingDelta) })),
});

export function validateTrainingHistory(input: unknown, turn: number) {
  let previous = Math.max(-1, turn - TRAINING_HISTORY_LIMIT - 1);
  list(
    (entry, path) => {
      trainingTurn(entry, path);
      const date = record(entry, path).turn as number;
      if (date <= previous || date >= turn) invalid(path + '.turn', '实绩日期无效');
      previous = date;
    },
    0,
    TRAINING_HISTORY_LIMIT,
  )(input, '存档.trainingHistory');
}

export function validateAspiration(input: unknown, turn: number) {
  if (input === undefined) return;
  const path = '存档.志向';
  object({
    id,
    start: int(0, turn),
    deadline: optional(int(1, Number.MAX_SAFE_INTEGER)),
    status: oneOf(['active', 'fulfilled', 'expired']),
    progress: number(0, 1),
    baseline: number(0, 1),
    winsAtStart: optional(int(0, Number.MAX_SAFE_INTEGER)),
    halfway: optional(oneOf(['advanced', 'stalled'])),
    rivalId: optional(id),
  })(input, path);
  const { start, deadline, status, progress } = input as {
    start: number;
    deadline?: number;
    status: string;
    progress: number;
  };
  if (deadline !== undefined && deadline <= start) invalid(path + '.deadline', '须晚于立志日期');
  if (status === 'fulfilled' && progress !== 1) invalid(path + '.progress', '已达成的志向进度须为 1');
  if (status === 'expired' && (deadline === undefined || deadline > turn)) invalid(path + '.deadline', '须已经到期');
}

const aspirationGoals: Record<string, Fields> = {
  realm: { level: int(1, 6) },
  skill: { type: skillType },
  tournament: {
    place: (value, path) => {
      if (value !== 8 && value !== 4) invalid(path, '须为 8 或 4');
    },
  },
  rank: { rank: oneOf(['内门', '亲传', '长老']) },
  wins: { count: int(1, 1000) },
  revenge: {},
  quest: { questId: id },
};

const schema = object({
  aspirations: object({
    ASPIRATIONS: list(
      object({
        id,
        title: str,
        goal: (value, path) => {
          const { kind } = record(value, path);
          if (typeof kind !== 'string' || !Object.hasOwn(aspirationGoals, kind))
            invalid(path + '.kind', '未知志向目标');
          object({ kind: str, ...aspirationGoals[kind] })(value, path);
        },
        years: optional(int(1, 100)),
        weight: number(0.001, 100000),
        attribute: oneOf(keys),
        traits: list(str),
        rewardTrait: str,
      }),
      1,
    ),
  }),
  core: object({
    ATTR_NAMES: forKeys(keys, str),
    ATTR_KEYS: list(oneOf(keys), 6, 6),
    APTITUDES: list(object({ name: str, min: amount, color: str }), 1),
    REALMS: list(
      object({
        name: str,
        need: (v, path) => {
          if (v !== null) int(1, 1000000)(v, path);
        },
        base: number(0, 1),
        mult: number(0.01, 100),
        hp: int(1, 100000),
        neili: amount,
        life: int(0, 1000),
      }),
      7,
      7,
    ),
    RANKS: forKeys(ranks, object({ gradeCap: grade, wage: amount, order: int(0, 4) })),
    RANK_LIMITS: forKeys(ranks, optional(int(1, 100))),
    RANK_LOYALTY: forKeys(ranks, int(-100, 100)),
    TASKS: forKeys(tasks, object({ desc: str, stamina: int(-100, 100) })),
    BUILDINGS: forKeys(
      buildings,
      object({
        desc: str,
        base: object({ silver: amount, iron: optional(amount) }),
        effect: str,
        unbuilt: optional(str),
        values: list(
          object({
            base: optional(number(-100000, 100000)),
            perLevel: (v, path) =>
              typeof v === 'string' ? oneOf(Object.keys(settings))(v, path) : number(-100000, 100000)(v, path),
          }),
        ),
      }),
    ),
    BALANCE: object(settings),
    SECT_TITLES: list(object({ name: str, fame: amount }), 1),
    XUN: list(str, 3, 3),
    MONTHS: list(str, 12, 12),
  }),
  skills: object({
    SKILLS: list(skillDefinition, 1),
    GRADE_NAMES: list(
      (v, p) => {
        if (typeof v !== 'string') invalid(p, '须为文字');
      },
      6,
      6,
    ),
    GRADE_PRICE: list(amount, 6, 6),
  }),
  items: object({
    ITEMS: list(
      object({
        id,
        name: str,
        kind: oneOf(['丹药', '兵器']),
        grade,
        desc: str,
        price: amount,
        weapon: optional(object({ type: skillType, atk: amount })),
        craft: optional(object({ herbs: optional(int(1, 100000)), iron: optional(int(1, 100000)) })),
        use: optional(
          object({
            ...fromKeys(['heal', 'cultivation', 'neili', 'attr', 'mood', 'lifespan'], optional(amount)),
            breakthrough: optional(number(0, 1)),
            attrs: optional(forKeys(keys, optional(int(1, 100)))),
          }),
        ),
      }),
      1,
    ),
  }),
  names: object({
    SURNAMES: list(str, 1),
    MALE_CHARS: list(str, 1),
    FEMALE_CHARS: list(str, 1),
    ENEMIES: list(object({ name: id, minDanger: grade, mult: number(0.01, 100), skills: list(id, 1) }), 1),
  }),
  world: object({
    REGIONS: list(
      object({
        id,
        name: str,
        danger: grade,
        desc: str,
        specialty: oneOf(['silver', 'herbs', 'iron', 'fame', 'skill']),
        bias: map(number(0.01, 100)),
      }),
      1,
    ),
    EVENTS: list(
      object({
        id,
        name: str,
        weight: number(0.001, 100000),
        minDanger: optional(grade),
        req: eventCondition,
        lucky: optional(bool),
        combat: optional(bool),
        text: str,
        win: optional(str),
        lose: optional(str),
        out: object(effectFields),
        loseOut: optional(object(effectFields)),
      }),
      1,
    ),
    SECTS: list(
      object({ id, name: str, align, region: id, power: int(10, 120), fame: amount, skills: list(id, 1), desc: str }),
      2,
    ),
  }),
  traits: object({
    TRAITS: list(
      object({
        name: id,
        desc: str,
        align: optional(number(-2, 2)),
        exclusive: optional(list(id)),
        mod: forKeys(
          [
            'cultivate',
            'learn',
            'labor',
            'trade',
            'combat',
            'moodPerTurn',
            'loyaltyPerTurn',
            'wageSensitive',
            'luckEvent',
            'breakthrough',
            'heal',
          ],
          optional(number(-1, 100)),
        ),
      }),
      2,
    ),
  }),
  portraits: object({
    FACES: list(
      object({
        id,
        gender: portraitGender,
        cheek: optional(int(90, 105)),
        jaw: optional(int(110, 129)),
        chin: optional(int(117, 132)),
        d: optional(portraitPath),
      }),
      2,
      256,
    ),
    BROWS: list(object({ ...portraitOutline, gender: optional(portraitGender), aged: optional(portraitPath) }), 1, 256),
    EYES: list(
      object({
        ...portraitOutline,
        gender: optional(portraitGender),
        lower: optional(portraitPath),
        aperture: optional(portraitPath),
      }),
      1,
      256,
    ),
    NOSES: list(object(portraitOutline), 1, 256),
    MOUTHS: list(
      object({ ...portraitOutline, gender: optional(portraitGender), lower: optional(portraitPath) }),
      1,
      256,
    ),
    HAIR: list(
      object({
        id,
        gender: portraitGender,
        back: portraitPath,
        front: portraitPath,
        strokes: portraitPath,
        fall: optional(portraitPath),
        updo: optional(bool),
      }),
      2,
      256,
    ),
    HEADWEAR: list(
      object({
        ...portraitOutline,
        rank: oneOf(ranks),
        trim: portraitPath,
        material: oneOf(['cloth', 'wood', 'jade', 'brass']),
        hairline: optional(int(0, 90)),
      }),
      1,
      256,
    ),
    BEARDS: list(object(portraitOutline), 1, 256),
    COLLARS: list(object({ id, fold: portraitPath, facing: portraitPath, seam: portraitPath }), 1, 256),
    CLOTHS: list(
      object({ id, alignment: align, mineral: oneOf(['malachite', 'azurite', 'ochre', 'tea', 'indigo', 'charcoal']) }),
      3,
      256,
    ),
  }),
  quests: object({
    QUESTS: list(
      object({
        id,
        weight: number(0.001, 100000),
        expires: int(1, 36),
        personal: optional(bool),
        steps: list(object(decision), 3, 5),
      }),
      1,
    ),
    SECT_EVENTS: list(
      object({
        id,
        weight: number(0.001, 100000),
        annual: optional(bool),
        trigger: optional(oneOf(['alliance'])),
        ...decision,
      }),
      1,
    ),
  }),
});

function unique<T>(rows: T[], key: (row: T) => string, path: string) {
  const values = new Set<string>();
  rows.forEach((row, i) => {
    const name = key(row);
    if (values.has(name)) invalid(`${path}[${i}]`, `重复条目 ${name}`);
    values.add(name);
  });
  return values;
}

function reference(values: Set<string>, key: string, path: string) {
  if (!values.has(key)) invalid(path, `找不到引用 ${key}`);
}

export function validateGameData(input: unknown): asserts input is GameData {
  schema(input, 'data');
  const data = input as GameData;
  const { core, world } = data;
  unique(core.ATTR_KEYS, (x) => x, 'core.ATTR_KEYS');
  core.REALMS.forEach((r, i) => {
    if ((r.need === null) !== (i === core.REALMS.length - 1))
      invalid(`core.REALMS[${i}].need`, '仅最高境界的修为门槛应为 null');
  });
  for (const [name, b] of Object.entries(core.BUILDINGS)) {
    for (const [, token] of b.effect.matchAll(/\{(\d+)\}/g)) {
      if (!b.values[Number(token)]) invalid(`core.BUILDINGS.${name}.effect`, `找不到数值占位符 {${token}}`);
    }
  }
  if (core.APTITUDES[0].min !== 0 || core.SECT_TITLES[0].fame !== 0) invalid('core', '资质、门派称号须从 0 起排');
  if (
    core.APTITUDES.some((r, i, a) => i > 0 && r.min <= a[i - 1].min) ||
    core.SECT_TITLES.some((r, i, a) => i > 0 && r.fame <= a[i - 1].fame)
  )
    invalid('core', '资质与门派称号阈值须严格递增');

  const knownSkill = unique(data.skills.SKILLS, (x) => x.id, 'skills.SKILLS');
  const knownItem = unique(data.items.ITEMS, (x) => x.id, 'items.ITEMS');
  const knownRegion = unique(world.REGIONS, (x) => x.id, 'world.REGIONS');
  const knownEvent = unique(world.EVENTS, (x) => x.id, 'world.EVENTS');
  const knownTrait = unique(data.traits.TRAITS, (x) => x.name, 'traits.TRAITS');
  const aspirations = data.aspirations.ASPIRATIONS;
  unique(aspirations, (x) => x.id, 'aspirations.ASPIRATIONS');
  const personalQuests = new Set(data.quests.QUESTS.filter((q) => q.personal).map((q) => q.id));
  for (const a of aspirations) {
    const path = `aspirations.${a.id}`;
    for (const trait of [...a.traits, a.rewardTrait]) reference(knownTrait, trait, path + '.traits');
    if (a.goal.kind === 'quest') reference(personalQuests, a.goal.questId, path + '.goal.questId');
  }
  unique(world.SECTS, (x) => x.id, 'world.SECTS');
  unique(data.names.ENEMIES, (x) => x.name, 'names.ENEMIES');
  unique([...data.quests.QUESTS, ...data.quests.SECT_EVENTS], (x) => x.id, 'quests');
  const { portraits } = data;
  for (const [table, parts] of Object.entries(portraits))
    unique<{ id: string }>(parts, (x) => x.id, `portraits.${table}`);
  for (const gender of ['男', '女']) {
    for (const table of ['FACES', 'BROWS', 'EYES', 'MOUTHS', 'HAIR'] as const) {
      if (!portraits[table].some((x) => !x.gender || x.gender === gender))
        invalid(`portraits.${table}`, `缺少${gender}性部件`);
    }
  }
  if (!portraits.HAIR.some((x) => x.gender === '女' && x.updo)) invalid('portraits.HAIR', '缺少女子挽髻部件');
  for (const rank of ranks) {
    if (!portraits.HEADWEAR.some((x) => x.rank === rank)) invalid('portraits.HEADWEAR', `缺少${rank}冠饰`);
  }
  for (const alignment of ['正', '中', '邪']) {
    if (!portraits.CLOTHS.some((x) => x.alignment === alignment)) invalid('portraits.CLOTHS', `缺少${alignment}派衣色`);
  }
  reference(knownRegion, 'zhongyuan', 'world.REGIONS');
  if (!data.names.ENEMIES.some((e) => e.minDanger === 1)) invalid('names.ENEMIES', '须有危险度 1 的敌人');
  if (!world.EVENTS.some((e) => (e.minDanger ?? 1) === 1)) invalid('world.EVENTS', '须有危险度 1 可触发的事件');
  if (!data.items.ITEMS.some((i) => i.grade <= 2)) invalid('items.ITEMS', '坊市须有二品以下商品');
  for (const t of data.traits.TRAITS) {
    const path = `traits.TRAITS.${t.name}.exclusive`;
    for (const name of t.exclusive ?? []) reference(knownTrait, name, path);
    if (!data.traits.TRAITS.some((o) => o !== t && !t.exclusive?.includes(o.name)))
      invalid(path, '至少须与另一性格兼容');
  }
  for (const i of data.items.ITEMS) {
    if (i.kind === '丹药' ? !i.use : !i.weapon) invalid(`items.ITEMS.${i.id}`, '缺少丹药效果 use 或兵器参数 weapon');
  }
  for (const r of world.REGIONS)
    for (const e of Object.keys(r.bias)) reference(knownEvent, e, `world.REGIONS.${r.id}.bias`);
  for (const s of world.SECTS) {
    reference(knownRegion, s.region, `world.SECTS.${s.id}.region`);
    for (const id of s.skills) reference(knownSkill, id, `world.SECTS.${s.id}.skills`);
  }
  for (const e of data.names.ENEMIES)
    for (const id of e.skills) reference(knownSkill, id, `names.ENEMIES.${e.name}.skills`);
  for (const e of world.EVENTS) {
    if (e.combat && (!e.win || !e.lose)) invalid(`world.EVENTS.${e.id}`, '战斗事件须提供胜负文案');
    validateRequirement(e.req, `world.EVENTS.${e.id}.req`);
    for (const id of [...(e.out.item ?? []), ...(e.loseOut?.item ?? [])])
      reference(knownItem, id, `world.EVENTS.${e.id}.item`);
  }

  for (const q of data.quests.QUESTS) {
    if (q.personal && !q.steps.some((step) => step.options.some((o) => o.fulfillsAspiration)))
      invalid(`quests.${q.id}`, '个人奇遇须有一个达成志向的结局');
    validateSteps(q.id, q.steps, false, false, q.personal);
  }
  const invitations = data.quests.SECT_EVENTS.filter((e) => e.trigger === 'alliance');
  if (invitations.length > 1) invalid('quests.SECT_EVENTS', '只能定义一条结盟邀请');
  for (const e of data.quests.SECT_EVENTS) {
    const isInvitation = e.trigger === 'alliance';
    if (
      isInvitation &&
      (e.options.length !== 2 ||
        !e.options.some((option) => option.out.alliance === true) ||
        !e.options.some((option) => option.out.alliance === false) ||
        e.options.some((option) => Object.keys(option.out).length !== 1))
    )
      invalid(`quests.SECT_EVENTS.${e.id}.options`, '结盟邀请须包含各一个接受和拒绝选项');
    validateSteps(e.id, [e], true, isInvitation);
  }

  function validateRequirement(req: EventCondition | undefined, path: string) {
    if (req?.region) reference(knownRegion, req.region, path + '.region');
    if (req?.item) reference(knownItem, req.item, path + '.item');
  }

  function validateSteps(
    id: string,
    steps: GameData['quests']['QUESTS'][number]['steps'],
    sectEvent: boolean,
    isInvitation = false,
    personal = false,
  ) {
    steps.forEach((step, i) => {
      const path = `quests.${id}.steps[${i}]`;
      validateRequirement(step.req, path + '.req');
      step.options.forEach((o, j) => {
        const optionPath = `${path}.options[${j}]`;
        if (o.next !== undefined && (sectEvent || o.next <= i || o.next >= steps.length))
          invalid(optionPath + '.next', '须指向后续现有步骤');
        if (o.out.alliance !== undefined && !isInvitation) invalid(optionPath + '.out.alliance', '仅用于结盟邀请');
        if (o.fulfillsAspiration && (!personal || o.next !== undefined))
          invalid(optionPath + '.fulfillsAspiration', '仅可用于个人奇遇的结束选项');
        if (o.out.manual) reference(knownSkill, o.out.manual, optionPath + '.out.manual');
        for (const item of o.out.item ?? []) reference(knownItem, item, optionPath + '.out.item');
      });
    });
  }
}
