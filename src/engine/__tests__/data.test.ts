import { afterEach, expect, it, vi } from 'vitest';
import { ITEM_MAP } from '../../data/items';
import { SKILL_MAP } from '../../data/skills';
import { loadGame, migrateSave, newGame, saveGame } from '../game';
import { activateGameData, validateMod } from '../gameData';
import { advanceTurn, applyItem } from '../turn';

afterEach(() => {
  vi.unstubAllGlobals();
  activateGameData();
});

it('覆盖武学并追加物品，切换到普通存档时恢复默认表', () => {
  const mod = validateMod({
    version: 1,
    tables: {
      skills: { SKILLS: [{ id: 'tuna', name: '松风吐纳' }] },
      items: {
        ITEMS: [
          { id: 'songfengdan', name: '松风丹', kind: '丹药', grade: 1, desc: '心情 +3', price: 80, use: { mood: 3 } },
        ],
      },
    },
  });
  activateGameData(mod);
  expect(SKILL_MAP.tuna.name).toBe('松风吐纳');
  expect(SKILL_MAP.tuna.grade).toBe(1);
  expect(ITEM_MAP.songfengdan.price).toBe(80);
  const g = newGame('青云门', '掌门', '正', 17);
  g.mod = mod;
  expect(migrateSave(JSON.parse(JSON.stringify(g)))?.mod).toEqual(mod);
  activateGameData();
  expect(SKILL_MAP.tuna.name).not.toBe('松风吐纳');
  expect(ITEM_MAP.songfengdan).toBeUndefined();
});

it('给出 mod 错误字段路径，校验失败时继续使用原数据', () => {
  const name = SKILL_MAP.tuna.name;
  const invalid = { version: 1, tables: { world: { REGIONS: [{ id: 'zhongyuan', danger: '低' }] } } };
  expect(() => validateMod(invalid)).toThrow(/data\.world\.REGIONS\[0\]\.danger/);
  expect(() =>
    validateMod({ version: 1, tables: { world: { SECTS: [{ id: 'wudang', skills: ['missing'] }] } } }),
  ).toThrow(/world\.SECTS\.wudang\.skills：找不到引用 missing/);
  expect(SKILL_MAP.tuna.name).toBe(name);
});

it('保存并重读后，以随档恢复的 mod 实际结算追加物品', () => {
  let data: string | null = null;
  vi.stubGlobal('localStorage', {
    getItem: () => data,
    setItem: (_key: string, value: string) => {
      data = value;
    },
  });
  const mod = validateMod({
    version: 1,
    tables: {
      items: {
        ITEMS: [
          { id: 'ningxin', name: '凝心散', kind: '丹药', grade: 1, desc: '心情 +7', price: 80, use: { mood: 7 } },
        ],
      },
      skills: { SKILLS: [{ id: 'tuna', name: '新编吐纳法' }] },
    },
  });
  activateGameData(mod);
  const g = newGame('青云门', '掌门', '正', 17);
  g.mod = mod;
  g.items.ningxin = 1;
  saveGame(g);
  activateGameData();
  expect(ITEM_MAP.ningxin).toBeUndefined();
  const restored = loadGame('auto')!;
  expect(restored.mod).toEqual(mod);
  expect(restored.rngState).toBe(g.rngState);
  activateGameData(restored.mod);
  expect(SKILL_MAP.tuna.name).toBe('新编吐纳法');
  const disciple = restored.disciples[0];
  const { mood } = disciple;
  expect(applyItem(restored, disciple, 'ningxin')).toContain('凝心散');
  expect(disciple.mood).toBe(mood + 7);
  expect(restored.items.ningxin).toBe(0);
});

it('年终仅记录一次快照，并在 v4 旧档中初始化年鉴与指引', () => {
  const { history, tutorialDismissed, ...old } = newGame('青云门', '掌门', '正', 17);
  expect(history).toEqual([]);
  expect(tutorialDismissed).toBe(0);
  old.version = 4;
  const g = migrateSave(JSON.parse(JSON.stringify(old)))!;
  expect(g.tutorialDismissed).toBe(0);
  for (let i = 0; i < 36; i++) advanceTurn(g);
  expect(g.history).toHaveLength(1);
  expect(g.history[0]).toMatchObject({ year: 1, members: g.disciples.length });
  expect(g.history[0].realms.reduce((a, b) => a + b, 0)).toBe(g.history[0].members);
  advanceTurn(g);
  expect(g.history).toHaveLength(1);
});
