import { useId } from 'react';
import { portraitSpec } from '../engine/portrait';
import type { Alignment, Disciple } from '../engine/types';

const paint = (tone: string) => `var(--portrait-${tone})`;

const LANDSCAPES = [
  'M0 191Q18 163 38 166Q52 150 73 151L43 181Q18 183 0 203ZM145 149Q166 126 200 118V132Q171 136 153 158Z',
  'M0 145Q21 142 37 121Q49 109 69 107Q42 130 33 149L0 156ZM139 174Q167 160 200 168V180Q179 174 151 182Z',
  'M0 182Q21 183 39 157Q53 137 72 139Q53 149 43 171Q28 192 0 196ZM138 138Q161 133 176 110L200 101V121Q179 118 150 145Z',
];

export function Portrait({
  disciple,
  size,
  alignment,
}: {
  disciple: Disciple;
  size: 'avatar' | 'card' | 'drawer';
  alignment?: Alignment;
}) {
  const id = useId();
  const p = portraitSpec(disciple, alignment);
  const faceClip = id + '-face';
  const hairClip = id + '-hair';
  const fallClip = id + '-fall';
  const hatClip = id + '-hat';
  const hatMask = p.headwear.hairline === undefined ? undefined : `url(#${hatClip})`;
  const body = p.broadShoulders
    ? 'M-8 250Q-5 220 16 198Q27 185 53 175L81 156L106 176L131 156L155 173Q184 186 193 205L210 250Z'
    : 'M-5 250Q1 225 18 204Q26 190 58 177L81 155L109 176L132 158L151 174Q180 185 190 209L205 250Z';
  const hair = paint('hair-' + p.hairTone);
  const skin = paint(p.ashen ? 'skin-ashen' : 'skin-' + p.skin);
  const robe = paint(p.cloth.mineral);

  return (
    <span className={`portrait portrait--${size}${p.deceased ? ' portrait--deceased' : ''}`}>
      <svg viewBox="0 0 200 250" role="img" aria-label={`${disciple.name}立绘`}>
        <defs>
          <clipPath id={faceClip}>
            <path d={p.face.d} />
          </clipPath>
          <clipPath id={hairClip}>
            <path d={p.hair.front} />
          </clipPath>
          <clipPath id={fallClip}>
            <path d={p.hair.back} />
          </clipPath>
          {p.headwear.hairline !== undefined && (
            <clipPath id={hatClip}>
              <rect x="0" y={p.headwear.hairline} width="200" height="250" />
            </clipPath>
          )}
        </defs>

        <path
          d="M12 133C4 91 24 53 58 34C94 13 143 25 171 54Q191 77 183 117Q172 155 130 170C83 189 30 171 12 133Z"
          fill={paint('wash')}
          opacity=".14"
        />
        <path d={LANDSCAPES[p.wash]} fill={paint('land')} opacity=".30" />
        <g fill="none" stroke={paint('land')} strokeLinecap="round">
          <path d="M0 209Q20 191 38 191M157 161Q177 146 200 147M10 135Q25 127 28 123" opacity=".43" />
          <path d="M8 215Q29 197 57 195M153 173Q182 159 200 161" strokeWidth="2.5" opacity=".26" />
        </g>

        {p.aura && (
          <g fill="none" stroke={paint('ink')} strokeLinecap="round">
            <path d="M29 144C-1 108 19 47 69 26C123 5 180 35 188 79Q198 110 172 145" strokeWidth="3.3" opacity=".16" />
            <path d="M37 141Q6 106 38 57Q56 31 91 28M132 31Q181 49 184 96Q183 114 178 119" opacity=".29" />
            <path d="M22 108Q22 65 54 43M164 52Q183 75 182 99M176 131L173 139" opacity=".21" />
          </g>
        )}

        <g
          stroke={paint('ink')}
          strokeLinecap="round"
          strokeLinejoin="round"
          transform={p.mirrored ? 'translate(200 0) scale(-1 1)' : undefined}
        >
          <g clipPath={hatMask}>
            <path d={p.hair.back} fill={hair} strokeWidth="1.35" />
            <path
              d={p.hair.strokes}
              clipPath={`url(#${fallClip})`}
              fill="none"
              stroke={paint('hair-strokes-' + p.hairTone)}
              strokeWidth="1.12"
              opacity=".85"
            />
          </g>
          <path
            d="M74 123L120 128Q118 148 133 160L112 183Q88 179 71 159Q80 147 74 123Z"
            fill={skin}
            strokeWidth="1.1"
          />
          <path
            d="M75 131Q98 151 119 137Q117 145 127 156Q111 174 79 158Q83 143 75 131Z"
            fill={paint('warm-shade')}
            stroke="none"
            opacity=".57"
          />

          <path d={body} fill={robe} strokeWidth="1.65" />
          <g stroke="none">
            <path
              d="M0 236Q29 197 63 190L77 200Q38 218 22 250H0ZM149 185Q179 199 200 229V250Q172 219 155 214Z"
              fill={paint('wash-light')}
              opacity=".22"
            />
            <path
              d="M3 235Q30 211 64 206Q48 214 31 250H0ZM136 202Q151 204 167 219L183 250H163Q156 225 136 202Z"
              fill={paint('ink')}
              opacity=".29"
            />
            <path
              d="M40 250Q62 227 81 223Q77 232 75 250ZM112 212Q137 221 156 250H134Q125 236 112 212Z"
              fill={paint('ink')}
              opacity=".17"
            />
            <path
              d="M4 247Q22 237 28 228M146 211Q160 215 174 227M48 223Q59 215 69 213"
              fill="none"
              stroke={paint('ink')}
              strokeWidth="3.6"
              opacity=".19"
            />
          </g>
          <path
            d="M7 235Q30 204 65 198M22 245Q37 226 61 220M41 250Q57 237 65 235M146 189Q177 204 192 226M139 218Q158 230 169 250M82 233L74 245"
            fill="none"
            opacity=".62"
          />
          <path d={p.collar.fold} fill={paint('ink')} fillOpacity=".31" strokeWidth="1.05" />
          <path d={p.collar.facing} fill={paint('linen')} strokeWidth="1.05" />
          <path d={p.collar.seam} fill="none" stroke={paint('wood')} strokeWidth=".9" opacity=".74" />
          {p.trim && <path d={p.collar.seam} fill="none" stroke={paint('brass')} strokeWidth="1.7" />}
          {p.hair.fall && <path d={p.hair.fall} fill={hair} strokeWidth="1.15" />}

          <path d="M65 100Q53 95 53 107Q54 117 64 121L68 114Z" fill={skin} strokeWidth=".95" />
          <path d="M56 105Q61 102 64 112L59 111" fill="none" strokeWidth=".65" opacity=".65" />
          <path d={p.face.d} fill={skin} strokeWidth="1.28" />
          <g clipPath={`url(#${faceClip})`} stroke="none">
            <path
              d="M52 66Q72 67 73 86Q65 102 73 114Q84 131 104 151Q88 150 76 139Q60 126 55 103Z"
              fill={paint('warm-shade')}
              opacity={p.ashen ? '.20' : '.51'}
            />
            <path
              d="M56 72Q81 57 108 50Q128 52 141 69L142 87Q134 72 121 72Q106 57 89 67Q72 71 61 87Z"
              fill={paint('warm-shade')}
              opacity=".32"
            />
            <path
              d="M80 108Q91 103 96 108Q92 115 82 115Z M123 106Q136 100 140 105L136 112Q129 112 123 106Z"
              fill={paint('warm-shade')}
              opacity=".50"
            />
            <path
              d="M107 94Q103 105 112 114L113 119L105 119Q99 111 101 103Z"
              fill={paint('warm-shade')}
              opacity=".44"
            />
            <path
              d="M111 144Q124 139 135 122L139 108L142 121Q137 141 117 153Z"
              fill={paint('warm-shade')}
              opacity=".33"
            />
          </g>

          <path d={p.brows.d} fill={hair} opacity={p.browInk} stroke="none" />
          <path d={p.eyes.d} fill={paint('ink')} opacity={p.eyeInk} stroke="none" />
          <path d={p.nose.d} fill="none" strokeWidth=".83" opacity=".77" />
          <path d={p.mouth.d} fill="none" stroke={paint('lip')} strokeWidth="1.02" />
          <path
            d="M78 103Q86 105 91 102M115 102Q122 104 127 100M100 139Q109 141 115 137"
            fill="none"
            strokeWidth=".68"
            opacity=".28"
          />
          {p.cheekMark && <circle cx="80" cy="110" r="1" fill={paint('ink')} stroke="none" opacity=".75" />}
          {p.lines && (
            <path
              d="M98 120Q95 121 91 129M118 118Q122 121 124 126M70 96L74 99M129 99L133 97M100 142Q108 144 115 140"
              fill="none"
              strokeWidth=".78"
              opacity={p.hairTone === 'silver' ? '.72' : '.52'}
            />
          )}
          {p.beard && (
            <path d={p.beard.d} fill={hair} stroke="none" opacity={p.beard.id === 'shadow' ? '.58' : '.93'} />
          )}

          <g clipPath={hatMask}>
            <path d={p.hair.front} fill={hair} strokeWidth="1.15" />
            <g clipPath={`url(#${hairClip})`} fill="none">
              <path d={p.hair.strokes} stroke={paint('hair-strokes-' + p.hairTone)} strokeWidth="1.12" opacity=".85" />
              <path
                d="M42 113Q52 81 85 60Q96 54 101 46M122 48Q141 53 143 77M42 125Q40 150 32 165M146 115Q147 141 158 161"
                stroke={paint('hair-strokes-' + p.hairTone)}
                strokeWidth="2.8"
                opacity=".25"
              />
            </g>
          </g>
          <path d={p.headwear.d} fill={paint(p.headwear.material)} strokeWidth="1.05" />
          <path d={p.headwear.trim} fill="none" stroke={paint('wash-light')} strokeWidth=".82" opacity=".66" />

          {p.bandaged && (
            <g>
              <path
                d="M43 74Q84 61 137 69L142 79Q90 72 47 85L40 94L36 91L41 80Z"
                fill={paint('bandage')}
                strokeWidth=".91"
              />
              <path
                d="M46 77Q88 66 138 73M51 81Q83 72 117 74M42 79L39 88"
                fill="none"
                stroke={paint('wood')}
                strokeWidth=".72"
                opacity=".65"
              />
            </g>
          )}
        </g>
      </svg>
    </span>
  );
}
