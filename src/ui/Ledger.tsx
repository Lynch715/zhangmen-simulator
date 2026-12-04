import { useState } from 'react';
import { MONTHS } from '../data/core';
import { turnLabel, yearLabel } from '../engine/disciple';
import { ledgerReport, LEDGER_SOURCES, RESOURCE_KEYS, RESOURCE_NAMES, type ResourceKey } from '../engine/ledger';
import { Bar, TableScroll } from './common';
import { useGame } from './context';
import { netColor, signed } from './format';

const monthLabel = (turn: number) => `${yearLabel(turn)}${MONTHS[Math.floor((turn % 36) / 3)]}`;
const actions = [
  { page: '弟子', label: '调派弟子' },
  { page: '建筑', label: '查看建筑' },
  { page: '仓库坊市', label: '前往坊市' },
  { page: '年鉴', label: '查看年鉴' },
] as const;

export function Ledger() {
  const { g, openManagement } = useGame();
  const [resource, setResource] = useState<ResourceKey>('silver');
  const [period, setPeriod] = useState<number>();
  const months = g.ledger.map((month) => ({ month, report: ledgerReport(month, resource) }));
  const current = months.at(-1)!;
  const selected = months.find(({ month }) => month.turn === period) ?? current;
  const { report, month } = selected;
  const isCurrent = selected === current;
  const sources = [...report.sources].sort((a, b) => b.income + b.expense - a.income - a.expense);
  const maxNet = Math.max(1, ...months.map(({ report }) => Math.abs(report.net)));
  const indicators = [
    { label: '期初库存', value: report.opening, color: '' },
    { label: '实收', value: report.income, color: 'malachite' },
    { label: '实支', value: report.expense, color: 'cinnabar' },
    { label: isCurrent ? '当前库存' : '期末库存', value: report.closing, color: 'gamboge' },
  ];

  return (
    <section className="grid" aria-labelledby="ledger-heading">
      <header className="row">
        <h2 className="title-slip" id="ledger-heading">
          经营账本
        </h2>
        <span className="sp" />
        <label className="row">
          资源
          <select value={resource} onChange={(event) => setResource(event.target.value as ResourceKey)}>
            {RESOURCE_KEYS.map((key) => (
              <option value={key} key={key}>
                {RESOURCE_NAMES[key]}
              </option>
            ))}
          </select>
        </label>
        <label className="row">
          账期
          <select
            value={isCurrent ? '' : month.turn}
            onChange={(event) => setPeriod(event.target.value ? Number(event.target.value) : undefined)}
          >
            <option value="">本月 · {monthLabel(current.month.turn)}</option>
            {months
              .slice(0, -1)
              .reverse()
              .map(({ month }) => (
                <option value={month.turn} key={month.turn}>
                  {monthLabel(month.turn)}
                </option>
              ))}
          </select>
        </label>
      </header>
      {month.turn % 3 !== 0 && <p className="notice meta">本期从 {turnLabel(month.turn)} 开始入账。</p>}
      <div className="grid g4">
        {indicators.map(({ label, value, color }) => (
          <div className="card" key={label}>
            <div className="dim meta">{label}</div>
            <div className={`metric-title digits ${color}`}>{value.toLocaleString('zh-CN')}</div>
          </div>
        ))}
      </div>
      <div className="row">
        <span className="dim">收支净额</span>
        <strong className={`digits ${netColor(report.net)}`}>{signed(report.net)}</strong>
        <span className="sp" />
        {actions.map(({ page, label }) => (
          <button className="small" key={page} onClick={() => openManagement(page)}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid g2">
        <section className="card">
          <h3>收支来源</h3>
          {sources.length ? (
            <TableScroll label="分来源收支">
              <table>
                <thead>
                  <tr>
                    <th scope="col">来源</th>
                    <th scope="col">实收</th>
                    <th scope="col">实支</th>
                    <th scope="col">净额</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map(({ source, income, expense, net }) => (
                    <tr key={source}>
                      <td>{LEDGER_SOURCES[source]}</td>
                      <td>{income || '—'}</td>
                      <td>{expense || '—'}</td>
                      <td className={netColor(net)}>{signed(net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <p className="faint">本期还没有{RESOURCE_NAMES[resource]}变动。</p>
          )}
        </section>
        <section className="card">
          <h3>月度走势</h3>
          <TableScroll label="月度库存走势">
            <table className="ledger-trend">
              <thead>
                <tr>
                  <th scope="col">账期</th>
                  <th scope="col">库存</th>
                  <th scope="col">收支净额</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map(({ month: point, report: trend }) => (
                  <tr key={point.turn} className={point === month ? 'sel' : undefined}>
                    <td>{point === current.month ? '本月（未结）' : monthLabel(point.turn)}</td>
                    <td>{trend.closing.toLocaleString('zh-CN')}</td>
                    <td>
                      <div className={`net-bar ${netColor(trend.net)}`}>
                        <span>{signed(trend.net)}</span>
                        <Bar v={Math.abs(trend.net)} max={maxNet} color="currentColor" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </section>
      </div>
    </section>
  );
}
