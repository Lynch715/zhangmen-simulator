import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const literalColor = /(?<![\w-])#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|hwb)\(/i;
const fixedAttribute = /\b(?:fill|stroke|color)=["'](?!none["']|currentColor["']|var\()[a-z]+["']/i;
const retiredToken =
  /--(?:bg|panel2?|inset|control-line|dim|faint|gold(?:-hover|-ink|-wash)?|red(?:-wash)?|green|blue|purple|font-number)\b/;
const files = [
  'index.html',
  ...['src', 'public/data'].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((path) => /\.(?:tsx?|json|svg)$/.test(path) && !path.split(/[/\\]/).includes('__tests__'))
      .map((path) => join(dir, path)),
  ),
];

for (const file of files) {
  const code = readFileSync(file, 'utf8');
  if (literalColor.test(code) || fixedAttribute.test(code) || retiredToken.test(code)) {
    throw new Error(`${file} 含字面色值或旧色彩变量，请改用界面语义变量`);
  }
}

const css = readFileSync('src/index.css', 'utf8');
if (retiredToken.test(css) || /system-ui|sans-serif|monospace|PingFang|Microsoft YaHei/.test(css)) {
  throw new Error('样式含已停用的变量或非纸本字体');
}

function luminance(hex: string) {
  const rgb = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  return rgb.reduce((sum, value, i) => {
    const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][i];
  }, 0);
}

const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

for (const [theme, selector] of [
  ['纸本', /:root\s*\{([^}]+)\}/],
  ['夜读', /:root\[data-theme='night'\]\s*\{([^}]+)\}/],
] as const) {
  const properties = css.match(selector)?.[1] ?? '';
  const colors = Object.fromEntries(
    [...properties.matchAll(/--([\w-]+):\s*#([\da-f]{6});/gi)].map(([, key, value]) => [key, value]),
  );
  const names = ['ink', 'ink-2', 'ink-3', 'cinnabar', 'azurite', 'gamboge', 'malachite', 'ochre', 'indigo-ink'];
  const surfaces = ['paper', 'paper-sunk', 'paper-raised'];
  let minimum = Infinity;
  for (const surface of surfaces) {
    for (const name of names) {
      if (!colors[name] || !colors[surface]) throw new Error(`${theme} 缺少 ${name} 或 ${surface}`);
      const ratio = contrast(colors[name], colors[surface]);
      if (ratio < 4.5) throw new Error(`${theme} ${name} / ${surface} 仅 ${ratio.toFixed(2)}:1`);
      minimum = Math.min(ratio, minimum);
    }
  }
  console.log(`${theme}正文和状态文字最低对比度 ${minimum.toFixed(2)}:1`);
}
