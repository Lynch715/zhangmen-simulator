export function attrColor(v: number) {
  if (v >= 85) return '#d4892a';
  if (v >= 70) return '#a07ac9';
  if (v >= 55) return '#6a93c4';
  if (v >= 40) return '#e9dfcb';
  return '#7b705e';
}

export const warnColor = (v: number) => (v >= 60 ? 'var(--red)' : v >= 30 ? '#d6a85a' : 'var(--dim)');
export const goodColor = (v: number) => (v < 25 ? 'var(--red)' : v < 50 ? '#d6a85a' : 'var(--green)');
