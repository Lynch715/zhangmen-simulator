import { ATTR_KEYS, ATTR_NAMES } from '../data/core';
import { TRAIT_MAP } from '../data/traits';
import { mainNeigong } from '../engine/disciple';
import { skillDef } from '../engine/skillCatalog';
import type { Alignment, Disciple } from '../engine/types';
import { AptTag, Bar, Realm } from './common';
import { useGame } from './context';
import { attrColor } from './format';
import { Portrait } from './Portrait';
import { TaskCell } from './TaskCell';

function traitTone(name: string) {
  const trait = TRAIT_MAP[name];
  if (!trait || trait.align) return '';
  const effects = Object.entries(trait.mod).map(([key, value]) => (key === 'wageSensitive' ? -value : value));
  if (effects.some((n) => n > 0) && effects.every((n) => n >= 0)) return ' trait-tag-benefit';
  if (effects.some((n) => n < 0) && effects.every((n) => n <= 0)) return ' trait-tag-cost';
  return '';
}

export function TraitTags({ traits }: { traits: string[] }) {
  if (!traits.length) return null;
  return (
    <div className="disciple-traits">
      {traits.map((t) => (
        <span key={t} className={`tag${traitTone(t)}`} title={TRAIT_MAP[t]?.desc}>
          {t}
        </span>
      ))}
    </div>
  );
}

export function DiscipleDossier({ d, alignment }: { d: Disciple; alignment: Alignment }) {
  const { g, openDisciple } = useGame();
  const main = mainNeigong(d);
  const skill = main && skillDef(g, main.id)?.name;
  return (
    <article className="dossier disciple-dossier">
      <div className="dossier-subject">
        <Portrait disciple={d} size="card" alignment={alignment} />
        <TraitTags traits={d.traits} />
      </div>
      <div className="dossier-record">
        <h3>
          <button className="quiet inline-action disciple-name" onClick={() => openDisciple(d.id)}>
            {d.name}
          </button>
        </h3>
        <div className="meta dim">
          {d.age} 岁 · {d.rank}
          {g.tournamentEntrants.includes(d.id) && (
            <span className="gamboge" title="武林大会参赛">
              {' '}
              ⚑
            </span>
          )}
        </div>
        <div className="dossier-badges meta">
          <Realm r={d.realm} />
          <AptTag attrs={d.attrs} seal />
        </div>
        <div className="dossier-skill meta dim">{skill ? `主修 ${skill}` : '未定主修'}</div>

        <dl className="dossier-attributes" aria-label="先天属性">
          {ATTR_KEYS.map((key) => (
            <div key={key}>
              <dt aria-label={ATTR_NAMES[key]} title={ATTR_NAMES[key]}>
                {ATTR_NAMES[key].slice(0, 1)}
              </dt>
              <dd className="digits" style={{ color: attrColor(d.attrs[key]) }}>
                <Bar v={d.attrs[key]} color={attrColor(d.attrs[key])} />
                {d.attrs[key]}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="dossier-task">
        <TaskCell d={d} />
      </div>
    </article>
  );
}
