import { REALMS } from '../data/core';
import { useState } from 'react';
import { turnLabel } from '../engine/disciple';
import { skillDef } from '../engine/skillCatalog';
import { forecastTraining, trainingContext } from '../engine/training';
import { TRAINING_HISTORY_LIMIT, type TrainingTurn } from '../engine/trainingHistory';
import type { Disciple } from '../engine/types';
import { alive } from '../engine/world';
import { Bar, Realm, TableScroll } from './common';
import { useGame, useSort } from './context';
import { signed } from './format';
import { TaskCell } from './TaskCell';

const points = (value: number) => Math.round(value * 10) / 10;
const actualPoints = (value: number) => Math.round(value * 100) / 100;

function recentTraining(history: TrainingTurn[], id: string) {
  const periods = [...history].reverse().flatMap(({ turn, disciples }) => {
    if (!Object.hasOwn(disciples, id)) return [];
    const result = disciples[id];
    const skillTotal = Object.values(result.skills).reduce((a, b) => a + b, 0);
    return [{ turn, ...result, skillTotal }];
  });
  return {
    periods,
    cultivation: periods.reduce((sum, result) => sum + result.cultivation, 0),
    skillTotal: periods.reduce((sum, result) => sum + result.skillTotal, 0),
  };
}

function ActualTraining({
  recent,
  metric,
}: {
  recent: ReturnType<typeof recentTraining>;
  metric: 'cultivation' | 'skillTotal';
}) {
  const { g } = useGame();
  if (!recent.periods.length) return <span className="faint">暂无实绩</span>;
  return (
    <>
      <strong className="digits">合计 {signed(actualPoints(recent[metric]))}</strong>
      <ul className="training-periods">
        {recent.periods.map((result) => {
          const skills = Object.entries(result.skills);
          const breakdown =
            metric === 'cultivation'
              ? result.breakthrough !== 0
                ? `冲关 ${signed(result.breakthrough)}，净变动 ${signed(actualPoints(result.cultivation + result.breakthrough))}`
                : ''
              : skills
                  .map(([id, gain]) => {
                    const name = skillDef(g, id)?.name ?? id;
                    return skills.length === 1 ? name : `${name} ${signed(gain)}`;
                  })
                  .join('、');
          return (
            <li key={result.turn}>
              <div className="training-period">
                <span className="dim">{turnLabel(result.turn)}</span>
                <strong className="digits">{signed(actualPoints(result[metric]))}</strong>
              </div>
              {breakdown && <div className="dim training-note">{breakdown}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function TrainingPanel({ members }: { members: Disciple[] }) {
  const { g, openDisciple } = useGame();
  const [actual, setActual] = useState(false);
  const context = trainingContext(alive(g));
  const rows = members.map((d) => ({
    d,
    ...forecastTraining(g, d, context),
    recent: recentTraining(g.trainingHistory, d.id),
  }));
  const { sorted, header } = useSort(
    rows,
    {
      name: ({ d }) => d.name,
      cultivation: ({ d }) => d.cultivation,
      growth: ({ growth, recent }) =>
        actual ? (recent.periods.length ? recent.cultivation : -Infinity) : (growth ?? -1),
      skill: ({ skill }) => skill?.progress ?? -1,
      learn: ({ skill, growth, recent }) =>
        actual ? (recent.periods.length ? recent.skillTotal : -Infinity) : growth === null ? -1 : (skill?.gain ?? -1),
      breakthrough: ({ breakthrough }) => breakthrough.chance ?? -1,
    },
    'growth',
  );

  return (
    <>
      <div className="row training-view">
        <div className="row" role="group" aria-label="培养数据时段">
          <button
            aria-pressed={!actual}
            className={actual ? 'small' : 'small is-selected'}
            onClick={() => setActual(false)}
          >
            下旬预估
          </button>
          <button
            aria-pressed={actual}
            className={actual ? 'small is-selected' : 'small'}
            onClick={() => setActual(true)}
          >
            近{TRAINING_HISTORY_LIMIT}旬实绩
          </button>
        </div>
        <p className="dim meta">
          {actual
            ? g.trainingHistory.length
              ? '按旬列实际增长，修为合计未扣冲关消耗。点击增长列按合计排序。'
              : '推进一旬后开始记录实绩。'
            : '按当前差事估算下旬增量，修为增长未扣冲关消耗。点击表头排序，改派后即时重算。'}
        </p>
      </div>
      <TableScroll label="弟子培养数据" card className="dossier">
        <table className="training-table">
          <thead>
            <tr>
              {header('name', '姓名')}
              <th scope="col">调整差事</th>
              {header('cultivation', '当前修为')}
              {header('growth', actual ? '实绩 · 修为增长' : '修为增长／旬')}
              {header('skill', '武学本层进度')}
              {header('learn', actual ? '实绩 · 武学增长' : '武学增长／旬')}
              {header('breakthrough', '突破概率')}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ d, growth, skill, taskNote, breakthrough, recent }) => {
              const need = REALMS[d.realm].need;
              return (
                <tr key={d.id}>
                  <td>
                    <button className="quiet inline-action disciple-name" onClick={() => openDisciple(d.id)}>
                      {d.name}
                    </button>
                    <div className="meta dim">
                      {d.rank} · <Realm r={d.realm} />
                    </div>
                  </td>
                  <td>
                    <TaskCell d={d} />
                  </td>
                  <td>
                    <span className="digits">
                      {Math.floor(d.cultivation)}
                      {need === null ? '' : ` / ${need}`}
                    </span>
                    {need !== null && <Bar v={d.cultivation} max={need} />}
                  </td>
                  <td>
                    {actual ? (
                      <ActualTraining recent={recent} metric="cultivation" />
                    ) : (
                      <>
                        {growth === null ? (
                          <span className="dim">待历练结算</span>
                        ) : (
                          <strong className="digits">{signed(growth)}</strong>
                        )}
                        {taskNote && growth !== null && <div className="meta dim training-note">{taskNote}</div>}
                      </>
                    )}
                  </td>
                  <td>
                    {skill ? (
                      <>
                        <div>
                          {skill.def.name} <span className="meta dim">· {skill.source}</span>
                        </div>
                        <div className="meta dim">
                          {skill.level}/{skill.def.maxLevel} 层 ·{' '}
                          {skill.level >= skill.def.maxLevel
                            ? '大成'
                            : `${skill.progress >= 100 ? 100 : Math.min(99.9, points(skill.progress))}%`}
                        </div>
                        <Bar v={skill.progress} />
                      </>
                    ) : (
                      <span className="faint">暂无目标武学</span>
                    )}
                  </td>
                  <td>
                    {actual ? (
                      <ActualTraining recent={recent} metric="skillTotal" />
                    ) : skill && growth !== null ? (
                      <>
                        <strong className="digits">{signed(points(skill.gain))}</strong>
                        {skill.block && <div className="meta dim training-note">{skill.block}</div>}
                        {skill.aid && <div className="meta dim">{skill.aid}加成</div>}
                      </>
                    ) : (
                      <span className="faint">—</span>
                    )}
                  </td>
                  <td>
                    {breakthrough.chance !== null && (
                      <strong className="digits gamboge">{Math.round(breakthrough.chance * 100)}%</strong>
                    )}
                    <div className="meta dim">{breakthrough.status}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p className="faint meta">突破概率按当前内功、丹药和瓶颈状态计算。武学进度以本层 100 点为满。</p>
    </>
  );
}
