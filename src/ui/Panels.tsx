import { useState } from 'react';
import {
  BALANCE,
  ATTR_KEYS,
  ATTR_NAMES,
  BUILDINGS,
  BUILDING_IDS,
  MONTHS,
  XUN,
  REALMS,
  SECT_TITLES,
} from '../data/core';
import { buildingCost, buildingEffect, forecastUpgrade, maintenance } from '../engine/economy';
import { ITEMS, ITEM_MAP } from '../data/items';
import { GRADE_NAMES, GRADE_PRICE } from '../data/skills';
import { skillDef } from '../engine/skillCatalog';
import { TRAIT_MAP } from '../data/traits';
import { REGIONS } from '../data/world';
import { canLearn, turnLabel } from '../engine/disciple';
import {
  RES_PRICE,
  ally,
  buyGrain,
  buyItem,
  buySkill,
  chooseAlchemy,
  exchangeSkill,
  forgetSkill,
  gift,
  recruit,
  sellItem,
  sellRes,
  toggleEntrant,
  upgradeBuilding,
  visit,
} from '../engine/game';
import { chooseDecision, decisionActor, decisionBlock, decisionStep } from '../engine/decisions';
import { preside, startRetreat } from '../engine/leadership';
import { canDeclareWar, declareWar, demandManual } from '../engine/war';
import type { LogKind } from '../engine/types';
import {
  alive,
  auctionOpen,
  capacity,
  grainPrice,
  heroRanking,
  libraryCap,
  marketPrice,
  playerAlign,
  sectRanking,
  sectTitle,
} from '../engine/world';
import { Bar, Realm, TableScroll } from './common';
import { useGame } from './context';
import { attrColor } from './format';
import { Finance, UpgradeReserve } from './Finance';
import { CreationPanel } from './CreationPanel';

// ===== 总览 =====
export function Overview() {
  const { g, act } = useGame();
  const ds = alive(g);
  const t = sectTitle(g.fame);
  const alignment = playerAlign(g);
  const nextT = SECT_TITLES.find((x) => x.fame > g.fame);
  const toT = (BALANCE.tournamentTurn - (g.turn % 36) + 36) % 36;
  const imp = g.log
    .filter((l) => l.important)
    .slice(-14)
    .reverse();
  const tasks: Record<string, number> = {};
  for (const d of ds) {
    const k = d.expedition ? '历练中' : d.task.kind;
    tasks[k] = (tasks[k] ?? 0) + 1;
  }
  const sr = sectRanking(g);
  return (
    <div className="grid">
      <div className="row">
        <h2 className="title-slip">门派总览</h2>
        <span className="sp" />
        {g.retreat ? (
          <span className="gamboge">掌门闭关中，距出关 {g.retreat.until - g.turn} 旬</span>
        ) : (
          <>
            <button disabled={g.turn < g.leadershipReady} onClick={() => act(startRetreat)}>
              闭关六旬
            </button>
            <button disabled={g.turn < g.leadershipReady} onClick={() => act(preside)}>
              亲自坐镇
            </button>
            {g.turn < g.leadershipReady && (
              <span className="faint">再过 {g.leadershipReady - g.turn} 旬可亲理门务</span>
            )}
          </>
        )}
      </div>
      <div className="grid g4">
        <div className="card">
          <div className="dim">门派称号</div>
          <div className="metric-title gamboge">{t}</div>
          {nextT && (
            <>
              <Bar v={g.fame} max={nextT.fame} />
              <div className="faint">
                距「{nextT.name}」还需声望 {nextT.fame - g.fame}
              </div>
            </>
          )}
        </div>
        <div className="card">
          <div className="dim">实力排名</div>
          <div className="metric-title digits">
            第 {sr.findIndex((s) => s.player) + 1} / {sr.length}
          </div>
          <div className="faint">门派实力 = 前五高手战力之和</div>
        </div>
        <div className="card">
          <div className="dim">门风（正邪）</div>
          <div className={`metric-title ${alignment === '正' ? 'azurite' : alignment === '邪' ? 'cinnabar' : ''}`}>
            {alignment === '中' ? '中立' : alignment} {g.align}
          </div>
          <Bar v={g.align + 100} max={200} color={g.align >= 0 ? 'var(--azurite)' : 'var(--cinnabar)'} />
        </div>
        <div className="card">
          <div className="dim">武林大会</div>
          <div className="metric-title">{toT === 0 ? '本旬举行！' : `${toT} 旬后`}</div>
          <div className="faint">
            参赛：
            {g.tournamentEntrants
              .map((id) => ds.find((d) => d.id === id)?.name)
              .filter(Boolean)
              .join('、') || '未报名（在弟子详情中报名）'}
          </div>
        </div>
      </div>
      <Finance />
      <div className="grid overview-records">
        <div className="card">
          <h3>门派概况</h3>
          <div className="kv">
            <span>弟子</span>
            <span>
              {ds.length} / {capacity(g)}
            </span>
            <span>境界分布</span>
            <span>
              {REALMS.map((r, i) => ({ r, n: ds.filter((d) => d.realm === i).length }))
                .filter((x) => x.n)
                .map((x) => `${x.r.name}${x.n}`)
                .join(' ')}
            </span>
            <span>差事分布</span>
            <span>
              {Object.entries(tasks)
                .map(([k, n]) => `${k}${n}`)
                .join(' ')}
            </span>
            <span>秘籍</span>
            <span>
              {g.library.length} / {libraryCap(g)}
            </span>
            <span>累计</span>
            <span>
              招收{g.stats.recruited} 突破{g.stats.breakthroughs} 胜{g.stats.battlesWon}负{g.stats.battlesLost} 亡故
              {g.stats.deaths} 叛离{g.stats.deserted}
            </span>
          </div>
        </div>
        <div className="card">
          <h3>大事记</h3>
          {g.turn < 36 && (
            <p className="dim meta">
              每人每旬消耗 1 粮，体力过低会被迫休息。可用空格过一旬、数字 1–9 切页、Esc 关闭弟子抽屉。
            </p>
          )}
          <div className="log">
            {imp.map((l, i) => (
              <div key={i} className="e imp">
                <span className="t">{turnLabel(l.turn)}</span>
                {l.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ===== 招徒 =====
export function Recruit() {
  const { g, act } = useGame();
  return (
    <div>
      <h2 className="title-slip">山门 · 拜师者</h2>
      <p className="dim">
        每月初刷新。属性为掌门目测的大致范围（掌门悟性越高越准）。当前弟子 {alive(g).length}/{capacity(g)}。
      </p>
      <div className="card">
        <TableScroll label="山门来客">
          <table>
            <thead>
              <tr>
                <th>姓名</th>
                <th>年龄</th>
                {ATTR_KEYS.map((k) => (
                  <th key={k}>{ATTR_NAMES[k]}</th>
                ))}
                <th>性格</th>
                <th>根底</th>
                <th>安家银</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {g.candidates.map((c, i) => (
                <tr key={c.disciple.id}>
                  <td>
                    {c.disciple.name} <span className="faint">{c.disciple.gender}</span>
                  </td>
                  <td>{c.disciple.age}</td>
                  {ATTR_KEYS.map((k) => (
                    <td key={k} style={{ color: attrColor((c.view[k][0] + c.view[k][1]) / 2) }}>
                      {c.view[k][0]}–{c.view[k][1]}
                    </td>
                  ))}
                  <td>
                    {c.disciple.traits.map((t) => (
                      <span key={t} className="tag" title={TRAIT_MAP[t].desc}>
                        {t}
                      </span>
                    ))}
                  </td>
                  <td className="dim">{c.disciple.skills.map((s) => skillDef(g, s.id).name).join('、') || '—'}</td>
                  <td>{c.cost}</td>
                  <td>
                    <button onClick={() => act((g) => recruit(g, i))}>收为弟子</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        {!g.candidates.length && <p className="faint">本月已无人拜山。</p>}
      </div>
    </div>
  );
}

// ===== 藏经阁 =====
export function Library() {
  const { g, act, ask } = useGame();
  const ds = alive(g);
  const list = [...g.library].sort((a, b) => skillDef(g, b).grade - skillDef(g, a).grade);
  return (
    <div>
      <h2 className="title-slip">
        藏经阁（{g.library.length}/{libraryCap(g)}）
      </h2>
      <CreationPanel />
      <TableScroll label="藏经阁秘籍" card>
        <table>
          <thead>
            <tr>
              <th>秘籍</th>
              <th>品阶</th>
              <th>类型</th>
              <th>正邪</th>
              <th>威力</th>
              <th>难度</th>
              <th>层数</th>
              <th>属性</th>
              <th>要求</th>
              <th>已学/在学</th>
              <th>可学人数</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((id) => {
              const s = skillDef(g, id);
              const authored = g.authoredSkills[id];
              const learned = ds.filter((d) => d.skills.some((x) => x.id === id && x.level > 0));
              const learning = ds.filter((d) => d.task.kind === '研习' && d.task.skillId === id);
              const can = ds.filter((d) => !canLearn(d, s)).length;
              return (
                <tr key={id} title={s.desc}>
                  <td className="gamboge">
                    {s.name}
                    {authored && (
                      <span className="tag" title={`${authored.author}由《${authored.source}》推演`}>
                        自创 · {authored.style}
                      </span>
                    )}
                  </td>
                  <td>{GRADE_NAMES[s.grade]}</td>
                  <td>{s.type}</td>
                  <td className={s.align === '正' ? 'azurite' : s.align === '邪' ? 'cinnabar' : 'dim'}>{s.align}</td>
                  <td>{s.power}</td>
                  <td>{s.difficulty}</td>
                  <td>{s.maxLevel}</td>
                  <td className="dim">
                    {Object.entries(s.scale)
                      .map(([k, v]) => `${ATTR_NAMES[k as keyof typeof ATTR_NAMES]}×${v}`)
                      .join(' ')}
                  </td>
                  <td className="dim">
                    {s.req?.realm ? REALMS[s.req.realm].name : ''}
                    {Object.entries(s.req?.attrs ?? {})
                      .map(([k, v]) => ` ${ATTR_NAMES[k as keyof typeof ATTR_NAMES]}≥${v}`)
                      .join('')}
                    {s.grade > 2 ? ` ${s.grade >= 5 ? '长老' : s.grade === 4 ? '亲传' : '内门'}以上` : ''}
                  </td>
                  <td>
                    {learned.length} / {learning.length}
                  </td>
                  <td>{can}</td>
                  <td>
                    <button
                      className="small danger"
                      onClick={() =>
                        ask({
                          label: '转卖',
                          text: `转卖《${s.name}》？转卖后，弟子不能在藏经阁继续研习这门武学。`,
                          danger: true,
                          run: () => act((g) => forgetSkill(g, id)),
                        })
                      }
                    >
                      转卖
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p className="faint">
        研习进度/旬 = 10 × 悟性/50 × 性格 × (1+藏经阁×8%) × (1+传功) × 状态 ÷ 难度 ÷ (1+当前层数×15%)，满 100 进一层。
      </p>
    </div>
  );
}

// ===== 建筑 =====
export function Buildings() {
  const { g, act } = useGame();
  return (
    <div>
      <h2 className="title-slip">门派建筑</h2>
      <div className="row">
        {g.retreat ? (
          <span className="gamboge">掌门闭关中，距出关 {g.retreat.until - g.turn} 旬</span>
        ) : (
          <>
            <button disabled={g.turn < g.leadershipReady} onClick={() => act(startRetreat)}>
              闭关六旬
            </button>
            <button disabled={g.turn < g.leadershipReady} onClick={() => act(preside)}>
              亲自坐镇
            </button>
            {g.turn < g.leadershipReady && (
              <span className="faint">再过 {g.leadershipReady - g.turn} 旬可亲理门务</span>
            )}
          </>
        )}
      </div>
      <div className="grid g4">
        {BUILDING_IDS.map((id) => {
          const lv = g.buildings[id];
          const c = buildingCost(id, lv);
          const b = BUILDINGS[id];
          const upgrade = lv < BALANCE.maxBuildingLevel ? forecastUpgrade(g, id) : null;
          return (
            <div className="card" key={id}>
              <div className="row">
                <h3 className="card-title">{id}</h3>
                <span className="sp" />
                <span className="meta digits">
                  {lv}/{BALANCE.maxBuildingLevel}级
                </span>
              </div>
              <p className="dim meta">{b.desc}</p>
              <div>当前：{buildingEffect(id, lv)}</div>
              {id === '丹房' && lv > 0 && (
                <label className="row">
                  炼丹配方{' '}
                  <select
                    value={g.alchemyRecipe ?? ''}
                    onChange={(e) => act((g) => chooseAlchemy(g, e.target.value || undefined))}
                  >
                    <option value="">自动配方</option>
                    {ITEMS.filter((it) => it.craft?.herbs && it.grade <= lv).map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name}（药材 {it.craft?.herbs}）
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {upgrade ? (
                <>
                  <div className="faint">下一级：{buildingEffect(id, lv + 1)}</div>
                  <UpgradeReserve {...upgrade} />
                  <div className="row" style={{ marginTop: 6 }}>
                    <span className="dim">
                      银{c.silver}
                      {c.iron ? ` 铁${c.iron}` : ''}
                    </span>
                    <span className="sp" />
                    <button
                      className={upgrade.monthsLeft < 2 || upgrade.payrollShortfall > 0 ? 'warning' : undefined}
                      disabled={g.res.silver < c.silver || g.res.iron < c.iron}
                      onClick={() => act((g) => upgradeBuilding(g, id))}
                    >
                      {lv ? '升级' : '建造'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="gamboge">已满级</div>
              )}
            </div>
          );
        })}
      </div>
      <p className="faint">每月建筑维护费：{maintenance(g.buildings)} 两（∑ 等级^1.6 × 5）</p>
    </div>
  );
}

// ===== 仓库与坊市 =====
export function Storage() {
  const { g, act } = useGame();
  const inv = Object.entries(g.items).filter(([, n]) => n > 0);
  return (
    <div className="grid g2">
      <div>
        <h2 className="title-slip">仓库</h2>
        <div className="card">
          <TableScroll label="仓库物品">
            <table>
              <thead>
                <tr>
                  <th>物品</th>
                  <th>类别</th>
                  <th>效果</th>
                  <th>数量</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {inv.map(([k, n]) => (
                  <tr key={k}>
                    <td>{ITEM_MAP[k].name}</td>
                    <td className="dim">{ITEM_MAP[k].kind}</td>
                    <td className="dim">{ITEM_MAP[k].desc}</td>
                    <td>{n}</td>
                    <td>
                      <button className="small" onClick={() => act((g) => sellItem(g, k))}>
                        卖({Math.round(ITEM_MAP[k].price / 2)})
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          {!inv.length && <p className="faint">空空如也。</p>}
          <p className="faint">在弟子详情中服用丹药、装备兵器。丹房/铁匠铺每月末自动生产。</p>
        </div>
        <h3>出售物资</h3>
        <div className="card row">
          {(Object.keys(RES_PRICE) as (keyof typeof RES_PRICE)[]).map((k) => (
            <span key={k} className="row">
              {{ herbs: '药材', iron: '精铁', grain: '粮食' }[k]}（{RES_PRICE[k]}两）
              <button className="small" onClick={() => act((g) => sellRes(g, k, 10))}>
                卖10
              </button>
              <button className="small" onClick={() => act((g) => sellRes(g, k, 100))}>
                卖100
              </button>
            </span>
          ))}
        </div>
      </div>
      <div>
        <h2 className="title-slip">坊市</h2>
        {g.buildings['坊市'] <= 0 ? (
          <div className="card faint">尚未建造坊市。</div>
        ) : (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>秘籍</h3>
            <TableScroll label="坊市秘籍">
              <table>
                <tbody>
                  {g.market.skills.map((id) => {
                    const s = skillDef(g, id);
                    return (
                      <tr key={id} title={s.desc}>
                        <td className="gamboge">{s.name}</td>
                        <td className="dim">
                          {GRADE_NAMES[s.grade]}·{s.type}
                        </td>
                        <td>{marketPrice(g, GRADE_PRICE[s.grade])}两</td>
                        <td>
                          <button className="small" onClick={() => act((g) => buySkill(g, id))}>
                            购买
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroll>
            {!g.market.skills.length && <p className="faint">本月无秘籍出售。</p>}
            <h3>货品</h3>
            <TableScroll label="坊市货品">
              <table>
                <tbody>
                  {g.market.items.map((id, i) => (
                    <tr key={i}>
                      <td>{ITEM_MAP[id].name}</td>
                      <td className="dim">{ITEM_MAP[id].desc}</td>
                      <td>{marketPrice(g, ITEM_MAP[id].price)}两</td>
                      <td>
                        <button className="small" onClick={() => act((g) => buyItem(g, i))}>
                          购买
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <div className="row">
              <span>购粮 {grainPrice(g)} 两/单位</span>
              {g.turn < g.grainScarcityUntil && <span className="cinnabar">灾荒涨价</span>}
              <button className="small" onClick={() => act((g) => buyGrain(g, 50))}>
                买 50 粮
              </button>
            </div>
            <h3>{MONTHS[BALANCE.auctionMonth]}拍卖会</h3>
            {auctionOpen(g) ? (
              <TableScroll label="拍卖物品">
                <table>
                  <tbody>
                    {g.auction.items.map((id, index) => (
                      <tr key={id}>
                        <td className="gamboge">{ITEM_MAP[id].name}</td>
                        <td>{ITEM_MAP[id].desc}</td>
                        <td>{marketPrice(g, ITEM_MAP[id].price)}两</td>
                        <td>
                          <button className="small" onClick={() => act((g) => buyItem(g, index, true))}>
                            竞买
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            ) : (
              <p className="faint">每年{MONTHS[BALANCE.auctionMonth]}开场，声望越高折扣越大。</p>
            )}
            {auctionOpen(g) && !g.auction.items.length && <p className="faint">本次拍卖已售罄。</p>}
            <p className="faint">每月初刷新，坊市等级越高货品越多越好。</p>
          </div>
        )}
        <h3>江湖地区</h3>
        <TableScroll label="江湖地区" card>
          <table>
            <thead>
              <tr>
                <th>地区</th>
                <th>危险</th>
                <th>特产</th>
                <th>概况</th>
              </tr>
            </thead>
            <tbody>
              {REGIONS.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td className="cinnabar">{'★'.repeat(r.danger)}</td>
                  <td className="dim">
                    {{ silver: '银两', herbs: '药材', iron: '精铁', fame: '声望', skill: '武学' }[r.specialty]}
                  </td>
                  <td className="dim" style={{ whiteSpace: 'normal' }}>
                    {r.desc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </div>
    </div>
  );
}

// ===== 江湖 =====
export function Jianghu() {
  const { g, act, ask } = useGame();
  const [sel, setSel] = useState<Record<string, string>>({});
  const ds = alive(g).filter((d) => !d.expedition);
  const hr = heroRanking(g, 30);
  const sr = sectRanking(g);
  return (
    <div className="grid" style={{ gap: 14 }}>
      <div>
        <h2 className="title-slip">江湖门派</h2>
        <TableScroll label="江湖门派" card>
          <table>
            <thead>
              <tr>
                <th>门派</th>
                <th>正邪</th>
                <th>所在</th>
                <th>实力</th>
                <th>声望</th>
                <th>人数</th>
                <th>最高境界</th>
                <th>关系</th>
                <th>招牌武学</th>
                <th>外交</th>
              </tr>
            </thead>
            <tbody>
              {g.rivals.map((r) => {
                const top = Math.max(...r.members.map((m) => m.realm));
                const sp = sr.find((x) => x.name === r.name)!;
                return (
                  <tr key={r.id} title={r.desc}>
                    <td className="gamboge">
                      {r.name}
                      {r.allied && <span className="malachite"> [盟]</span>}
                    </td>
                    <td className={r.align === '正' ? 'azurite' : r.align === '邪' ? 'cinnabar' : 'dim'}>{r.align}</td>
                    <td className="dim">{REGIONS.find((x) => x.id === r.region)?.name}</td>
                    <td>{sp.power}</td>
                    <td>{r.fame}</td>
                    <td>{r.members.length}</td>
                    <td>
                      <Realm r={top} />
                    </td>
                    <td
                      style={{
                        color:
                          r.relation >= 30 ? 'var(--malachite)' : r.relation <= -30 ? 'var(--cinnabar)' : undefined,
                      }}
                    >
                      {Math.round(r.relation)}
                    </td>
                    <td className="dim">{r.skills.map((s) => skillDef(g, s).name).join('、')}</td>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                        <button className="small" onClick={() => act((g) => gift(g, r.id))}>
                          赠礼({200 + Math.round(r.power * 3)})
                        </button>
                        <button className="small" onClick={() => act((g) => ally(g, r.id))}>
                          {r.allied ? '解盟' : '结盟'}
                        </button>
                        <select value={sel[r.id] ?? ''} onChange={(e) => setSel({ ...sel, [r.id]: e.target.value })}>
                          <option value="">派谁拜山…</option>
                          {ds.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}·{REALMS[d.realm].name}
                            </option>
                          ))}
                        </select>
                        <button
                          className="small"
                          disabled={!sel[r.id] || g.turn < r.cooldown}
                          onClick={() => act((g) => visit(g, r.id, sel[r.id]))}
                        >
                          切磋
                        </button>
                        <button
                          className="small danger"
                          disabled={!!canDeclareWar(g, r)}
                          title={canDeclareWar(g, r)}
                          onClick={() =>
                            ask({
                              label: '宣战',
                              text: `向${r.name}宣战？双方各遣五人进行生死战。`,
                              danger: true,
                              run: () => act((g) => declareWar(g, r.id)),
                            })
                          }
                        >
                          宣战
                        </button>
                        {r.allied && (
                          <select
                            value=""
                            onChange={(e) => e.target.value && act((g) => exchangeSkill(g, r.id, e.target.value))}
                          >
                            <option value="">求取武学…</option>
                            {r.skills
                              .filter((s) => !g.library.includes(s))
                              .map((s) => (
                                <option key={s} value={s}>
                                  {skillDef(g, s).name}（{Math.round(GRADE_PRICE[skillDef(g, s).grade] * 0.6)}两）
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
        <p className="faint">
          关系 ≥60 可结盟，对方也可能来书邀请。盟友可求取武学抄本。拜山切磋每派间隔 6 旬。宣战须关系 ≤ -60
          且两边各有五人可出战。正邪对立的门派关系会逐月恶化。
        </p>
      </div>
      <div className="grid g2">
        <div>
          <h3>门派排行</h3>
          <TableScroll label="门派排行" card>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>门派</th>
                  <th>正邪</th>
                  <th>实力</th>
                  <th>声望</th>
                  <th>人数</th>
                </tr>
              </thead>
              <tbody>
                {sr.map((s, i) => (
                  <tr key={s.name} className={s.player ? 'me' : ''}>
                    <td>{i + 1}</td>
                    <td>{s.name}</td>
                    <td>{s.align}</td>
                    <td>{s.power}</td>
                    <td>{s.fame}</td>
                    <td>{s.members}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </div>
        <div>
          <h3>高手榜</h3>
          <TableScroll label="高手榜" card>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>姓名</th>
                  <th>门派</th>
                  <th>境界</th>
                  <th>战力</th>
                  <th>名望</th>
                  <th>战绩</th>
                  <th>年龄</th>
                </tr>
              </thead>
              <tbody>
                {hr.map((h, i) => (
                  <tr key={h.d.id} className={h.player ? 'me' : ''}>
                    <td>{i + 1}</td>
                    <td>{h.d.name}</td>
                    <td>{h.sect}</td>
                    <td>
                      <Realm r={h.d.realm} />
                    </td>
                    <td>{h.power}</td>
                    <td>{h.d.fame}</td>
                    <td>
                      {h.d.wins} 胜 {h.d.losses} 负
                    </td>
                    <td>{h.d.age}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </div>
      </div>
    </div>
  );
}

// ===== 武林大会 =====
export function Tournament() {
  const { g, act } = useGame();
  const [selectedYear, setSelectedYear] = useState<number>();
  const [m, setM] = useState<string[] | null>(null);
  const t = g.tournaments.find((x) => x.year === selectedYear) ?? g.tournaments.at(-1);
  const ds = alive(g);
  return (
    <div>
      <h2 className="title-slip">武林大会</h2>
      <p className="dim">
        每年{MONTHS[Math.floor(BALANCE.tournamentTurn / 3)]}
        {XUN[BALANCE.tournamentTurn % 3]}于洛阳举行，十六人单败淘汰。本派最多派 2 人（须在山、未闭关、伤势 &lt;
        80）。有合格代表的门派优先各得一席，余位由大派第二名和江湖散人补足。冠军获 800 声望、1200 两和精妙秘籍。
      </p>
      <div className="card row">
        <span>报名：</span>
        {ds.map((d) => (
          <label key={d.id} className="row" style={{ gap: 2 }}>
            <input
              type="checkbox"
              checked={g.tournamentEntrants.includes(d.id)}
              disabled={g.retreat?.discipleId === d.id}
              onChange={() => act((g) => toggleEntrant(g, d.id))}
            />
            {d.name}
            <span className="faint">·{REALMS[d.realm].name}</span>
            {g.retreat?.discipleId === d.id && <span className="faint">·闭关中</span>}
          </label>
        ))}
      </div>
      {t && (
        <>
          <div className="row" style={{ marginTop: 12 }}>
            <h3 style={{ margin: 0 }}>
              天元{t.year}年 · 冠军 <span className="gamboge">{t.champion}</span>（{t.championSect}）· 本派最佳：
              {t.playerBest}
            </h3>
            <span className="sp" />
            <select
              value={t.year}
              onChange={(e) => {
                setSelectedYear(+e.target.value);
                setM(null);
              }}
            >
              {g.tournaments.map((x) => (
                <option key={x.year} value={x.year}>
                  天元{x.year}年
                </option>
              ))}
            </select>
          </div>
          <div className="bracket card" style={{ marginTop: 8 }}>
            {t.rounds.map((r, ri) => (
              <div className="col" key={ri}>
                <div className="dim">{['十六强', '八强', '半决赛', '决赛'][ri]}</div>
                {r.map((x, i) => (
                  <button
                    key={i}
                    className={`m ${x.aSect === g.sectName || x.bSect === g.sectName ? 'mine' : ''}`}
                    disabled={!x.log.length}
                    onClick={() => setM(x.log)}
                    title={x.log.length ? '点击查看战报' : ''}
                  >
                    <span className={x.winnerId === x.aId ? 'w' : 'faint'}>
                      {x.a} <span className="faint">{x.aSect}</span>
                    </span>
                    <span className={x.winnerId === x.bId ? 'w' : 'faint'}>
                      {x.b} <span className="faint">{x.bSect}</span>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          {m && (
            <div className="card log" style={{ marginTop: 10 }}>
              <pre style={{ margin: 0 }}>{m.join('\n')}</pre>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ===== 日志 =====
const KINDS: LogKind[] = [
  '系统',
  '修炼',
  '研习',
  '劳作',
  '历练',
  '战斗',
  '突破',
  '招徒',
  '江湖',
  '大会',
  '经营',
  '人事',
  '战事',
  '奇遇',
  '旬报',
];
export function Log() {
  const { g } = useGame();
  const [kinds, setKinds] = useState<Set<LogKind>>(new Set(KINDS));
  const [onlyImp, setOnlyImp] = useState(false);
  const [n, setN] = useState(200);
  const list = g.log
    .filter((l) => kinds.has(l.kind) && (!onlyImp || l.important))
    .slice(-n)
    .reverse();
  return (
    <div>
      <div className="row">
        <h2 className="title-slip">江湖纪事</h2>
        <span className="sp" />
        {KINDS.map((k) => (
          <label key={k} className="row" style={{ gap: 2 }}>
            <input
              type="checkbox"
              checked={kinds.has(k)}
              onChange={() => {
                const s = new Set(kinds);
                if (s.has(k)) s.delete(k);
                else s.add(k);
                setKinds(s);
              }}
            />
            {k}
          </label>
        ))}
        <label className="row" style={{ gap: 2 }}>
          <input type="checkbox" checked={onlyImp} onChange={() => setOnlyImp(!onlyImp)} />
          仅大事
        </label>
      </div>
      <div className="card log">
        {list.map((l, i) => (
          <LogLine key={g.log.length - i} l={l} />
        ))}
        {list.length >= n && <button onClick={() => setN(n + 300)}>更多…</button>}
      </div>
    </div>
  );
}
function LogLine({ l }: { l: import('../engine/types').LogEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`e ${l.important ? 'imp' : ''}`}>
      <span className="t">{turnLabel(l.turn)}</span>
      <span className="k">{l.kind}</span>
      {l.text}
      {l.detail && (
        <button className="quiet inline-action meta" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? '收起' : '详情'}
        </button>
      )}
      {open && l.detail && <pre>{l.detail.join('\n')}</pre>}
    </div>
  );
}

// ===== 名册（已故） =====
export function Graveyard() {
  const { g, openDisciple } = useGame();
  return (
    <div>
      <h2 className="title-slip">英灵殿</h2>
      <div className="card">
        <TableScroll label="英灵殿名册">
          <table>
            <thead>
              <tr>
                <th>姓名</th>
                <th>身份</th>
                <th>境界</th>
                <th>享年</th>
                <th>战绩</th>
                <th>名望</th>
                <th>结局</th>
              </tr>
            </thead>
            <tbody>
              {[...g.graveyard].reverse().map((d) => (
                <tr key={d.id} className="click" onClick={() => openDisciple(d.id)}>
                  <td>{d.name}</td>
                  <td>{d.rank}</td>
                  <td>
                    <Realm r={d.realm} />
                  </td>
                  <td>{d.age}</td>
                  <td>
                    {d.wins}胜{d.losses}负
                  </td>
                  <td>{d.fame}</td>
                  <td className="dim">{d.history[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        {!g.graveyard.length && <p className="faint">尚无。</p>}
      </div>
    </div>
  );
}

export function Wars() {
  const { g, act } = useGame();
  return (
    <div className="grid">
      <h2 className="title-slip">战事</h2>
      {g.wars.length === 0 && <p className="faint">尚无战事。可在江湖页向敌对门派宣战。</p>}
      {[...g.wars].reverse().map((w) => (
        <div key={w.id} className="card">
          <div className="row">
            <strong>
              {turnLabel(w.turn)} · {w.defending ? '守山' : '出战'} · {w.rivalName}
            </strong>
            <span className={w.won ? 'gamboge' : 'cinnabar'}>{w.won ? '胜' : '负'}</span>
          </div>
          {w.claimedSkill ? (
            <p>已割得《{skillDef(g, w.claimedSkill).name}》</p>
          ) : (
            w.concessions.some((id) => !g.library.includes(id)) && (
              <p>
                <label className="row">
                  割让一册秘籍
                  <select
                    value=""
                    onChange={(e) => e.target.value && act((g) => demandManual(g, w.id, e.target.value))}
                  >
                    <option value="">选择秘籍</option>
                    {w.concessions
                      .filter((id) => !g.library.includes(id))
                      .map((id) => (
                        <option key={id} value={id}>
                          {skillDef(g, id).name}
                        </option>
                      ))}
                  </select>
                </label>
              </p>
            )
          )}
          <details className="log">
            <summary>查看完整战报</summary>
            <pre>{w.detail.join('\n')}</pre>
          </details>
        </div>
      ))}
    </div>
  );
}

export function Decisions() {
  const { g, act } = useGame();
  return (
    <div className="grid">
      <h2 className="title-slip">奇遇与门务</h2>
      {g.decisions.length === 0 && <p className="faint">暂无待决之事。</p>}
      {g.retreat && g.decisions.length > 0 && <p className="dim">掌门闭关中，可过旬或过月等待出关。</p>}
      {g.decisions.map((p) => {
        const step = decisionStep(p);
        const actor = decisionActor(g, p);
        const rival = p.kind === '外交' ? g.rivals.find((r) => r.id === p.rivalId) : undefined;
        const why = decisionBlock(g, p);
        if (!step) return null;
        return (
          <div key={p.id} className="card letter">
            <div className="row">
              <strong className="gamboge">{step.title}</strong>
              <span>
                {p.kind} · {rival?.name ?? actor?.name}
              </span>
              <span className="sp" />
              <span className="dim">余 {Math.max(0, p.expires - g.turn)} 旬</span>
            </div>
            <p className="narrative">{step.text}</p>
            {why && <p className="cinnabar">{why}</p>}
            <div className="row">
              {step.options.map((o, i) => (
                <button
                  key={o.label}
                  disabled={!!why || !!g.retreat}
                  onClick={() => act((g) => chooseDecision(g, p.id, i))}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
