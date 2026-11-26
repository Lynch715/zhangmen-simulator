import { useState, type ReactNode } from 'react';
import { REALMS } from '../data/core';
import { aptitude } from '../engine/disciple';
import type { Attrs } from '../engine/types';

export function Bar({
  v,
  max = 100,
  color = 'var(--gold)',
  w,
}: {
  v: number;
  max?: number;
  color?: string;
  w?: number;
}) {
  const p = Math.max(0, Math.min(100, (v / max) * 100));
  return (
    <div className="bar" style={{ width: w }}>
      <i style={{ width: `${p}%`, background: color }} />
    </div>
  );
}

export function AptTag({ attrs }: { attrs: Attrs }) {
  const a = aptitude(attrs);
  return (
    <span className="tag" style={{ color: a.color, borderColor: a.color }}>
      {a.name}
    </span>
  );
}

const REALM_COLORS = ['#8a8a8a', '#a3967f', '#6fa86a', '#6a93c4', '#a07ac9', '#d6a85a', '#e0603f'];
export function Realm({ r }: { r: number }) {
  return <span style={{ color: REALM_COLORS[r] }}>{REALMS[r].name}</span>;
}

export function Num({ v, c }: { v: number; c?: (v: number) => string }) {
  return <span style={{ color: c ? c(v) : undefined }}>{Math.round(v)}</span>;
}

export function Collapse({
  title,
  children,
  open: o = false,
}: {
  title: ReactNode;
  children: ReactNode;
  open?: boolean;
}) {
  const [open, setOpen] = useState(o);
  return (
    <div>
      <div style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        {open ? '▾' : '▸'} {title}
      </div>
      {open && children}
    </div>
  );
}
