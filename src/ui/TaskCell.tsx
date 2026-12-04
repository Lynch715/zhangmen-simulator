import { TASKS } from '../data/core';
import { REGIONS, REGION_MAP } from '../data/world';
import { canLearn } from '../engine/disciple';
import { assignTask } from '../engine/game';
import { skillDef } from '../engine/skillCatalog';
import type { Assignment, Disciple, TaskKind } from '../engine/types';
import { useGame } from './context';

export function TaskCell({ d }: { d: Disciple }) {
  const { g, act } = useGame();
  if (d.expedition)
    return (
      <span className="azurite">
        历练·{REGION_MAP[d.expedition.regionId].name.split('·')[0]} 余{d.expedition.remaining}旬
      </span>
    );
  const set = (task: Assignment) => act((g) => assignTask(g, d.id, task));
  const disabled = !!(g.retreat || g.gameOver);
  const kinds = Object.keys(TASKS) as TaskKind[];
  const learnable = g.library.map((id) => skillDef(g, id)).filter((s) => !canLearn(d, s));
  const known = d.skills.filter((s) => s.level > 0);
  const selected = d.task.skillId;
  return (
    <span className="row task-selects" onClick={(e) => e.stopPropagation()}>
      <select
        aria-label={`${d.name}差事`}
        disabled={disabled}
        value={d.task.kind}
        onChange={(e) => {
          const kind = e.target.value as TaskKind;
          set({
            kind,
            skillId: kind === '研习' ? learnable[0]?.id : kind === '传功' ? known[0]?.id : undefined,
            regionId: kind === '历练' ? (d.task.regionId ?? 'zhongyuan') : undefined,
          });
        }}
      >
        {kinds.map((kind) => (
          <option key={kind}>{kind}</option>
        ))}
      </select>
      {d.task.kind === '研习' && (
        <select
          aria-label={`${d.name}研习武学`}
          disabled={disabled}
          value={selected ?? ''}
          onChange={(e) => set({ kind: '研习', skillId: e.target.value })}
        >
          {!selected && (
            <option value="" disabled>
              {learnable.length ? '请选择秘籍' : '无可学秘籍'}
            </option>
          )}
          {selected && !learnable.some((skill) => skill.id === selected) && (
            <option value={selected} disabled>
              {skillDef(g, selected)?.name ?? '原秘籍'}（无法研习）
            </option>
          )}
          {learnable.map((s) => {
            const l = d.skills.find((x) => x.id === s.id);
            return (
              <option key={s.id} value={s.id}>
                {s.name}
                {l ? ` ${l.level}层` : ''}
              </option>
            );
          })}
        </select>
      )}
      {d.task.kind === '传功' && (
        <select
          aria-label={`${d.name}传功武学`}
          disabled={disabled}
          value={selected ?? ''}
          onChange={(e) => set({ kind: '传功', skillId: e.target.value })}
        >
          {!known.some((skill) => skill.id === selected) && (
            <option value={selected ?? ''} disabled>
              {known.length ? '请选择武学' : '无已学武学'}
            </option>
          )}
          {known.map((s) => (
            <option key={s.id} value={s.id}>
              {skillDef(g, s.id).name} {s.level}层
            </option>
          ))}
        </select>
      )}
      {d.task.kind === '历练' && (
        <select
          aria-label={`${d.name}历练地区`}
          disabled={disabled}
          value={d.task.regionId ?? 'zhongyuan'}
          onChange={(e) => set({ kind: '历练', regionId: e.target.value })}
        >
          {REGIONS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} 险{'★'.repeat(r.danger)}
            </option>
          ))}
        </select>
      )}
    </span>
  );
}
