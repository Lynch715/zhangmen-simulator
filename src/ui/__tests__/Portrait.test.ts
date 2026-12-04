import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { newGame } from '../../engine/game';
import { portraitSpec } from '../../engine/portrait';
import { Portrait } from '../Portrait';

const render = (disciple: ReturnType<typeof newGame>['disciples'][number], size: 'avatar' | 'drawer' = 'drawer') =>
  renderToStaticMarkup(createElement(Portrait, { disciple, size }));

it('头像加粗墨线并简化细节，同一张画板维持正面对称和平涂', () => {
  const d = { ...newGame('青云门', '掌门', '正', 37).disciples[0], gender: '女' as const, age: 70 };
  const avatar = render(d, 'avatar');
  const halfBody = render(d);
  expect(halfBody).toContain('viewBox="0 0 200 250"');
  expect(avatar).toContain('viewBox="32 18 136 170"');
  expect(halfBody).toContain('transform="translate(80 124) scale(1.15) translate(-80 -124)"');
  expect(halfBody).toContain('transform="translate(0 -8)"');
  expect(halfBody).toContain('transform="translate(160 0) scale(-1 1)"');
  expect(halfBody).toContain('stroke-width="1.2"');
  expect(avatar).toContain('stroke-width="1.68"');
  for (const detail of [
    '--portrait-rouge',
    '--portrait-hair-strand',
    'M68 70Q80 68 92 70',
    portraitSpec(d).eyes.lower!,
  ]) {
    expect(halfBody).toContain(detail);
    expect(avatar).not.toContain(detail);
  }
  expect(halfBody).not.toMatch(/<filter|<pattern|Gradient/);
});

it('同一男像仅在阴狠时压眉，眼裂裁住瞳孔后再描上眼睑', () => {
  const d = { ...newGame('青云门', '掌门', '正', 37).disciples[0], gender: '男' as const, traits: [] };
  const stern = { ...d, traits: ['阴狠'] };
  const { brows, eyes } = portraitSpec(d);
  const normal = render(d);
  expect(portraitSpec(stern).brows).toEqual(brows);
  expect(normal).not.toContain('matrix(1 0.15 0 1 0 -8.4)');
  expect(render(stern)).toContain('matrix(1 0.15 0 1 0 -8.4)');
  expect(normal).toContain(`<path d="${eyes.aperture}"`);
  const pupil = normal.indexOf('r="2.4"');
  expect(normal.slice(pupil, normal.indexOf('/>', pupil))).toContain('clip-path="url(#');
  expect(normal.indexOf(`d="${eyes.d}" fill="none"`, pupil)).toBeGreaterThan(pupil);
});

it('四十至五十九岁只加法令纹，六十岁起出现眼袋与两道抬头纹', () => {
  const d = newGame('青云门', '掌门', '正', 37).disciples[0];
  const smileLine = 'M71 103Q68 110 72 116';
  const shortSmileLine = 'M71 103Q69.5 106.5 69.75 109.75';
  const eyeBag = 'M72 96Q67 98 61 96';
  const forehead = ['M68 70Q80 68 92 70', 'M71 74Q80 72.5 89 74'];
  expect(render({ ...d, age: 39 })).not.toContain(shortSmileLine);
  for (const age of [40, 59]) {
    const markup = render({ ...d, age });
    expect(markup).toMatch(new RegExp(`d="${shortSmileLine}"[^>]*opacity="0.35"`));
    expect(markup).not.toContain(smileLine);
    expect(markup).not.toContain(eyeBag);
    for (const line of forehead) expect(markup).not.toContain(line);
  }
  const senior = render({ ...d, age: 60 });
  expect(senior).toContain(smileLine);
  expect(senior).not.toContain(shortSmileLine);
  expect(senior).toContain(eyeBag);
  for (const line of forehead) expect(senior.split(line)).toHaveLength(2);
});
