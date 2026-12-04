export function attrColor(v: number) {
  if (v >= 85) return 'var(--ochre)';
  if (v >= 70) return 'var(--indigo-ink)';
  if (v >= 55) return 'var(--azurite)';
  if (v >= 40) return 'var(--ink)';
  return 'var(--ink-3)';
}

export const warnColor = (v: number) => (v >= 60 ? 'var(--cinnabar)' : v >= 30 ? 'var(--gamboge)' : 'var(--ink-2)');
export const goodColor = (v: number) => (v < 25 ? 'var(--cinnabar)' : v < 50 ? 'var(--gamboge)' : 'var(--malachite)');

export const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
export const netColor = (value: number) => (value < 0 ? 'cinnabar' : value > 0 ? 'malachite' : 'dim');
