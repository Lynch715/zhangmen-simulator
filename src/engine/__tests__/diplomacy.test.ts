import { expect, it } from 'vitest';
import { chooseDecision, expireDecisions, offerAllianceInvitation } from '../decisions';
import { ally, migrateSave, newGame } from '../game';
import { advanceSeason } from '../turn';
import { monthlyWorld } from '../world';

const start = () => newGame('青云门', '掌门', '正', 17);

it('月度江湖事件主动邀盟，过季暂停，接受后在江湖记录盟约', () => {
  const g = start();
  for (const r of g.rivals) r.relation = 65;
  g.rngState = 22;
  monthlyWorld(g);
  const offer = g.decisions.find((p) => p.kind === '外交')!;
  const rival = g.rivals.find((r) => r.id === offer.rivalId)!;
  expect(offer).toMatchObject({ eventId: 'alliance-letter', expires: 7 });
  expect(rival.allied).toBe(false);
  expect(advanceSeason(g)).toBe(true);
  expect(g.turn).toBe(0);
  expect(chooseDecision(g, offer.id, 0)).toBe(`与${rival.name}结盟`);
  expect(rival.allied).toBe(true);
  expect(g.decisions).not.toContain(offer);
  expect(g.log.at(-1)?.text).toContain('缔结盟约');
});

it('友好度不足时不邀盟，婉拒后同一门派一年内不重发邀请', () => {
  const g = start();
  const rival = g.rivals[0];
  rival.relation = 59;
  expect(offerAllianceInvitation(g, rival)).toBe(false);
  rival.relation = 60;
  expect(offerAllianceInvitation(g, rival)).toBe(true);
  expect(offerAllianceInvitation(g, rival)).toBe(false);
  expect(chooseDecision(g, g.decisions[0].id, 1)).toContain('婉拒');
  expect(rival.allied).toBe(false);
  expect(rival.relation).toBe(60);
  expect(rival.invitationUntil).toBe(36);
  g.turn = 35;
  expect(offerAllianceInvitation(g, rival)).toBe(false);
  g.turn++;
  expect(offerAllianceInvitation(g, rival)).toBe(true);
});

it.each(['过期', '关系跌破门槛', '已主动结盟'] as const)('来书因%s失效后不能再用同一张来书结盟', (reason) => {
  const g = start();
  const rival = g.rivals[0];
  rival.relation = 65;
  offerAllianceInvitation(g, rival);
  const offer = g.decisions[0];
  if (reason === '过期') g.turn = offer.expires;
  if (reason === '关系跌破门槛') rival.relation = 59;
  if (reason === '已主动结盟') expect(ally(g, rival.id)).toBe(`与${rival.name}结盟`);
  expect(chooseDecision(g, offer.id, 0)).toMatch(/^×/);
  expireDecisions(g);
  expect(g.decisions).toEqual([]);
  expect(rival.allied).toBe(reason === '已主动结盟');
});

it('v6 存档为各派补充邀盟冷却，保留旧决定与种子状态', () => {
  const g = start();
  g.version = 6;
  for (const r of g.rivals) delete r.invitationUntil;
  g.decisions.push({ id: 800, kind: '山门', eventId: 'plague', step: 0, expires: 4 });
  const before = structuredClone(g);
  const loaded = migrateSave(JSON.parse(JSON.stringify(g)))!;
  expect(loaded.version).toBe(10);
  expect(loaded.rivals.every((r) => r.invitationUntil === 0)).toBe(true);
  expect(loaded.decisions).toEqual(before.decisions);
  expect(loaded.rngState).toBe(before.rngState);
});
