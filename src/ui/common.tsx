import { useEffect, useId, useRef, type ReactNode } from 'react';
import { APTITUDES, REALMS } from '../data/core';
import { aptitude, aptitudeScore } from '../engine/disciple';
import type { Attrs } from '../engine/types';
import type { Confirmation } from './context';

export function Bar({
  v,
  max = 100,
  color = 'var(--ink)',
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

export function AptTag({ attrs, seal = false }: { attrs: Attrs; seal?: boolean }) {
  const a = aptitude(attrs);
  if (seal) {
    return (
      <span className="seal aptitude-seal" title={`资质 ${a.name}（${aptitudeScore(attrs)}）`}>
        {a.name}
      </span>
    );
  }
  const color = /^var\(--(?:ink-3|malachite|azurite|indigo-ink|gamboge|ochre|cinnabar)\)$/.test(a.color)
    ? a.color
    : ['var(--ink-3)', 'var(--malachite)', 'var(--azurite)', 'var(--indigo-ink)', 'var(--ochre)'][
        Math.min(APTITUDES.indexOf(a), 4)
      ];
  return (
    <span className="tag" style={{ color, borderColor: color }}>
      {a.name}
    </span>
  );
}

const REALM_COLORS = [
  'var(--ink-3)',
  'var(--ink-2)',
  'var(--malachite)',
  'var(--azurite)',
  'var(--indigo-ink)',
  'var(--gamboge)',
  'var(--cinnabar)',
];
export function Realm({ r }: { r: number }) {
  return <span style={{ color: REALM_COLORS[r] }}>{REALMS[r].name}</span>;
}

export function Num({ v, c }: { v: number; c?: (v: number) => string }) {
  return <span style={{ color: c ? c(v) : undefined }}>{Math.round(v)}</span>;
}

export function Reckon({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="reckon">
      <summary>
        {summary}
        <span className="reckon-label">细算</span>
      </summary>
      <div className="reckon-body">{children}</div>
    </details>
  );
}

export function TableScroll({
  label,
  children,
  card = false,
  className = '',
}: {
  label: string;
  children: ReactNode;
  card?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`table-scroll${card ? ' card' : ''}${className ? ' ' + className : ''}`}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}

export function ConfirmDialog({ confirmation, onClose }: { confirmation: Confirmation; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  const description = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="card confirm-dialog"
      aria-labelledby={title}
      aria-describedby={description}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={title}>{confirmation.label}</h2>
      <p id={description}>{confirmation.text}</p>
      <div className="row confirm-actions">
        <button autoFocus onClick={onClose}>
          取消
        </button>
        <button
          className={confirmation.danger ? 'danger' : 'primary'}
          onClick={() => {
            onClose();
            confirmation.run();
          }}
        >
          确认{confirmation.label}
        </button>
      </div>
    </dialog>
  );
}
