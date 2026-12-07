import { useId, type CSSProperties, type ReactNode } from 'react';
import { portraitSpec } from '../engine/portrait';
import type { Alignment, Disciple } from '../engine/types';

const paint = (tone: string) => `var(--portrait-${tone})`;
const ink = paint('ink');
const BAND = 'M69 52Q80 50.5 91 52L91 55Q80 53 69 55Z';
const CROWN = 'M70 53L72 37H88L90 53Z';
const HEAD = 'translate(80 124) scale(1.15) translate(-80 -124)';
const AVATAR_VIEW = '32 18 136 170';

function clipRef(id: string) {
  // 门户入口的 <base> 指向版本资源，裁切路径仍属于入口内的 SVG。
  if (typeof document !== 'undefined' && document.querySelector('base')) {
    return `url("${document.URL.split('#')[0]}#${id}")`;
  }
  return `url(#${id})`;
}

function Symmetric({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="translate(160 0) scale(-1 1)">{children}</g>
    </>
  );
}

export function Portrait({
  disciple,
  size,
  alignment,
}: {
  disciple: Disciple;
  size: 'avatar' | 'card' | 'drawer';
  alignment?: Alignment;
}) {
  const p = portraitSpec(disciple, alignment);
  const robeClip = useId();
  const eyeClip = useId();
  const small = size === 'avatar';
  const male = p.broadShoulders;
  const factor = small ? 1.4 : 1;
  const faceWidth = male ? 31 : 27;
  const left = 80 - faceWidth;
  const right = 80 + faceWidth;
  const inset = male ? 5 : 11;
  const cheek = p.face.cheek ?? 96;
  const jaw = p.face.jaw ?? (male ? 121 : 117);
  const chin = p.face.chin ?? (male ? 124 : 122);
  const face =
    p.face.d ??
    `M${left} 80C${left} 56 ${right} 56 ${right} 80L${right - 1} ${cheek}Q${right - inset} ${jaw} 80 ${chin}Q${left + inset} ${jaw} ${left + 1} ${cheek}Z`;
  const ear = `M${left + 1} 86Q${left - 6} 86 ${left - 4} 94Q${left - 3} 101 ${left + 2} 101`;
  const skin = paint(p.ashen ? 'skin-ashen' : 'skin-' + p.skin);
  const hair = paint('hair-' + p.hairTone);
  const brow = p.senior ? paint('brow-aged') : hair;
  const robe = paint(p.cloth.mineral);
  const body = male
    ? 'M12 208C18 171 40 150 62 143H98C120 150 142 171 148 208Z'
    : 'M16 208C22 172 42 151 62 143H98C118 151 138 172 144 208Z';
  const headwear = p.headwear.material;
  const band = paint('band');
  const line = (d: string, width: number, opacity = 1, stroke = ink) => (
    <path d={d} fill="none" stroke={stroke} strokeWidth={width * factor} opacity={opacity} />
  );
  const outline = (d: string, fill: string, width = 1.2) => (
    <path d={d} fill={fill} stroke={ink} strokeWidth={width * factor} />
  );

  return (
    <span
      className={`portrait portrait--${size}${p.deceased ? ' portrait--deceased' : ''}`}
      style={{ '--portrait-robe': robe } as CSSProperties}
    >
      <svg viewBox={small ? AVATAR_VIEW : '0 0 200 250'} role="img" aria-label={`${disciple.name}立绘`}>
        <g transform="scale(1.25)" strokeLinecap="round" strokeLinejoin="round">
          <defs>
            <clipPath id={robeClip}>
              <path d={body} />
            </clipPath>
            {p.eyes.aperture && (
              <clipPath id={eyeClip}>
                <path d={p.eyes.aperture} />
              </clipPath>
            )}
          </defs>
          <g transform={HEAD}>
            {p.aura && !small && (
              <circle cx="80" cy="79" r="46" fill="none" stroke={ink} strokeWidth={0.8 * factor} opacity=".25" />
            )}
            {p.hair.fall && !p.matureUpdo && <Symmetric>{outline(p.hair.fall, hair, 0.72)}</Symmetric>}
          </g>
          <g transform="translate(0 -8)">
            {outline(male ? 'M72 110V144H88V110Z' : 'M73 109V144H87V109Z', skin, 0.96)}
            {outline(body, robe)}
            <g clipPath={clipRef(robeClip)}>
              {line(p.collar.facing, 8.92)}
              {line(p.collar.facing, 7, 1, paint('linen'))}
              {line(p.collar.fold, 5, 1, paint('binding'))}
              {!small && p.trim && line(p.collar.seam, 0.9, 1, paint('brass'))}
            </g>
          </g>

          <g transform={HEAD}>
            <Symmetric>{outline(ear, skin, 0.96)}</Symmetric>
            {outline(face, skin)}
            <Symmetric>
              {!male && !small && <ellipse cx="66" cy="104" rx="6" ry="3" fill={paint('rouge')} opacity=".2" />}
              <circle
                cx="66.4"
                cy="90.6"
                r={male ? 2.4 : 2.8}
                fill={ink}
                clipPath={p.eyes.aperture ? clipRef(eyeClip) : undefined}
              />
              {line(p.eyes.d, 1.7, p.eyeInk)}
              {!small && p.eyes.lower && line(p.eyes.lower, 0.7, 0.6)}
              {male ? (
                <path
                  d={p.senior ? (p.brows.aged ?? p.brows.d) : p.brows.d}
                  fill={brow}
                  opacity={p.browInk}
                  transform={p.sternBrow ? 'matrix(1 0.15 0 1 0 -8.4)' : undefined}
                />
              ) : (
                line(p.senior ? (p.brows.aged ?? p.brows.d) : p.brows.d, 1.5, p.browInk, brow)
              )}
              {!small &&
                p.lines &&
                (p.senior
                  ? line('M71 103Q68 110 72 116', 0.8, 0.5)
                  : line('M71 103Q69.5 106.5 69.75 109.75', 0.8, 0.35))}
              {!small && p.senior && (
                <>
                  {line('M72 96Q67 98 61 96', 0.8, 0.55)}
                  {line('M56 88L52 86M56 91L52 92', 0.7, 0.5)}
                </>
              )}
            </Symmetric>
            {!small && line(p.nose.d, 1.08, 0.85)}
            {male ? line(p.mouth.d, 1.5) : <path d={p.mouth.d} fill={paint('lip')} opacity=".8" />}
            {male && !small && p.mouth.lower && line(p.mouth.lower, 0.8, 0.45)}
            {!small && p.senior && (
              <>
                {line('M68 70Q80 68 92 70', 0.7, 0.45)}
                {line('M71 74Q80 72.5 89 74', 0.7, 0.4)}
              </>
            )}
            {p.beard && outline(p.beard.d, hair, 0.72)}

            {!p.crowned && outline(p.hair.back, hair, 0.72)}
            <Symmetric>
              <path d={p.hair.front} fill={hair} />
              {line(p.hair.front, 0.72)}
              {!small && line(p.hair.strokes, 0.6, 0.45, paint('hair-strand'))}
            </Symmetric>
            {p.crowned && outline(CROWN, paint('crown'), 0.72)}
            {p.crowned && outline('M60 44H100V46H60Z', paint(headwear === 'cloth' ? 'wood' : headwear), 0.72)}
            {male && !p.crowned && headwear !== 'cloth' && outline(BAND, band, 0.72)}
            {headwear === 'cloth' ? (
              <>
                {outline(p.headwear.d, band, 0.72)}
                {!p.crowned && !p.matureUpdo && line(p.headwear.trim, 2.4, 1, band)}
                {p.matureUpdo && line('M60 47L100 45', 1.5, 1, paint('wood'))}
              </>
            ) : (
              !p.crowned && (
                <>
                  {outline(p.headwear.d, paint(headwear), 0.72)}
                  {outline(p.headwear.trim, paint(headwear), 0.72)}
                </>
              )
            )}
            {!male && !p.matureUpdo && headwear !== 'cloth' && (
              <path
                d="M112 44Q111 41 114 40Q116 39 117 42Q120 41 121 43Q122 46 118 46Q117 49 114 48Q112 47 112 44Z"
                fill={paint('lip')}
                stroke={ink}
                strokeWidth={0.72 * factor}
              />
            )}
            {p.bandaged && (
              <>
                {outline('M44 75Q80 68 116 75L116 82Q80 75 44 82Z', paint('bandage'), 0.96)}
                {!small && line('M47 78Q80 71 113 78', 0.55, 0.55)}
              </>
            )}
          </g>
        </g>
      </svg>
    </span>
  );
}
