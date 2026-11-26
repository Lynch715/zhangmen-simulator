import { createContext, useContext, useState, type ReactNode } from 'react';
import { REALMS } from '../data/core';
import { aptitude } from '../engine/disciple';
import type { Attrs, GameState } from '../engine/types';

export interface Ctx {
  g: GameState;
  act: (fn: (g: GameState) => string | void) => void;
  openDisciple: (id: string) => void;
}
export const GameCtx = createContext<Ctx>(null!);
export const useGame = () => useContext(GameCtx);

export function Bar({ v, max = 100, color = 'var(--gold)', w }: { v: number; max?: number; color?: string; w?: number }) {
  const p = Math.max(0, Math.min(100, (v / max) * 100));
  return <div className="bar" style={{ width: w }}><i style={{ width: `${p}%`, background: color }} /></div>;
}

export function AptTag({ attrs }: { attrs: Attrs }) {
  const a = aptitude(attrs);
  return <span className="tag" style={{ color: a.color, borderColor: a.color }}>{a.name}</span>;
}

const REALM_COLORS = ['#8a8a8a', '#a3967f', '#6fa86a', '#6a93c4', '#a07ac9', '#d6a85a', '#e0603f'];
export function Realm({ r }: { r: number }) {
  return <span style={{ color: REALM_COLORS[r] }}>{REALMS[r].name}</span>;
}

export function attrColor(v: number) {
  if (v >= 85) return '#d4892a';
  if (v >= 70) return '#a07ac9';
  if (v >= 55) return '#6a93c4';
  if (v >= 40) return '#e9dfcb';
  return '#7b705e';
}

export function Num({ v, c }: { v: number; c?: (v: number) => string }) {
  return <span style={{ color: c ? c(v) : undefined }}>{Math.round(v)}</span>;
}

export const warnColor = (v: number) => (v >= 60 ? 'var(--red)' : v >= 30 ? '#d6a85a' : 'var(--dim)');
export const goodColor = (v: number) => (v < 25 ? 'var(--red)' : v < 50 ? '#d6a85a' : 'var(--green)');

export function Collapse({ title, children, open: o = false }: { title: ReactNode; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(o);
  return <div>
    <div style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}>{open ? '▾' : '▸'} {title}</div>
    {open && children}
  </div>;
}

export function useSort<T>(rows: T[], keys: Record<string, (t: T) => number | string>, init: string) {
  const [k, setK] = useState(init);
  const [asc, setAsc] = useState(false);
  const f = keys[k];
  const sorted = f ? [...rows].sort((a, b) => {
    const x = f(a), y = f(b);
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh');
    return asc ? r : -r;
  }) : rows;
  const Th = ({ id, children }: { id: string; children: ReactNode }) =>
    <th className="sort" onClick={() => { if (k === id) setAsc(!asc); else { setK(id); setAsc(false); } }}>{children}{k === id ? (asc ? '↑' : '↓') : ''}</th>;
  return { sorted, Th };
}
