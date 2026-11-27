import { useCallback, useEffect, useRef, useState } from 'react';
import { turnLabel } from './engine/disciple';
import { forecastMonth } from './engine/economy';
import { ORIGINS, clearAutoSave, listSaves, loadGame, migrateSave, newGame, saveGame } from './engine/game';
import { activateGameData, validateMod, type GameMod } from './engine/gameData';
import { advanceSeason, advanceTurn } from './engine/turn';
import type { Alignment, GameState } from './engine/types';
import { refreshAuction, sectTitle } from './engine/world';
import { GameCtx } from './ui/context';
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
import { Yearbook } from './ui/Yearbook';

const TABS = {
  总览: Overview,
  弟子: Disciples,
  招徒: Recruit,
  藏经阁: Library,
  建筑: Buildings,
  仓库坊市: Storage,
  江湖: Jianghu,
  武林大会: Tournament,
  纪事: Log,
  战事: Wars,
  奇遇: Decisions,
  年鉴: Yearbook,
  英灵殿: Graveyard,
};
type Tab = keyof typeof TABS;
const TAB_ORDER = Object.keys(TABS) as Tab[];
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
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number>(0);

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
      if (e.key === 'Escape') {
        setDrawer(null);
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const target = e.target;
      if (target instanceof Element && target.closest('input, select, textarea, [contenteditable="true"]')) return;
      if (/^[1-9]$/.test(e.key)) setTab(TAB_ORDER[Number(e.key) - 1]);
      if (e.key === ' ' && g) {
        e.preventDefault();
        advance(1);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const openSave = (save: GameState) => {
    setG(prepareSave(save));
    setDrawer(null);
    setTab('总览');
  };

  if (!g)
    return (
      <Start
        initialError={initial.error}
        onLoad={openSave}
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
  const Panel = TABS[tab];
  const forecast = forecastMonth(g);
  return (
    <GameCtx.Provider value={{ g, act, openDisciple: setDrawer }}>
      <div className="app">
        <div className="top">
          <span className="title">{g.sectName}</span>
          <span className="tag gold">{sectTitle(g.fame)}</span>
          <span className="stat">
            时节<b>{turnLabel(g.turn)}</b>
          </span>
          <span className="stat">
            银两
            <b>
              {g.res.silver} <MonthlyChange net={forecast.net} />
            </b>
            {forecast.nextPayroll.shortfall > 0 && (
              <small className="red" title="下次发薪与维护预计缺口">
                发薪差 {forecast.nextPayroll.shortfall} 两
              </small>
            )}
          </span>
          <span className="stat">
            粮食
            <b>
              {g.res.grain} <MonthlyChange net={forecast.grain.net} />
            </b>
          </span>
          <span className="stat">
            药材<b>{g.res.herbs}</b>
          </span>
          <span className="stat">
            精铁<b>{g.res.iron}</b>
          </span>
          <span className="stat">
            声望<b>{g.fame}</b>
          </span>
          <span className="sp" />
          <button className="primary" onClick={() => advance(1)} disabled={!!g.gameOver}>
            过一旬 ␣
          </button>
          <button onClick={() => advance(3)} disabled={!!g.gameOver}>
            过一月
          </button>
          <button onClick={() => advance('season')} disabled={!!g.gameOver}>
            过一季
          </button>
          <label className="row dim">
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
          <SaveMenu g={g} onLoad={openSave} />
        </div>
        <div className="body">
          <div className="nav">
            {TAB_ORDER.map((t, i) => (
              <div
                key={t}
                title={i < 9 ? `快捷键 ${i + 1}` : undefined}
                className={t === tab ? 'on' : ''}
                onClick={() => setTab(t)}
              >
                {t}
                {t === '奇遇' && g.decisions.length > 0 ? ` (${g.decisions.length})` : ''}
              </div>
            ))}
          </div>
          <div className="main">
            {g.gameOver && (
              <div className="card red" style={{ marginBottom: 10 }}>
                {g.gameOver}
              </div>
            )}
            {tip && (
              <aside className="card tutorial" aria-label="开派指引">
                <p>{tip}</p>
                <button
                  className="small"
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
          </div>
        </div>
        {drawer && <DiscipleDrawer id={drawer} onClose={() => setDrawer(null)} />}
        {toast && <div className="toast">{toast}</div>}
      </div>
    </GameCtx.Provider>
  );
}

function SaveMenu({ g, onLoad }: { g: GameState; onLoad: (g: GameState) => void }) {
  const [open, setOpen] = useState(false);
  const saves = listSaves();
  const file = useRef<HTMLInputElement>(null);
  return (
    <span style={{ position: 'relative' }}>
      <button onClick={() => setOpen(!open)}>存档</button>
      {open && (
        <div className="card" style={{ position: 'absolute', right: 0, top: 30, zIndex: 30, width: 300 }}>
          {['1', '2', '3'].map((s) => (
            <div key={s} className="row" style={{ marginBottom: 4 }}>
              <span>档{s}</span>
              <span className="dim sp">{saves[s] ? `${saves[s].name} ${turnLabel(saves[s].turn)}` : '空'}</span>
              <button
                className="small"
                onClick={() => {
                  saveGame(g, s);
                  setOpen(false);
                }}
              >
                存
              </button>
              <button
                className="small"
                disabled={!saves[s]}
                onClick={() => {
                  try {
                    const x = loadGame(s);
                    if (!x) throw new Error('存档损坏或版本不受支持');
                    onLoad(x);
                    setOpen(false);
                  } catch (error) {
                    alert(`无法读取存档：${(error as Error).message}`);
                  }
                }}
              >
                读
              </button>
            </div>
          ))}
          <div className="row" style={{ marginTop: 6 }}>
            <button
              className="small"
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
            <button className="small" onClick={() => file.current?.click()}>
              导入文件
            </button>
            <input
              ref={file}
              type="file"
              accept=".json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  try {
                    const loaded = migrateSave(JSON.parse(await f.text()));
                    if (!loaded) throw new Error('存档版本或格式不受支持');
                    onLoad(loaded);
                    setOpen(false);
                  } catch (error) {
                    alert(`无法导入存档：${(error as Error).message}`);
                  }
                }
              }}
            />
            <span className="sp" />
            <button
              className="small"
              onClick={() => {
                if (confirm('放弃当前进度，重新开派？（自动存档会被覆盖）')) {
                  clearAutoSave();
                  location.reload();
                }
              }}
            >
              重开
            </button>
          </div>
        </div>
      )}
    </span>
  );
}

function Start({
  initialError,
  onLoad,
  onStart,
}: {
  initialError: string;
  onLoad: (g: GameState) => void;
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
    <div className="start card">
      <h2 style={{ fontSize: 24, textAlign: 'center' }}>掌 门 模 拟</h2>
      <p className="dim" style={{ textAlign: 'center' }}>
        天元元年，天下十道，群雄并起。你将开山立派，招徒授艺，问鼎武林。
      </p>
      <div className="kv" style={{ gap: 10, alignItems: 'center' }}>
        <span>门派名</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <span>掌门姓名</span>
        <input value={leader} placeholder="留空随机" onChange={(e) => setLeader(e.target.value)} />
        <span>随机种子</span>
        <input value={seed} placeholder="留空随机" onChange={(e) => setSeed(e.target.value.replace(/\D/g, ''))} />
      </div>
      <h3>开派传承</h3>
      <div className="grid g3">
        {(Object.keys(ORIGINS) as Alignment[]).map((k) => (
          <div key={k} className={`origin ${origin === k ? 'on' : ''}`} onClick={() => setOrigin(k)}>
            <div className="gold">{ORIGINS[k].label}</div>
            <div className="dim" style={{ fontSize: 12 }}>
              {ORIGINS[k].desc}
            </div>
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="small" onClick={() => modFile.current?.click()}>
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
            <span className="gold">{mod.file}</span>
            <button
              className="small"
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
        <p className="red" role="alert">
          {error}
        </p>
      )}
      {['1', '2', '3'].some((slot) => saves[slot]) && (
        <div className="row" style={{ marginTop: 10 }}>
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
      <div style={{ textAlign: 'center', marginTop: 18 }}>
        <button
          className="primary"
          style={{ padding: '6px 30px', fontSize: 16 }}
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
    </div>
  );
}
