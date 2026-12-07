import { useCallback, useEffect, useRef, useState } from 'react';
import { turnLabel, yearLabel } from './engine/disciple';
import { forecastMonth } from './engine/economy';
import { ORIGINS, clearAutoSave, listSaves, loadGame, migrateSave, newGame, saveGame } from './engine/game';
import { activateGameData, validateMod, type GameMod } from './engine/gameData';
import { advanceSeason, advanceTurn } from './engine/turn';
import type { Alignment, GameState } from './engine/types';
import { refreshAuction, sectTitle } from './engine/world';
import { ConfirmDialog } from './ui/common';
import { GameCtx, useGame, type Confirmation } from './ui/context';
import { DiscipleDrawer, Disciples } from './ui/Disciples';
import {
  Buildings,
  Decisions,
  Graveyard,
  Jianghu,
  Library,
  Log,
  Overview,
  Recruit,
  Storage,
  Tournament,
  Wars,
} from './ui/Panels';
import { MonthlyChange } from './ui/Finance';
import { ThemeSetting } from './ui/ThemeSetting';
import { Ledger } from './ui/Ledger';
import { Yearbook } from './ui/Yearbook';

const TABS = [
  {
    group: '门内',
    pages: [
      ['总览', Overview],
      ['弟子', Disciples],
      ['招徒', Recruit],
      ['藏经阁', Library],
      ['建筑', Buildings],
      ['仓库坊市', Storage],
    ],
  },
  {
    group: '江湖',
    pages: [
      ['江湖', Jianghu],
      ['武林大会', Tournament],
      ['战事', Wars],
      ['奇遇', Decisions],
    ],
  },
  {
    group: '典籍',
    pages: [
      ['纪事', Log],
      ['年鉴', Yearbook],
      ['经营账本', Ledger],
      ['英灵殿', Graveyard],
    ],
  },
] as const;
type TabEntry = (typeof TABS)[number]['pages'][number];
type Tab = TabEntry[0];
const TAB_PAGES = TABS.flatMap<TabEntry>(({ pages }) => pages);
const PANELS = Object.fromEntries(TAB_PAGES);
const TAB_ORDER = TAB_PAGES.map(([name]) => name);
const TUTORIAL = [
  '先到「招徒」看山门来客。在「弟子」为门下分派修炼、经营或农耕，然后推进一旬。',
  '每月末要发月钱、付建筑维护费。粮仓或银库见底前，安排弟子劳作，或到坊市补粮。',
  '派弟子到低危险地区历练，伤重时让其休养。九月下旬武林大会开场，提前报名。',
];

function prepareSave(g: GameState) {
  activateGameData(g.mod);
  refreshAuction(g);
  return g;
}

function initialSave() {
  const save = loadGame('auto');
  try {
    return { game: save && prepareSave(save), error: '' };
  } catch (error) {
    return { game: null, error: `自动存档的数据无法载入：${(error as Error).message}` };
  }
}

export default function App() {
  const [initial] = useState(initialSave);
  const [g, setG] = useState<GameState | null>(initial.game);
  const [tab, setTab] = useState<Tab>('总览');
  const [drawer, setDrawer] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmation, ask] = useState<Confirmation | null>(null);
  const timer = useRef<number>(0);
  const main = useRef<HTMLElement>(null);
  const activeTab = useRef<HTMLButtonElement>(null);
  const saveTrigger = useRef<HTMLButtonElement>(null);

  const closeSave = () => {
    setSaveOpen(false);
    saveTrigger.current?.focus();
  };

  useEffect(() => {
    main.current?.scrollTo(0, 0);
    activeTab.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  const say = (s: string) => {
    setToast(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const act = useCallback((fn: (g: GameState) => string | void, timeAdvance = false) => {
    setG((prev) => {
      if (!prev) return prev;
      if (prev.retreat && !timeAdvance) {
        setTimeout(() => say('✗ 掌门正在闭关，请先推进时日。'));
        return prev;
      }
      const next = structuredClone(prev);
      const r = fn(next);
      if (r) setTimeout(() => say(r.startsWith('×') ? '✗ ' + r.slice(1) : r));
      return next;
    });
  }, []);

  const advance = (span: 1 | 3 | 'season') =>
    act((g) => {
      const last = g.log.at(-1);
      let paused = false;
      if (span === 'season') paused = advanceSeason(g);
      else for (let i = 0; i < span && !g.gameOver; i++) advanceTurn(g);
      saveGame(g);
      if (paused) {
        setTimeout(() => {
          setTab('奇遇');
          setDrawer(null);
        });
        return `已至${turnLabel(g.turn)}，有待决事项，过季暂停。`;
      }
      const news = g.log.slice(last ? g.log.indexOf(last) + 1 : 0);
      const imp = news.filter((l) => l.important).length;
      return `已至${turnLabel(g.turn)}，新纪事 ${news.length} 条${imp ? `（大事 ${imp}）` : ''}`;
    }, true);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (confirmation || e.defaultPrevented) return;
      if (e.key === 'Escape') {
        if (CSS.supports('selector(select:open)') && document.querySelector('select:open')) return;
        if (saveOpen) {
          e.preventDefault();
          closeSave();
        } else {
          setDrawer(null);
        }
        return;
      }
      if (saveOpen) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const target = e.target;
      if (target instanceof Element && target.closest('input, select, textarea, [contenteditable="true"]')) return;
      if (/^[1-9]$/.test(e.key)) setTab(TAB_ORDER[Number(e.key) - 1]);
      if (e.key === ' ' && g && !(target instanceof Element && target.closest('button, summary'))) {
        e.preventDefault();
        advance(1);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const openSave = (save: GameState, persist = false) => {
    const prepared = prepareSave(save);
    if (persist) saveGame(prepared);
    setG(prepared);
    setDrawer(null);
    setTab('总览');
  };

  if (!g)
    return (
      <Start
        initialError={initial.error}
        onLoad={openSave}
        onImport={(save) => openSave(save, true)}
        onStart={(name, leader, origin, seed, mod) => {
          activateGameData(mod);
          const save = newGame(name, leader, origin, seed);
          if (mod) save.mod = mod;
          saveGame(save);
          setG(save);
        }}
      />
    );
  const month = Math.floor(g.turn / 3);
  const tip = month < TUTORIAL.length && g.tutorialDismissed <= month && TUTORIAL[month];
  const Panel = PANELS[tab];
  const year = yearLabel(g.turn);
  const forecast = forecastMonth(g);
  return (
    <GameCtx.Provider value={{ g, act, openDisciple: setDrawer, ask, openManagement: setTab }}>
      <div className="app">
        <header className="top">
          <div className="sect-heading">
            <div className="sect-name">
              <h1 className="title" title={g.sectName}>
                {g.sectName}
              </h1>
              <span className="seal sect-seal">{sectTitle(g.fame)}</span>
            </div>
            <SaveMenu
              g={g}
              onLoad={openSave}
              open={saveOpen}
              trigger={saveTrigger}
              onToggle={() => (saveOpen ? closeSave() : setSaveOpen(true))}
              onClose={closeSave}
            />
          </div>
          <div className="time-slip">
            {year} · {turnLabel(g.turn).slice(year.length)}
          </div>
          <div className="top-resources" role="group" aria-label="门派资源">
            <span className="stat">
              银两
              <b className="digits">
                {g.res.silver} <MonthlyChange net={forecast.net} />
              </b>
              {forecast.nextPayroll.shortfall > 0 && (
                <small className="cinnabar" title="下次发薪与维护预计缺口">
                  发薪差 {forecast.nextPayroll.shortfall} 两
                </small>
              )}
            </span>
            <span className="stat">
              粮食
              <b className="digits">
                {g.res.grain} <MonthlyChange net={forecast.grain.net} />
              </b>
            </span>
            <span className="stat">
              药材<b className="digits">{g.res.herbs}</b>
            </span>
            <span className="stat">
              精铁<b className="digits">{g.res.iron}</b>
            </span>
            <span className="stat">
              声望<b className="digits">{g.fame}</b>
            </span>
          </div>
          <div className="turn-controls">
            <button
              className="primary seal advance-seal"
              aria-keyshortcuts="Space"
              title="快捷键 空格"
              onClick={() => advance(1)}
              disabled={!!g.gameOver}
            >
              过一旬
            </button>
            <button onClick={() => advance(3)} disabled={!!g.gameOver}>
              过一月
            </button>
            <button onClick={() => advance('season')} disabled={!!g.gameOver}>
              过一季
            </button>
            <label className="row season-setting">
              <input
                type="checkbox"
                checked={g.pauseOnSeasonDecision}
                onChange={(e) => {
                  const enabled = e.currentTarget.checked;
                  act((next) => {
                    next.pauseOnSeasonDecision = enabled;
                    saveGame(next);
                    return enabled ? '过季时遇事将暂停。' : '过季时将连续推进。';
                  }, true);
                }}
              />
              过季时遇事暂停
            </label>
          </div>
        </header>
        <div className="body">
          <nav className="nav" aria-label="门派事务">
            {TABS.map(({ group, pages }) => (
              <div className="nav-group" role="group" aria-label={group} key={group}>
                <span className="nav-caption" aria-hidden="true">
                  {group}
                </span>
                {pages.map(([t]) => {
                  const key = TAB_ORDER.indexOf(t) + 1;
                  return (
                    <button
                      key={t}
                      ref={t === tab ? activeTab : undefined}
                      title={key <= 9 ? `快捷键 ${key}` : undefined}
                      aria-keyshortcuts={key <= 9 ? String(key) : undefined}
                      className="quiet"
                      aria-current={t === tab ? 'page' : undefined}
                      onClick={() => setTab(t)}
                    >
                      {t}
                      {t === '奇遇' && g.decisions.length > 0 ? ` (${g.decisions.length})` : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
          <main className="main" ref={main}>
            {g.gameOver && <div className="notice warning game-over">{g.gameOver}</div>}
            {tip && (
              <aside className="card tutorial" aria-label="开派指引">
                <p>{tip}</p>
                <button
                  className="small quiet"
                  onClick={() =>
                    act((next) => {
                      next.tutorialDismissed = month + 1;
                      saveGame(next);
                    }, true)
                  }
                >
                  关闭提示
                </button>
              </aside>
            )}
            <Panel />
          </main>
        </div>
        {drawer && <DiscipleDrawer id={drawer} onClose={() => setDrawer(null)} />}
        {toast && (
          <div className={toast.startsWith('✗') ? 'toast error' : 'toast'} role="status">
            {toast}
          </div>
        )}
        {confirmation && <ConfirmDialog confirmation={confirmation} onClose={() => ask(null)} />}
      </div>
    </GameCtx.Provider>
  );
}

function SaveImport({
  label,
  onLoad,
  onError,
}: {
  label: string;
  onLoad: (save: GameState) => void;
  onError: (error: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="small quiet" onClick={() => input.current?.click()}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="游戏存档文件"
        hidden
        onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          try {
            const save = migrateSave(JSON.parse(await file.text()));
            if (!save) throw new Error('存档版本或格式不受支持');
            onLoad(save);
          } catch (error) {
            onError(`无法导入存档：${(error as Error).message}`);
          }
        }}
      />
    </>
  );
}

function SaveMenu({
  g,
  onLoad,
  open,
  trigger,
  onToggle,
  onClose,
}: {
  g: GameState;
  onLoad: (g: GameState) => void;
  open: boolean;
  trigger: React.RefObject<HTMLButtonElement | null>;
  onToggle: () => void;
  onClose: () => void;
}) {
  const { ask } = useGame();
  const [error, setError] = useState('');
  const saves = listSaves();
  return (
    <div className="save-menu">
      <button
        ref={trigger}
        className="small"
        aria-expanded={open}
        aria-controls={open ? 'save-panel' : undefined}
        onClick={() => {
          setError('');
          onToggle();
        }}
      >
        存档
      </button>
      {open && (
        <section id="save-panel" className="card save-panel" aria-label="存档">
          <div className="row">
            <h3>存档</h3>
            <span className="sp" />
            <button className="small quiet" onClick={onClose}>
              关闭
            </button>
          </div>
          <ThemeSetting />
          {['1', '2', '3'].map((s) => (
            <div key={s} className="row save-slot">
              <span>档{s}</span>
              <span className="dim sp">{saves[s] ? `${saves[s].name} ${turnLabel(saves[s].turn)}` : '空'}</span>
              <button
                className="small"
                aria-label={`存入档 ${s}`}
                onClick={() => {
                  saveGame(g, s);
                  onClose();
                }}
              >
                存
              </button>
              <button
                className="small"
                aria-label={`读取档 ${s}`}
                disabled={!saves[s]}
                onClick={() => {
                  try {
                    const x = loadGame(s);
                    if (!x) throw new Error('存档损坏或版本不受支持');
                    onLoad(x);
                    onClose();
                  } catch (error) {
                    setError(`无法读取存档：${(error as Error).message}`);
                  }
                }}
              >
                读
              </button>
            </div>
          ))}
          <div className="row">
            <button
              className="small quiet"
              onClick={() => {
                const blob = new Blob([JSON.stringify(g)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `${g.sectName}-${g.turn}.json`;
                a.click();
              }}
            >
              导出文件
            </button>
            <SaveImport
              label="导入文件"
              onError={setError}
              onLoad={(save) => {
                onLoad(save);
                onClose();
              }}
            />
            <span className="sp" />
            <button
              className="small danger"
              onClick={() =>
                ask({
                  label: '重开',
                  text: '放弃当前进度，重新开派？自动存档会被覆盖。',
                  danger: true,
                  run: () => {
                    clearAutoSave();
                    location.reload();
                  },
                })
              }
            >
              重开
            </button>
          </div>
          {error && (
            <p className="notice warning" role="alert">
              {error}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function Start({
  initialError,
  onLoad,
  onImport,
  onStart,
}: {
  initialError: string;
  onLoad: (g: GameState) => void;
  onImport: (g: GameState) => void;
  onStart: (name: string, leader: string, origin: Alignment, seed?: number, mod?: GameMod) => void;
}) {
  const [name, setName] = useState('青云门');
  const [leader, setLeader] = useState('');
  const [origin, setOrigin] = useState<Alignment>('正');
  const [seed, setSeed] = useState('');
  const [mod, setMod] = useState<{ file: string; data: GameMod }>();
  const [error, setError] = useState(initialError);
  const modFile = useRef<HTMLInputElement>(null);
  const saves = listSaves();
  return (
    <main className="start-screen">
      <header className="start-cover">
        <h1>掌门模拟</h1>
        <p>天元元年，天下十道，群雄并起。你将开山立派，招徒授艺，问鼎武林。</p>
      </header>
      <section className="start-form card" aria-label="开派设置">
        <div className="kv">
          <label htmlFor="sect-name">门派名</label>
          <input id="sect-name" value={name} onChange={(e) => setName(e.target.value)} />
          <label htmlFor="leader-name">掌门姓名</label>
          <input id="leader-name" value={leader} placeholder="留空随机" onChange={(e) => setLeader(e.target.value)} />
          <label htmlFor="game-seed">随机种子</label>
          <input
            id="game-seed"
            inputMode="numeric"
            value={seed}
            placeholder="留空随机"
            onChange={(e) => setSeed(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <fieldset>
          <legend>开派传承</legend>
          <div className="grid g3">
            {(Object.keys(ORIGINS) as Alignment[]).map((k) => (
              <label key={k} className="origin">
                <span className="origin-name">
                  <input
                    type="radio"
                    name="origin"
                    checked={origin === k}
                    onChange={() => setOrigin(k)}
                    aria-label={ORIGINS[k].label}
                  />
                  {ORIGINS[k].label}
                </span>
                <span className="dim meta">{ORIGINS[k].desc}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="row">
          <ThemeSetting />
          <span className="sp" />
          <SaveImport label="导入存档" onLoad={onImport} onError={setError} />
          <button className="small quiet" onClick={() => modFile.current?.click()}>
            导入 mod JSON
          </button>
          <input
            ref={modFile}
            type="file"
            accept=".json,application/json"
            aria-label="mod JSON 文件"
            hidden
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (!file) return;
              try {
                setMod({ file: file.name, data: validateMod(JSON.parse(await file.text())) });
                setError('');
              } catch (error) {
                setError(`mod 导入失败：${(error as Error).message}`);
              }
            }}
          />
          {mod && (
            <>
              <span className="gamboge">{mod.file}</span>
              <button
                className="small quiet"
                onClick={() => {
                  setMod(undefined);
                  setError('');
                }}
              >
                移除
              </button>
            </>
          )}
        </div>
        {error && (
          <p className="notice warning" role="alert">
            {error}
          </p>
        )}
        {['1', '2', '3'].some((slot) => saves[slot]) && (
          <div className="row">
            {['1', '2', '3']
              .filter((slot) => saves[slot])
              .map((slot) => (
                <button
                  key={slot}
                  className="small"
                  onClick={() => {
                    try {
                      const saved = loadGame(slot);
                      if (!saved) throw new Error('存档损坏或版本不受支持');
                      onLoad(saved);
                    } catch (error) {
                      setError(`无法读取存档：${(error as Error).message}`);
                    }
                  }}
                >
                  读取档 {slot} · {saves[slot].name}
                </button>
              ))}
          </div>
        )}
        <div className="start-actions">
          <button
            className="primary"
            onClick={() => {
              try {
                onStart(name || '无名派', leader, origin, seed ? +seed : undefined, mod?.data);
              } catch (error) {
                setError((error as Error).message);
              }
            }}
          >
            开山立派
          </button>
        </div>
      </section>
    </main>
  );
}
