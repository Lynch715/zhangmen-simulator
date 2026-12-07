export type Theme = 'paper' | 'night';

function themeKey() {
  return import.meta.env.MODE === 'portal' ? 'zhangmen-simulator:theme' : 'zhangmen-theme';
}

export function readTheme(): Theme {
  try {
    if (localStorage.getItem(themeKey()) === 'night') return 'night';
  } catch {
    // 储存受限时使用纸本。
  }
  return 'paper';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(themeKey(), theme);
  } catch {
    // 当前页面继续使用所选主题。
  }
}
