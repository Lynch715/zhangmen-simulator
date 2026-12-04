import { expect, it } from 'vitest';
import { SKILL_MAP } from '../../data/skills';
import { fight, toFighter } from '../combat';
import { createSkill, creationCandidates, previewCreation } from '../creation';
import { forgetSkill, migrateSave, newGame } from '../game';
import { skillDef } from '../skillCatalog';
import { advanceTurn } from '../turn';
import { libraryCap } from '../world';

function setup() {
  const g = newGame('青云门', '掌门', '正', 17);
  g.buildings['藏经阁'] = 3;
  g.res.silver = 5000;
  const [author, student] = g.disciples;
  author.realm = 3;
  author.attrs.wuxing = 70;
  author.cultivation = 1100;
  const source = SKILL_MAP.qingfeng;
  author.skills = [{ id: source.id, level: Math.ceil(source.maxLevel / 2), progress: 0 }];
  author.mainNeigong = undefined;
  const request = { authorId: author.id, sourceId: source.id, name: '松风剑', style: '精研' } as const;
  return { g, author, student, source, request };
}

it('创武按预览生成完整秘籍，扣银与修为，创武者习得一层', () => {
  const { g, author, source, request } = setup();
  const rngState = g.rngState;
  const preview = previewCreation(source, request.style);
  expect(creationCandidates(g)[0].sources).toContain(source);
  expect(createSkill(g, request)).toContain('自创《松风剑》');
  const id = g.library.at(-1)!;
  const custom = skillDef(g, id);
  expect(custom).toMatchObject({
    id,
    name: request.name,
    type: source.type,
    grade: source.grade,
    power: Math.round(source.power * 1.12),
    difficulty: Math.round(source.difficulty * 120) / 100,
  });
  expect([custom.power, custom.difficulty]).toEqual([preview.power, preview.difficulty]);
  expect(g.authoredSkills[id]).toMatchObject({ author: author.name, source: source.name, style: request.style });
  expect(author.skills).toContainEqual({ id, level: 1, progress: 0 });
  expect(g.res.silver).toBe(5000 - preview.silver);
  expect(author.cultivation).toBe(1100 - preview.cultivation);
  expect(g.rngState).toBe(rngState);
});

it('同进程不同存档可拥有同 ID 的自创武学，各自独立研习与战斗', () => {
  const a = setup();
  const b = setup();
  createSkill(a.g, a.request);
  createSkill(b.g, { ...b.request, name: '流影剑', style: '传习' });
  const id = a.g.library.at(-1)!;
  expect(b.g.library.at(-1)).toBe(id);
  expect(SKILL_MAP[id]).toBeUndefined();
  expect(skillDef(a.g, id).name).toBe('松风剑');
  expect(skillDef(b.g, id).name).toBe('流影剑');
  expect(skillDef(b.g, id).power).toBe(Math.round(b.source.power * 0.9));
  a.student.task = { kind: '研习', skillId: id };
  advanceTurn(a.g);
  expect(a.student.skills.find((s) => s.id === id)?.progress).toBeGreaterThan(0);

  a.author.skills = a.author.skills.filter((s) => s.id === id);
  const attacker = toFighter(a.g, a.author);
  const defender = toFighter(a.g, a.student);
  expect(fight(a.g, attacker, defender).log.some((line) => line.includes('使出【松风剑】'))).toBe(true);
});

it('v7 迁移补齐自创武学，正式 JSON 存读保留定义与来源', () => {
  const { g, request } = setup();
  const old = JSON.parse(JSON.stringify(g));
  old.version = 7;
  delete old.authoredSkills;
  expect(migrateSave(old)).toMatchObject({ version: 11, authoredSkills: {} });
  createSkill(g, request);
  const id = g.library.at(-1)!;
  const restored = migrateSave(JSON.parse(JSON.stringify(g)))!;
  expect(restored.authoredSkills[id].source).toBe('清风剑法');
  expect(toFighter(restored, restored.disciples[0]).attacks.some((attack) => attack.def.id === id)).toBe(true);
  const invalid = JSON.parse(JSON.stringify(g));
  invalid.authoredSkills[id].definition.moves = '无效招式表';
  expect(migrateSave(invalid)).toBeNull();
});

it.each(['阁未达三级', '源武学不足半数层', '已到馆藏上限', '姓名重复', '修为不足', '闭关中'] as const)(
  '创武被拒时不扣资源或改变档案（%s）',
  (reason) => {
    const { g, author, source, request } = setup();
    let name: string = request.name;
    if (reason === '阁未达三级') g.buildings['藏经阁'] = 2;
    if (reason === '源武学不足半数层') author.skills[0].level = 1;
    if (reason === '已到馆藏上限') g.library = Object.keys(SKILL_MAP).slice(0, libraryCap(g));
    if (reason === '姓名重复') name = source.name;
    if (reason === '修为不足') author.cultivation = 0;
    if (reason === '闭关中') g.retreat = { discipleId: author.id, until: 3 };
    const before = structuredClone(g);
    expect(createSkill(g, { ...request, name })).toMatch(/^×/);
    expect(g).toEqual(before);
  },
);

it('自创秘籍转卖按创武开支折价，已学武学仍可用，重复售卖被拒', () => {
  const { g, author, request, source } = setup();
  createSkill(g, request);
  const id = g.library.at(-1)!;
  const silver = g.res.silver;
  expect(forgetSkill(g, id)).toContain('已转卖');
  expect(g.res.silver - silver).toBe(Math.round(previewCreation(source, request.style).silver * 0.4));
  expect(g.library).not.toContain(id);
  expect(toFighter(g, author).attacks.some((attack) => attack.def.id === id)).toBe(true);
  expect(forgetSkill(g, id)).toMatch(/^×/);
});
