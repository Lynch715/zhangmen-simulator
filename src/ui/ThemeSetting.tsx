import { useState } from 'react';
import { applyTheme, readTheme, storeTheme, type Theme } from './theme';

export function ThemeSetting() {
  const [theme, setTheme] = useState(readTheme);
  return (
    <label className="row meta">
      界面主题
      <select
        value={theme}
        onChange={(e) => {
          const next = e.currentTarget.value as Theme;
          setTheme(next);
          applyTheme(next);
          storeTheme(next);
        }}
      >
        <option value="paper">纸本</option>
        <option value="night">夜读</option>
      </select>
    </label>
  );
}
