import { afterEach, expect, it } from 'vitest';
import { EVENTS } from '../../data/world';
import { eligibleExpeditionEvents, expeditionTurn } from '../expedition';
import { newGame } from '../game';
import { activateGameData, validateMod } from '../gameData';

const start = () => newGame('青云门', '掌门', '正', 17);
afterEach(() => activateGameData());

it('普通历练综合地区危险、门风和属性筛选，筛选过程不消耗随机数', () => {
  const g = start();
  const d = g.disciples[0];
  const { rngState } = g;
  const events = (regionId: string) => eligibleExpeditionEvents(g, d, regionId).map((e) => e.id);
  d.attrs.fuyuan = 49;
  expect(events('liaodong')).toContain('demon');
  expect(events('liaodong')).not.toContain('cave');
  d.attrs.fuyuan = 50;
  expect(events('liaodong')).toContain('cave');
  expect(events('zhongyuan')).not.toContain('cave');
  g.align = -26;
  expect(events('liaodong')).not.toContain('demon');
  expect(events('liaodong')).toContain('cave');
  expect(g.rngState).toBe(rngState);
});

it('mod 事件条件支持地区和物品，错误引用有具体路径', () => {
  const patch = (region: string) => ({
    version: 1,
    tables: { world: { EVENTS: [{ id: 'herb', req: { region, item: 'jinchuang' } }] } },
  });
  expect(() => validateMod(patch('no-such-region'))).toThrow(/world\.EVENTS\.herb\.req\.region.*no-such-region/);
  activateGameData(validateMod(patch('jiangnan')));
  const g = start();
  const d = g.disciples[0];
  expect(eligibleExpeditionEvents(g, d, 'jiangnan').some((e) => e.id === 'herb')).toBe(true);
  expect(eligibleExpeditionEvents(g, d, 'zhongyuan').some((e) => e.id === 'herb')).toBe(false);
  delete g.items.jinchuang;
  expect(eligibleExpeditionEvents(g, d, 'jiangnan').some((e) => e.id === 'herb')).toBe(false);
});

it('所有普通事件都被 mod 条件排除时，历练照常推进并记下平静路程', () => {
  const mod = validateMod({
    version: 1,
    tables: { world: { EVENTS: EVENTS.map((e) => ({ id: e.id, req: { alignments: ['邪'] } })) } },
  });
  activateGameData(mod);
  const g = start();
  const d = g.disciples[0];
  d.expedition = { regionId: 'zhongyuan', remaining: 2 };
  g.questCooldownUntil = 10;
  const { rngState } = g;
  expeditionTurn(g, d);
  expect(d.expedition.remaining).toBe(1);
  expect(g.log.at(-1)).toMatchObject({ kind: '历练', text: expect.stringContaining('一路无事') });
  expect(g.rngState).toBe(rngState);
});
