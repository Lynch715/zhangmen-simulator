import { useState } from 'react';
import { GRADE_NAMES } from '../data/skills';
import { createSkill, creationBlock, creationCandidates, previewCreation } from '../engine/creation';
import type { CreationStyle } from '../engine/types';
import { useGame } from './context';

export function CreationPanel() {
  const { g, act } = useGame();
  const [authorId, setAuthorId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [style, setStyle] = useState<CreationStyle>('传习');
  const [name, setName] = useState('');
  const blocked = creationBlock(g);
  const candidates = blocked ? [] : creationCandidates(g);
  const selected = candidates.find(({ author }) => author.id === authorId) ?? candidates[0];
  const source = selected?.sources.find((s) => s.id === sourceId) ?? selected?.sources[0];
  const preview = source ? previewCreation(source, style) : null;

  return (
    <details className="card creation-form">
      <summary>自创武学</summary>
      <p className="dim">藏经阁达 3 级后，可由一流、悟性至少 55 的掌门、长老或亲传，以已学至半数层的馆藏武学为根基。</p>
      {blocked && <p className="cinnabar">{blocked}</p>}
      {!blocked && !selected && <p className="dim">暂无符合条件的创武者与根基武学。</p>}
      {selected && source && preview && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            act((next) => createSkill(next, { authorId: selected.author.id, sourceId: source.id, name, style }));
          }}
        >
          <div className="row">
            <label>
              创武者{' '}
              <select
                value={selected.author.id}
                onChange={(event) => {
                  setAuthorId(event.target.value);
                  setSourceId('');
                }}
              >
                {candidates.map(({ author }) => (
                  <option key={author.id} value={author.id}>
                    {author.name}（{author.rank}）
                  </option>
                ))}
              </select>
            </label>
            <label>
              根基武学{' '}
              <select value={source.id} onChange={(event) => setSourceId(event.target.value)}>
                {selected.sources.map((base) => (
                  <option key={base.id} value={base.id}>
                    {base.name}（{GRADE_NAMES[base.grade]}·{base.type}）
                  </option>
                ))}
              </select>
            </label>
            <label>
              创武方向{' '}
              <select value={style} onChange={(event) => setStyle(event.target.value as CreationStyle)}>
                <option value="传习">传习 · 降低难度和威力</option>
                <option value="精研">精研 · 提高威力和难度</option>
              </select>
            </label>
            <label>
              武学名 <input value={name} maxLength={24} onChange={(event) => setName(event.target.value)} />
            </label>
            <button
              className="primary"
              type="submit"
              disabled={
                !name.trim() || g.res.silver < preview.silver || selected.author.cultivation < preview.cultivation
              }
            >
              创立武学
            </button>
          </div>
          <p className="dim">
            威力 {source.power} → {preview.power}，难度 {source.difficulty} → {preview.difficulty}。消耗{' '}
            {preview.silver} 两及创武者 {preview.cultivation} 修为。创武者习得一层，其余弟子可在藏经阁研习。
          </p>
        </form>
      )}
    </details>
  );
}
