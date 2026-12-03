export function attrColor(v: number) {
  if (v >= 85) return 'var(--ochre)';
  if (v >= 70) return 'var(--purple)';
  if (v >= 55) return 'var(--blue)';
  if (v >= 40) return 'var(--ink)';
  return 'var(--faint)';
}

export const warnColor = (v: number) => (v >= 60 ? 'var(--red)' : v >= 30 ? 'var(--gold)' : 'var(--dim)');
export const goodColor = (v: number) => (v < 25 ? 'var(--red)' : v < 50 ? 'var(--gold)' : 'var(--green)');

export const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
export const netColor = (value: number) => (value < 0 ? 'red' : value > 0 ? 'green' : 'dim');
