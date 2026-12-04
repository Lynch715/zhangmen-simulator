import { ATTR_KEYS, ATTR_NAMES } from '../data/core';
import { TRAIT_MAP } from '../data/traits';
import { mainNeigong } from '../engine/disciple';
import { skillDef } from '../engine/skillCatalog';
import type { Alignment, Disciple } from '../engine/types';
import { AptTag, Realm } from './common';
import { useGame } from './context';
import { Portrait } from './Portrait';
import { TaskCell } from './TaskCell';
import { AspirationRecord } from './Aspiration';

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
  const strengths = [...ATTR_KEYS]
    .sort((a, b) => d.attrs[b] - d.attrs[a])
    .slice(0, 2)
    .map((key) => ATTR_NAMES[key]);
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

        <div className="dossier-strengths meta">
          <span>长于{strengths[0]}、</span>
          <span>{strengths[1]}</span>
        </div>
      </div>
      <AspirationRecord d={d} />
      <div className="dossier-task">
        <TaskCell d={d} />
      </div>
    </article>
  );
}
