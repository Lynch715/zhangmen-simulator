import { ASPIRATION_RULES } from '../data/aspirations';
import { aspirationView } from '../engine/aspirations';
import type { Disciple } from '../engine/types';
import { alive } from '../engine/world';
import { Bar } from './common';
import { useGame } from './context';

export function AspirationRecord({ d, detailed = false }: { d: Disciple; detailed?: boolean }) {
  const { g } = useGame();
  const a = aspirationView(g, d);
  if (!a) return null;
  const progress = a.status === 'fulfilled' ? 100 : Math.min(99, Math.floor(a.progress * 100));
  const soon = a.remaining !== undefined && a.remaining <= ASPIRATION_RULES.soonTurns;
  const state =
    a.status === 'fulfilled' ? '已达成' : a.status === 'expired' ? '已逾期' : !d.alive ? '已中止' : undefined;
  const tone = a.status === 'fulfilled' ? 'malachite' : a.status === 'expired' || (soon && !state) ? 'cinnabar' : 'dim';
  return (
    <section className="aspiration-record meta" aria-label="弟子志向">
      <div className="aspiration-line">
        <span>
          <span className="dim">志向 · </span>
          {a.def.title}
        </span>
        <span className={tone}>{state ?? (a.remaining === undefined ? '不限' : `余 ${a.remaining} 旬`)}</span>
      </div>
      <div className="aspiration-meter">
        <Bar v={progress} max={100} />
        <span className="dim" aria-label={`志向进度 ${progress}%`}>
          {progress}%
        </span>
      </div>
      {detailed && !state && a.detail && <div className="dim">{a.detail}</div>}
      {detailed && !state && a.halfway === 'stalled' && a.progress <= a.baseline && (
        <div className="cinnabar">期限过半而未推进，每月心情 −{ASPIRATION_RULES.stalledMood}</div>
      )}
    </section>
  );
}

export function AspirationWatch() {
  const { g, openDisciple } = useGame();
  const due = alive(g)
    .flatMap((d) => {
      const a = aspirationView(g, d);
      return a?.status === 'active' && a.remaining !== undefined && a.remaining <= ASPIRATION_RULES.soonTurns
        ? [{ d, title: a.def.title, remaining: a.remaining }]
        : [];
    })
    .sort((a, b) => a.remaining - b.remaining);
  if (!due.length) return null;
  return (
    <section className="card aspiration-watch" aria-labelledby="aspiration-watch-title">
      <h3 id="aspiration-watch-title">志向将近到期</h3>
      <ul>
        {due.map(({ d, title, remaining }) => (
          <li key={d.id}>
            <button className="quiet inline-action gamboge" onClick={() => openDisciple(d.id)}>
              {d.name}
            </button>
            <span>{title}</span>
            <span className="cinnabar meta">余 {remaining} 旬</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
