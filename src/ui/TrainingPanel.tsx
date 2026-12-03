import { REALMS } from '../data/core';
import { forecastTraining, trainingContext } from '../engine/training';
import type { Disciple } from '../engine/types';
import { Bar, Realm, TableScroll } from './common';
import { useGame, useSort } from './context';
import { signed } from './format';
import { TaskCell } from './TaskCell';

const points = (value: number) => Math.round(value * 10) / 10;

export function TrainingPanel({ members }: { members: Disciple[] }) {
  const { g, openDisciple } = useGame();
  const context = trainingContext(members);
  const rows = members.map((d) => ({ d, ...forecastTraining(g, d, context) }));
  const { sorted, header } = useSort(
    rows,
    {
      name: ({ d }) => d.name,
      cultivation: ({ d }) => d.cultivation,
      growth: ({ growth }) => growth ?? -1,
      skill: ({ skill }) => skill?.progress ?? -1,
      learn: ({ skill, growth }) => (growth === null ? -1 : (skill?.gain ?? -1)),
      breakthrough: ({ breakthrough }) => breakthrough.chance ?? -1,
    },
    'growth',
  );

  return (
    <>
      <p className="dim meta">按当前差事估算下旬增量，修为增长未扣冲关消耗。点击表头排序，改派后即时重算。</p>
      <TableScroll label="弟子培养数据" card>
        <table className="training-table">
          <thead>
            <tr>
              {header('name', '姓名')}
              <th scope="col">调整差事</th>
              {header('cultivation', '当前修为')}
              {header('growth', '修为增长／旬')}
              {header('skill', '武学本层进度')}
              {header('learn', '武学增长／旬')}
              {header('breakthrough', '突破概率')}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ d, growth, skill, taskNote, breakthrough }) => {
              const need = REALMS[d.realm].need;
              return (
                <tr key={d.id}>
                  <td>
                    <button className="quiet inline-action" onClick={() => openDisciple(d.id)}>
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
                    {growth === null ? (
                      <span className="dim">待历练结算</span>
                    ) : (
                      <strong className="digits">{signed(growth)}</strong>
                    )}
                    {taskNote && growth !== null && <div className="meta dim training-note">{taskNote}</div>}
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
                    {skill && growth !== null ? (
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
                      <strong className="digits gold">{Math.round(breakthrough.chance * 100)}%</strong>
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
