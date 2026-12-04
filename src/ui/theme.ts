export type Theme = 'paper' | 'night';

const THEME_KEY = 'zhangmen-theme';

export function readTheme(): Theme {
  try {
    if (localStorage.getItem(THEME_KEY) === 'night') return 'night';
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
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // 当前页面继续使用所选主题。
  }
}
