import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DATA_TABLES, installBaseData } from './engine/gameData';
import './index.css';
import App from './App';
import { applyTheme, readTheme } from './ui/theme';

applyTheme(readTheme());
const root = createRoot(document.getElementById('root')!);

async function boot() {
  root.render(<div className="start card">正在加载江湖数据…</div>);
  try {
    const files = await Promise.all(
      Object.keys(DATA_TABLES).map(async (name) => {
        const response = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
        if (!response.ok) throw new Error(`${name}.json 读取失败（${response.status}）`);
        try {
          return [name, await response.json()];
        } catch {
          throw new Error(`${name}.json 不是有效 JSON`);
        }
      }),
    );
    installBaseData(Object.fromEntries(files));
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('portraits')) {
      const { PortraitGallery } = await import('./ui/PortraitGallery');
      document.title = '立绘样张 · 掌门模拟';
      root.render(<PortraitGallery />);
      return;
    }
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  } catch (error) {
    root.render(
      <div className="start card">
        <h2>江湖数据加载失败</h2>
        <p className="cinnabar">{error instanceof Error ? error.message : String(error)}</p>
        <button onClick={() => void boot()}>重试</button>
      </div>,
    );
  }
}

void boot();
