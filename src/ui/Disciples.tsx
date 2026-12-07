import { useEffect, useRef, useState } from 'react';
import { ATTR_KEYS, ATTR_NAMES, RANKS, REALMS, TASKS } from '../data/core';
import { ITEM_MAP } from '../data/items';
import { GRADE_NAMES } from '../data/skills';
import { skillDef } from '../engine/skillCatalog';
import {
  aptitudeScore,
  breakthroughDetails,
  cultivateRate,
  learnRateDetails,
  maxHp,
  maxNeili,
  powerScore,
} from '../engine/disciple';
import { dismiss, setRank, toggleEntrant } from '../engine/game';
import { assignMaster, displayedRelation } from '../engine/relations';
import { applyItem } from '../engine/turn';
import type { Disciple, GameState, Rank, TaskKind } from '../engine/types';
import { alive, capacity, playerAlign } from '../engine/world';
import { AptTag, Bar, Realm, Reckon, TableScroll } from './common';
import { useGame, useSort } from './context';
import { DiscipleDossier, TraitTags } from './DiscipleDossier';
import { AspirationRecord } from './Aspiration';
import { attrColor, goodColor, signed, warnColor } from './format';
import { Portrait } from './Portrait';
import { TaskCell } from './TaskCell';
import { TrainingPanel } from './TrainingPanel';

const find = (g: GameState, id: string) => g.disciples.find((d) => d.id === id)!;
const percent = (value: number) => Math.round(value * 1000) / 10;
type DiscipleView = 'dossier' | 'ledger';

function viewKey() {
  return import.meta.env.MODE === 'portal' ? 'zhangmen-simulator:disciple-view' : 'zhangmen-disciple-view';
}

function readView(): DiscipleView {
  try {
    return localStorage.getItem(viewKey()) === 'ledger' ? 'ledger' : 'dossier';
  } catch {
    return 'dossier';
  }
}

const SORT_LABELS = {
  rank: '身份',
  realm: '境界／修为',
  apt: '资质',
  power: '战力',
  age: '年龄',
  name: '姓名',
  ...ATTR_NAMES,
  stamina: '体力',
  injury: '伤势',
  mood: '心情',
  loyalty: '忠诚',
};

export function Disciples() {
  const { g, act, openDisciple } = useGame();
  const ds = alive(g);
  const [view, setView] = useState(readView);
  const [training, setTraining] = useState(true);
  const [rankFilter, setRankFilter] = useState('');
  const [realmFilter, setRealmFilter] = useState('');
  const [taskFilter, setTaskFilter] = useState('');
  const members = ds.filter(
    (d) =>
      (!rankFilter || d.rank === rankFilter) &&
      (realmFilter === '' || d.realm === Number(realmFilter)) &&
      (!taskFilter || (d.expedition ? '历练' : d.task.kind) === taskFilter),
  );
  const { sorted, header, sortKey, asc, selectKey, flipDirection } = useSort(
    members,
    {
      rank: (d) => -RANKS[d.rank].order,
      realm: (d) => d.realm * 1e6 + d.cultivation,
      apt: (d) => aptitudeScore(d.attrs),
      power: (d) => powerScore(g, d),
      age: (d) => d.age,
      ...Object.fromEntries(ATTR_KEYS.map((k) => [k, (d: Disciple) => d.attrs[k]])),
      stamina: (d) => d.stamina,
      injury: (d) => d.injury,
      mood: (d) => d.mood,
      loyalty: (d) => d.loyalty,
      name: (d) => d.name,
    },
    'rank',
  );
  const selectView = (next: DiscipleView) => {
    setView(next);
    try {
      localStorage.setItem(viewKey(), next);
    } catch {
      // 存储受限时在当前页面保留选择。
    }
  };
  const all = (k: TaskKind) =>
    act((g) => {
      for (const d of alive(g)) if (!d.expedition && d.rank !== '掌门') d.task = { kind: k };
      return `全员${k}`;
    });
  return (
    <div className="disciple-page">
      <div className="row disciple-toolbar">
        <h2 className="title-slip">
          {view === 'dossier' ? '弟子卷宗' : '弟子账房'}（{ds.length}/{capacity(g)}）
        </h2>
        <div className="row" role="group" aria-label="弟子视图">
          {(['dossier', 'ledger'] as const).map((next) => (
            <button
              key={next}
              className={view === next ? 'small is-selected' : 'small'}
              aria-pressed={view === next}
              onClick={() => selectView(next)}
            >
              {next === 'dossier' ? '卷宗' : '账房'}
            </button>
          ))}
        </div>
        <span className="sp" />
        <div className="row disciple-batch" role="group" aria-label="批量分派">
          {(['修炼', '休养', '农耕', '经营'] as TaskKind[]).map((k) => (
            <button key={k} className="small" onClick={() => all(k)}>
              全员{k}
            </button>
          ))}
          <button
            className="small"
            onClick={() =>
              act((g) => {
                let n = 0;
                for (const d of alive(g))
                  if (!d.expedition && (d.injury >= 40 || d.stamina < 25)) {
                    d.task = { kind: '休养' };
                    n++;
                  }
                return `${n}人改为休养`;
              })
            }
          >
            伤者休养
          </button>
        </div>
      </div>
      <div className="row disciple-filters" role="group" aria-label="筛选与排序">
        <select aria-label="按身份筛选" value={rankFilter} onChange={(e) => setRankFilter(e.target.value)}>
          <option value="">所有身份</option>
          {Object.keys(RANKS).map((rank) => (
            <option key={rank}>{rank}</option>
          ))}
        </select>
        <select aria-label="按境界筛选" value={realmFilter} onChange={(e) => setRealmFilter(e.target.value)}>
          <option value="">所有境界</option>
          {REALMS.map(({ name }, i) => (
            <option key={i} value={i}>
              {name}
            </option>
          ))}
        </select>
        <select aria-label="按差事筛选" value={taskFilter} onChange={(e) => setTaskFilter(e.target.value)}>
          <option value="">所有差事</option>
          {Object.keys(TASKS).map((kind) => (
            <option key={kind}>{kind}</option>
          ))}
        </select>
        {view === 'dossier' && (
          <div className="row dossier-sort">
            <select aria-label="卷宗排序" value={sortKey} onChange={(e) => selectKey(e.target.value)}>
              {Object.entries(SORT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}排序
                </option>
              ))}
            </select>
            <button className="small" onClick={flipDirection} aria-label={`排序方向：${asc ? '升序' : '降序'}`}>
              {asc ? '升序' : '降序'}
            </button>
          </div>
        )}
        {members.length !== ds.length && <span className="dim meta">筛得 {members.length} 人</span>}
      </div>
      {view === 'ledger' && (
        <div className="row ledger-views" role="group" aria-label="账房视图">
          <button
            className={training ? 'small is-selected' : 'small'}
            aria-pressed={training}
            onClick={() => setTraining(true)}
          >
            培养数据
          </button>
          <button
            className={training ? 'small' : 'small is-selected'}
            aria-pressed={!training}
            onClick={() => setTraining(false)}
          >
            属性名册
          </button>
        </div>
      )}
      {!members.length ? (
        <p className="notice">{ds.length ? '当前筛选无匹配弟子。' : '门下暂无弟子。'}</p>
      ) : view === 'dossier' ? (
        <section className="dossier-grid" aria-label="弟子卷宗">
          {sorted.map((d) => (
            <DiscipleDossier key={d.id} d={d} alignment={playerAlign(g)} />
          ))}
        </section>
      ) : training ? (
        <TrainingPanel members={members} />
      ) : (
        <>
          <TableScroll label="弟子名册" card className="dossier">
            <table>
              <thead>
                <tr>
                  {header('name', '姓名')}
                  {header('rank', '身份')}
                  {header('age', '年龄')}
                  {header('realm', '境界/修为')}
                  {header('apt', '资质')}
                  {ATTR_KEYS.map((k) => header(k, ATTR_NAMES[k]))}
                  {header('power', '战力')}
                  {header('stamina', '体力')}
                  {header('injury', '伤势')}
                  {header('mood', '心情')}
                  {header('loyalty', '忠诚')}
                  <th>差事</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((d) => (
                  <tr key={d.id} className="click" onClick={() => openDisciple(d.id)}>
                    <td>
                      <button
                        className="quiet inline-action disciple-name"
                        onClick={(event) => {
                          event.stopPropagation();
                          openDisciple(d.id);
                        }}
                      >
                        {d.name}
                      </button>
                      <span className="faint"> {d.gender}</span>
                      {g.tournamentEntrants.includes(d.id) && (
                        <span className="gamboge" title="武林大会参赛">
                          {' '}
                          ⚑
                        </span>
                      )}
                    </td>
                    <td className={d.rank === '掌门' ? 'gamboge' : ''}>{d.rank}</td>
                    <td>{d.age}</td>
                    <td>
                      <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                        <Realm r={d.realm} />
                        <Bar
                          v={d.cultivation}
                          max={REALMS[d.realm].need ?? Infinity}
                          w={50}
                          color={
                            d.cultivation >= (REALMS[d.realm].need ?? Infinity) ? 'var(--cinnabar)' : 'var(--gamboge)'
                          }
                        />
                      </div>
                    </td>
                    <td>
                      <AptTag attrs={d.attrs} />
                    </td>
                    {ATTR_KEYS.map((k) => (
                      <td key={k} style={{ color: attrColor(d.attrs[k]) }}>
                        {d.attrs[k]}
                      </td>
                    ))}
                    <td>{powerScore(g, d)}</td>
                    <td style={{ color: goodColor(d.stamina) }}>{Math.round(d.stamina)}</td>
                    <td style={{ color: warnColor(d.injury) }}>{Math.round(d.injury)}</td>
                    <td style={{ color: goodColor(d.mood) }}>{Math.round(d.mood)}</td>
                    <td style={{ color: goodColor(d.loyalty) }}>{Math.round(d.loyalty)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <TaskCell d={d} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <p className="faint meta">
            点击行查看详情。属性颜色：灰&lt;40 白 蓝≥55 紫≥70 橙≥85。修为条变红表示已达瓶颈，伤势≤50 时每旬自动冲关。
          </p>
        </>
      )}
    </div>
  );
}

export function DiscipleDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { g, act, ask } = useGame();
  const [item, setItem] = useState('');
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [id]);
  const d = g.disciples.find((x) => x.id === id) ?? g.graveyard.find((x) => x.id === id);
  if (!d) return null;
  const cr = cultivateRate(g, d);
  const bt = breakthroughDetails(g, d);
  const usable = Object.entries(g.items).filter(([, n]) => n > 0);
  const dead = !d.alive;
  return (
    <aside className="drawer" aria-label={`${d.name}详情`}>
      <header className="drawer-profile">
        <Portrait disciple={d} size="drawer" alignment={playerAlign(g)} />
        <div className="drawer-profile-body">
          <button ref={closeButton} className="quiet" onClick={onClose}>
            关闭
          </button>
          <h2 className="title-slip">{d.name}</h2>
          <div className="dim">
            {d.gender} · {d.age} 岁 · 寿元 {d.lifespan}
          </div>
          <div className="row">
            <span className="gamboge">{d.rank}</span>
            <Realm r={d.realm} />
            <AptTag attrs={d.attrs} seal />
          </div>
          <TraitTags traits={d.traits} />
          {dead && <span className="cinnabar">已故/离派</span>}
        </div>
      </header>
      <AspirationRecord d={d} detailed />
      <div className="kv">
        <span>修为</span>
        <span>
          {Math.round(d.cultivation)} / {REALMS[d.realm].need ?? '—'}{' '}
          {d.bottleneck > 0 && <span className="cinnabar">（瓶颈 {d.bottleneck} 次）</span>}
        </span>
        <span>修炼速度</span>
        <Reckon summary={`修炼 ${cr.value}/旬`}>
          基础 {cr.parts.base} × 属性 {cr.parts.attr.toFixed(2)} × 性格 {cr.parts.trait.toFixed(2)} × 练武场{' '}
          {cr.parts.building.toFixed(2)} × 内功 {cr.parts.neigong.toFixed(2)} × 状态 {cr.parts.state.toFixed(2)}
        </Reckon>
        <span>冲关机会</span>
        {bt ? (
          <Reckon summary={`突破 ${percent(bt.value)}%`}>
            <div>
              基础 {percent(bt.parts.base)}%，悟性与心性 {signed(percent(bt.parts.attr))}%，内功{' '}
              {signed(percent(bt.parts.neigong))}%，练武场 {signed(percent(bt.parts.building))}%，性格{' '}
              {signed(percent(bt.parts.trait))}%，额外加成 {signed(percent(bt.parts.boost))}%，瓶颈{' '}
              {signed(percent(bt.parts.bottleneck))}%。
            </div>
            <div>
              概率限于 {percent(bt.limits.min)}%–{percent(bt.limits.max)}%。结算时修为达标且伤势不高于 50 才会冲关。
            </div>
          </Reckon>
        ) : (
          <span className="dim">境界已满</span>
        )}
        <span>气血 / 内力</span>
        <span>
          {maxHp(d)} / {Math.round(d.neili)}·{maxNeili(g, d)}
        </span>
        <span>战力</span>
        <span>
          {powerScore(g, d)}　战绩 {d.wins}胜{d.losses}负　名望 {d.fame}
        </span>
        <span>体力/伤势</span>
        <span>
          {Math.round(d.stamina)} / {Math.round(d.injury)}
        </span>
        <span>心情/忠诚</span>
        <span>
          {Math.round(d.mood)} / {Math.round(d.loyalty)}
        </span>
        <span>兵器</span>
        <span>{d.weapon ? ITEM_MAP[d.weapon].name : '无'}</span>
      </div>
      <h3>先天属性</h3>
      <div className="grid g2" style={{ gap: 4 }}>
        {ATTR_KEYS.map((k) => (
          <div key={k} className="row" style={{ flexWrap: 'nowrap' }}>
            <span className="dim" style={{ width: 32 }}>
              {ATTR_NAMES[k]}
            </span>
            <span style={{ width: 24, color: attrColor(d.attrs[k]) }}>{d.attrs[k]}</span>
            <Bar v={d.attrs[k]} color={attrColor(d.attrs[k])} w={120} />
          </div>
        ))}
      </div>
      <h3>武学</h3>
      <TableScroll label="已学武学">
        <table>
          <thead>
            <tr>
              <th>武学</th>
              <th>品阶</th>
              <th>层数</th>
              <th>进度</th>
              <th>研习/旬</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {d.skills.map((s) => {
              const def = skillDef(g, s.id);
              const study = s.level < def.maxLevel ? learnRateDetails(g, d, def) : null;
              return (
                <tr key={s.id}>
                  <td title={def.desc}>
                    {def.name}
                    {d.mainNeigong === s.id && <span className="gamboge"> (主修)</span>}
                  </td>
                  <td className="dim">
                    {GRADE_NAMES[def.grade]}·{def.type}
                  </td>
                  <td>
                    {s.level}/{def.maxLevel}
                  </td>
                  <td>
                    <Bar v={s.progress} w={60} />
                  </td>
                  <td>
                    {study ? (
                      <Reckon summary={`研习 ${study.value}/旬`}>
                        <div>
                          基础 {study.parts.base} × 悟性 {study.parts.attr.toFixed(2)} × 性格{' '}
                          {study.parts.trait.toFixed(2)} × 藏经阁 {study.parts.building.toFixed(2)} × 心情{' '}
                          {study.parts.mood.toFixed(2)} × 伤势 {study.parts.injury.toFixed(2)} ÷ 武学难度{' '}
                          {study.parts.difficulty} ÷ 层数系数 {study.parts.level.toFixed(2)}
                        </div>
                        <div>师徒或传功加成随研习差事另计。</div>
                      </Reckon>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {!dead && def.type === '内功' && s.level > 0 && d.mainNeigong !== s.id && (
                      <button
                        className="small"
                        onClick={() =>
                          act((g) => {
                            find(g, id).mainNeigong = s.id;
                            return `改修${def.name}`;
                          })
                        }
                      >
                        主修
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      {!dead && (
        <>
          <h3>操作</h3>
          <div className="row">
            差事：
            <TaskCell d={d} />
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            身份：
            {d.rank === '掌门' ? (
              '掌门'
            ) : (
              <select value={d.rank} onChange={(e) => act((g) => setRank(g, id, e.target.value as Rank))}>
                {(['长老', '亲传', '内门', '外门'] as Rank[]).map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            )}
            <span className="faint">（内门需三流、亲传需二流、长老需一流）</span>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <select value={item} onChange={(e) => setItem(e.target.value)}>
              <option value="">— 选择物品 —</option>
              {usable.map(([k, n]) => (
                <option key={k} value={k}>
                  {ITEM_MAP[k].name}×{n}（{ITEM_MAP[k].desc}）
                </option>
              ))}
            </select>
            <button disabled={!item} onClick={() => act((g) => applyItem(g, find(g, id), item))}>
              使用/装备
            </button>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <button
              disabled={g.retreat?.discipleId === id}
              title={g.retreat?.discipleId === id ? '闭关中的弟子不能报名' : undefined}
              onClick={() => act((g) => toggleEntrant(g, id))}
            >
              {g.tournamentEntrants.includes(id) ? '取消武林大会报名' : '报名武林大会'}
            </button>
            {d.rank !== '掌门' && (
              <button
                className="danger"
                onClick={() =>
                  ask({
                    label: '逐出师门',
                    text: `确定将${d.name}逐出师门？`,
                    danger: true,
                    run: () => {
                      act((g) => dismiss(g, id));
                      onClose();
                    },
                  })
                }
              >
                逐出师门
              </button>
            )}
          </div>
        </>
      )}
      <h3>关系</h3>
      <div className="grid">
        {!dead && d.rank !== '掌门' && (
          <label className="row">
            师父
            <select
              value={d.masterId ?? ''}
              onChange={(e) => act((g) => assignMaster(g, id, e.target.value || undefined))}
            >
              <option value="">无</option>
              {alive(g)
                .filter((m) => m.id !== d.id && (m.id === d.masterId || m.rank === '长老' || m.rank === '亲传'))
                .map((m) => {
                  const count = alive(g).filter((s) => s.masterId === m.id).length;
                  return (
                    <option key={m.id} value={m.id} disabled={count >= 3 && d.masterId !== m.id}>
                      {m.name} · {m.rank}（{count}/3）
                    </option>
                  );
                })}
            </select>
          </label>
        )}
        {g.relations
          .filter((r) => r.a === id || r.b === id)
          .map((r) => (
            <div className="dim" key={`${r.a}-${r.b}-${r.kind}`}>
              {displayedRelation(g, r, id)}
            </div>
          ))}
        {!g.relations.some((r) => r.a === id || r.b === id) && <span className="faint">暂无关系</span>}
      </div>
      <h3>列传</h3>
      {d.history.length > 0 ? (
        <ol className="disciple-biography" aria-label="弟子列传">
          {[...d.history].reverse().map((entry, i) => {
            const dated = /^(天元(?:元|\d+)年\S+旬) (.+)$/s.exec(entry);
            return (
              <li key={i}>
                {dated && <span className="meta dim">{dated[1]}</span>}
                <div className="narrative">{dated ? dated[2] : entry}</div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="dim">尚无列传记载。</p>
      )}
    </aside>
  );
}
