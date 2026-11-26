import { useCallback, useEffect, useRef, useState } from 'react';
import { turnLabel } from './engine/disciple';
import { ORIGINS, listSaves, loadGame, migrateSave, newGame, saveGame } from './engine/game';
import { advanceTurn } from './engine/turn';
import type { Alignment, GameState } from './engine/types';
import { sectTitle } from './engine/world';
import { GameCtx } from './ui/common';
import { DiscipleDrawer, Disciples } from './ui/Disciples';
import { Buildings, Decisions, Graveyard, Jianghu, Library, Log, Overview, Recruit, Storage, Tournament, Wars } from './ui/Panels';

const TABS = { 总览: Overview, 弟子: Disciples, 招徒: Recruit, 藏经阁: Library, 建筑: Buildings, 仓库坊市: Storage, 江湖: Jianghu, 武林大会: Tournament, 战事: Wars, 奇遇: Decisions, 纪事: Log, 英灵殿: Graveyard };
type Tab = keyof typeof TABS;

export default function App() {
  const [g, setG] = useState<GameState | null>(() => loadGame('auto'));
  const [tab, setTab] = useState<Tab>('总览');
  const [drawer, setDrawer] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number>(0);

  const say = (s: string) => { setToast(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(null), 2200); };

  const act = useCallback((fn: (g: GameState) => string | void, timeAdvance = false) => {
    setG(prev => {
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

  const advance = (n: number) => act(g => {
    const last = g.log.at(-1);
    for (let i = 0; i < n && !g.gameOver; i++) advanceTurn(g);
    saveGame(g);
    const news = g.log.slice(last ? g.log.indexOf(last) + 1 : 0);
    const imp = news.filter(l => l.important).length;
    return `已至${turnLabel(g.turn)}，新纪事 ${news.length} 条${imp ? `（大事 ${imp}）` : ''}`;
  }, true);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'INPUT') { e.preventDefault(); advance(1); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  if (!g) return <Start onStart={s => { saveGame(s); setG(s); }} />;
  const Panel = TABS[tab];
  return <GameCtx.Provider value={{ g, act, openDisciple: setDrawer }}>
    <div className="app">
      <div className="top">
        <span className="title">{g.sectName}</span>
        <span className="tag gold">{sectTitle(g.fame)}</span>
        <span className="stat">时节<b>{turnLabel(g.turn)}</b></span>
        <span className="stat">银两<b>{g.res.silver}</b></span>
        <span className="stat">粮食<b className={g.res.grain < 30 ? 'red' : ''}>{g.res.grain}</b></span>
        <span className="stat">药材<b>{g.res.herbs}</b></span>
        <span className="stat">精铁<b>{g.res.iron}</b></span>
        <span className="stat">声望<b>{g.fame}</b></span>
        <span className="sp" />
        <button className="primary" onClick={() => advance(1)} disabled={!!g.gameOver}>过一旬 ␣</button>
        <button onClick={() => advance(3)} disabled={!!g.gameOver}>过一月</button>
        <button onClick={() => advance(12)} disabled={!!g.gameOver}>过一季</button>
        <SaveMenu g={g} onLoad={s => { setG(s); setDrawer(null); }} />
      </div>
      <div className="body">
        <div className="nav">{(Object.keys(TABS) as Tab[]).map(t => <div key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}{t === '奇遇' && g.decisions.length > 0 ? ` (${g.decisions.length})` : ''}</div>)}</div>
        <div className="main">
          {g.gameOver && <div className="card red" style={{ marginBottom: 10 }}>{g.gameOver}</div>}
          <Panel />
        </div>
      </div>
      {drawer && <DiscipleDrawer id={drawer} onClose={() => setDrawer(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  </GameCtx.Provider>;
}

function SaveMenu({ g, onLoad }: { g: GameState; onLoad: (g: GameState) => void }) {
  const [open, setOpen] = useState(false);
  const saves = listSaves();
  const file = useRef<HTMLInputElement>(null);
  return <span style={{ position: 'relative' }}>
    <button onClick={() => setOpen(!open)}>存档</button>
    {open && <div className="card" style={{ position: 'absolute', right: 0, top: 30, zIndex: 30, width: 300 }}>
      {['1', '2', '3'].map(s => <div key={s} className="row" style={{ marginBottom: 4 }}>
        <span>档{s}</span><span className="dim sp">{saves[s] ? `${saves[s].name} ${turnLabel(saves[s].turn)}` : '空'}</span>
        <button className="small" onClick={() => { saveGame(g, s); setOpen(false); }}>存</button>
        <button className="small" disabled={!saves[s]} onClick={() => { const x = loadGame(s); if (x) onLoad(x); setOpen(false); }}>读</button>
      </div>)}
      <div className="row" style={{ marginTop: 6 }}>
        <button className="small" onClick={() => {
          const blob = new Blob([JSON.stringify(g)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${g.sectName}-${g.turn}.json`; a.click();
        }}>导出文件</button>
        <button className="small" onClick={() => file.current?.click()}>导入文件</button>
        <input ref={file} type="file" accept=".json" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) {
          try {
            const loaded = migrateSave(JSON.parse(await f.text()));
            if (!loaded) throw new Error('存档版本或格式不受支持');
            onLoad(loaded);
            setOpen(false);
          } catch { alert('无法导入存档，请检查 JSON 文件和存档版本。'); }
        } }} />
        <span className="sp" />
        <button className="small" onClick={() => { if (confirm('放弃当前进度，重新开派？（自动存档会被覆盖）')) { localStorage.removeItem('zhangmen-saves'); location.reload(); } }}>重开</button>
      </div>
    </div>}
  </span>;
}

function Start({ onStart }: { onStart: (g: GameState) => void }) {
  const [name, setName] = useState('青云门');
  const [leader, setLeader] = useState('');
  const [origin, setOrigin] = useState<Alignment>('正');
  const [seed, setSeed] = useState('');
  return <div className="start card">
    <h2 style={{ fontSize: 24, textAlign: 'center' }}>掌 门 模 拟</h2>
    <p className="dim" style={{ textAlign: 'center' }}>天元元年，天下十道，群雄并起。你将开山立派，招徒授艺，问鼎武林。</p>
    <div className="kv" style={{ gap: 10, alignItems: 'center' }}>
      <span>门派名</span><input value={name} onChange={e => setName(e.target.value)} />
      <span>掌门姓名</span><input value={leader} placeholder="留空随机" onChange={e => setLeader(e.target.value)} />
      <span>随机种子</span><input value={seed} placeholder="留空随机" onChange={e => setSeed(e.target.value.replace(/\D/g, ''))} />
    </div>
    <h3>开派传承</h3>
    <div className="grid g3">{(Object.keys(ORIGINS) as Alignment[]).map(k => <div key={k} className={`origin ${origin === k ? 'on' : ''}`} onClick={() => setOrigin(k)}>
      <div className="gold">{ORIGINS[k].label}</div><div className="dim" style={{ fontSize: 12 }}>{ORIGINS[k].desc}</div></div>)}</div>
    <div style={{ textAlign: 'center', marginTop: 18 }}>
      <button className="primary" style={{ padding: '6px 30px', fontSize: 16 }} onClick={() => onStart(newGame(name || '无名派', leader, origin, seed ? +seed : undefined))}>开山立派</button>
    </div>
  </div>;
}
