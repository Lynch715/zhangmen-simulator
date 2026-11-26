import { createContext, createElement, useContext, useState, type ReactNode } from 'react';
import type { GameState } from '../engine/types';

export interface Ctx {
  g: GameState;
  act: (fn: (g: GameState) => string | void) => void;
  openDisciple: (id: string) => void;
}
export const GameCtx = createContext<Ctx>(null!);
export const useGame = () => useContext(GameCtx);

export function useSort<T>(rows: T[], keys: Record<string, (t: T) => number | string>, init: string) {
  const [k, setK] = useState(init);
  const [asc, setAsc] = useState(false);
  const f = keys[k];
  const sorted = f
    ? [...rows].sort((a, b) => {
        const x = f(a),
          y = f(b);
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh');
        return asc ? r : -r;
      })
    : rows;
  const Th = ({ id, children }: { id: string; children: ReactNode }) =>
    createElement(
      'th',
      {
        className: 'sort',
        onClick: () => {
          if (k === id) setAsc(!asc);
          else {
            setK(id);
            setAsc(false);
          }
        },
      },
      children,
      k === id ? (asc ? '↑' : '↓') : '',
    );
  return { sorted, Th };
}
