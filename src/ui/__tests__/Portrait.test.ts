import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { newGame } from '../../engine/game';
import { portraitSpec } from '../../engine/portrait';
import { Portrait } from '../Portrait';

it('头像加粗墨线并简化细节，同一张画板维持正面对称和平涂', () => {
  const d = { ...newGame('青云门', '掌门', '正', 37).disciples[0], gender: '女' as const, age: 70 };
  const portrait = (size: 'avatar' | 'drawer') => renderToStaticMarkup(createElement(Portrait, { disciple: d, size }));
  const avatar = portrait('avatar');
  const halfBody = portrait('drawer');
  expect(halfBody).toContain('viewBox="0 0 200 250"');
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
