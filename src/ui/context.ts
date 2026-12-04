import { createContext, createElement, useContext, useState, type ReactNode } from 'react';
import type { GameState } from '../engine/types';

export interface Confirmation {
  label: string;
  text: string;
  run: () => void;
  danger?: boolean;
}

export interface Ctx {
  g: GameState;
  act: (fn: (g: GameState) => string | void) => void;
  openDisciple: (id: string) => void;
  ask: (confirmation: Confirmation) => void;
  openManagement: (page: '经营账本' | '弟子' | '建筑' | '仓库坊市' | '年鉴') => void;
}
export const GameCtx = createContext<Ctx>(null!);
export const useGame = () => useContext(GameCtx);

export function useSort<T>(rows: T[], keys: Record<string, (t: T) => number | string>, init: string) {
  const [k, setK] = useState(init);
  const [asc, setAsc] = useState(false);
  const selectKey = (id: string) => {
    setK(id);
    setAsc(false);
  };
  const flipDirection = () => setAsc((value) => !value);
  const f = keys[k];
  const sorted = f
    ? [...rows].sort((a, b) => {
        const x = f(a),
          y = f(b);
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'zh');
        return asc ? r : -r;
      })
    : rows;
  const header = (id: string, children: ReactNode) =>
    createElement(
      'th',
      {
        key: id,
        'aria-sort': k === id ? (asc ? 'ascending' : 'descending') : undefined,
      },
      createElement(
        'button',
        {
          className: 'quiet inline-action',
          onClick: () => {
            if (k === id) flipDirection();
            else selectKey(id);
          },
        },
        children,
        k === id ? (asc ? ' ↑' : ' ↓') : '',
      ),
    );
  return { sorted, header, sortKey: k, asc, selectKey, flipDirection };
}
