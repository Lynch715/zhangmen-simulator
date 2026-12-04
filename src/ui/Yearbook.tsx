import { useState } from 'react';
import { REALMS } from '../data/core';
import type { YearRecord } from '../engine/types';
import { TableScroll } from './common';
import { useGame } from './context';

const metrics = {
  银两: 'silver',
  粮食: 'grain',
  声望: 'fame',
  弟子: 'members',
  实力排名: 'rank',
  境界分布: 'realms',
} as const;
type Metric = keyof typeof metrics;
const colors = [
  'var(--ink-3)',
  'var(--gamboge)',
  'var(--malachite)',
  'var(--azurite)',
  'var(--indigo-ink)',
  'var(--ochre)',
  'var(--cinnabar)',
];
const W = 700,
  H = 250,
  L = 65,
  R = 28,
  T = 20,
  B = 36;

function Trend({ records, metric }: { records: YearRecord[]; metric: Metric }) {
  const field = metrics[metric];
  const ranking = field === 'rank';
  const series =
    field === 'realms'
      ? REALMS.map((r, i) => ({ name: r.name, color: colors[i], values: records.map((y) => y.realms[i]) }))
      : [{ name: metric, color: 'var(--gamboge)', values: records.map((y) => y[field]) }];
  const maximum = ranking
    ? Math.max(...records.map((y) => y.sects), 2)
    : Math.max(...series.flatMap((s) => s.values), 1);
  const ticks = [
    ...new Set(
      Array.from({ length: 5 }, (_, i) => Math.round(ranking ? 1 + ((maximum - 1) * i) / 4 : (maximum * i) / 4)),
    ),
  ];
  const x = (i: number) => (records.length === 1 ? (L + W - R) / 2 : L + (i / (records.length - 1)) * (W - L - R));
  const y = (v: number) => T + (ranking ? (v - 1) / (maximum - 1) : 1 - v / maximum) * (H - T - B);
  const gap = Math.max(1, Math.ceil(records.length / 8));
  return (
    <>
      <div className="table-scroll">
        <svg className="trend-chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${metric}逐年走势`}>
          <title>{metric}逐年走势</title>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={L} y1={y(tick)} x2={W - R} y2={y(tick)} stroke="currentColor" opacity="0.18" />
              <text x={L - 7} y={y(tick)} fill="currentColor" fontSize="16" textAnchor="end" dominantBaseline="middle">
                {tick.toLocaleString('zh-CN')}
              </text>
            </g>
          ))}
          {records.map(
            (record, i) =>
              (i % gap === 0 || (i === records.length - 1 && i % gap >= gap / 2)) && (
                <text key={record.year} x={x(i)} y={H - 10} fill="currentColor" fontSize="16" textAnchor="middle">
                  {record.year}年
                </text>
              ),
          )}
          {series.map((s) => (
            <g key={s.name} stroke={s.color} fill={s.color}>
              <polyline
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
                fill="none"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              {s.values.map((v, i) => (
                <circle key={records[i].year} cx={x(i)} cy={y(v)} r={records.length > 30 ? 2 : 3}>
                  <title>
                    {records[i].year}年 · {s.name} {v}
                  </title>
                </circle>
              ))}
            </g>
          ))}
        </svg>
      </div>
      {field === 'realms' && (
        <div className="row">
          {series.map((s) => (
            <span key={s.name} style={{ color: s.color }}>
              ● {s.name}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

export function Yearbook() {
  const { g } = useGame();
  const [metric, setMetric] = useState<Metric>('银两');
  return (
    <div className="grid">
      <div className="row">
        <h2 className="title-slip">年鉴</h2>
        <span className="sp" />
        {g.history.length > 0 && (
          <label className="row">
            指标
            <select value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
              {Object.keys(metrics).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {g.history.length === 0 ? (
        <p className="faint">首次结算年终后可查看数据。</p>
      ) : (
        <>
          <div className="card">
            <Trend records={g.history} metric={metric} />
          </div>
          <TableScroll label="年终统计" card>
            <table>
              <thead>
                <tr>
                  {['天元', '银两', '粮食', '声望', '人数', ...REALMS.map((r) => r.name), '实力排名'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...g.history].reverse().map((row) => (
                  <tr key={row.year}>
                    {[
                      row.year,
                      row.silver,
                      row.grain,
                      row.fame,
                      row.members,
                      ...row.realms,
                      `${row.rank}/${row.sects}`,
                    ].map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </>
      )}
    </div>
  );
}
