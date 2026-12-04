import { useId } from 'react';
import { ATTR_NAMES, REALMS } from '../data/core';
import { ITEM_MAP } from '../data/items';
import type { DecisionOption } from '../data/quests';
import { REGION_MAP } from '../data/world';
import { chooseDecision, decisionActor, decisionBlock, decisionStep } from '../engine/decisions';
import type { AttrKey, EventCondition, PendingDecision } from '../engine/types';
import { playerAlign } from '../engine/world';
import { useGame } from './context';
import { signed } from './format';
import { Portrait } from './Portrait';

const KINDS = { 奇遇: '奇遇', 山门: '门务', 外交: '来书' };
const LOSSES = {
  silver: '支出银两',
  grain: '消耗粮食',
  herbs: '消耗药材',
  iron: '消耗精铁',
  fame: '声望下降',
  cultivation: '修为下降',
  mood: '心情下降',
  learn: '研习进度下降',
} as const;
const range = (min: number, max: number) => (min === max ? String(max) : `${min}–${max}`);

function requirements(req?: EventCondition) {
  if (!req) return [];
  return [
    req.region && `须在${REGION_MAP[req.region]?.name ?? req.region}`,
    req.alignments?.length && `须为${req.alignments.join('、')}门风`,
    req.realm !== undefined && `境界至少${REALMS[req.realm]?.name ?? req.realm}`,
    req.item && `须持有${ITEM_MAP[req.item]?.name ?? req.item}`,
    ...Object.entries(req.attrs ?? {}).map(([attr, value]) => `${ATTR_NAMES[attr as AttrKey]}至少 ${value}`),
  ].filter(Boolean);
}

function choiceHint({ out }: DecisionOption, req?: EventCondition) {
  const entries = requirements(req);
  for (const key of Object.keys(LOSSES) as (keyof typeof LOSSES)[]) {
    const change = out[key];
    if (!change) continue;
    const min = Math.min(...change);
    if (min < 0) entries.push(`${LOSSES[key]} ${range(Math.max(0, -Math.max(...change)), -min)}`);
  }
  if (out.injury && Math.max(...out.injury) > 0)
    entries.push(`自身伤势增加 ${range(Math.max(0, Math.min(...out.injury)), Math.max(...out.injury))}`);
  if (out.sectInjury) entries.push(`在山弟子伤势增加 ${out.sectInjury}`);
  if (out.deathRisk) entries.push('有性命风险');
  if (out.grainPriceMonths) entries.push(`粮价上涨 ${out.grainPriceMonths} 个月`);
  if (out.align) entries.push(`正邪值 ${signed(out.align)}`);
  if (out.alliance === true) entries.push('须满足双方结盟条件');
  return entries.join(' · ') || '无列明的消耗';
}

export function DecisionLetter({ decision: p }: { decision: PendingDecision }) {
  const { g, act } = useGame();
  const heading = useId();
  const step = decisionStep(p);
  if (!step) return null;
  const why = decisionBlock(g, p);
  const rival = p.kind === '外交' ? g.rivals.find((r) => r.id === p.rivalId) : undefined;
  const speaker =
    p.kind === '外交'
      ? (rival?.members.find((d) => d.alive && d.rank === '掌门') ?? rival?.members.find((d) => d.alive))
      : decisionActor(g, p);
  return (
    <article className="card letter decision-letter" aria-labelledby={heading}>
      {speaker && (
        <figure className="letter-portrait">
          <Portrait disciple={speaker} size="card" alignment={rival?.align ?? playerAlign(g)} />
          <figcaption className="meta dim">{speaker.name}</figcaption>
        </figure>
      )}
      <div className="letter-copy">
        <div className="row letter-meta meta dim">
          <span>
            {KINDS[p.kind]}
            {rival ? ` · ${rival.name}` : ''}
          </span>
          <span>余 {Math.max(0, p.expires - g.turn)} 旬</span>
        </div>
        <h3 className="title-slip" id={heading}>
          {step.title}
        </h3>
        <p className="narrative">{step.text}</p>
        {why && <p className="cinnabar meta">{why}</p>}
      </div>
      <div className="letter-actions" role="group" aria-label="信笺选项">
        {step.options.map((option, i) => {
          const hintId = `${heading}-choice-${i}`;
          return (
            <div className="letter-choice" key={i}>
              <button
                disabled={!!why || !!g.retreat}
                aria-describedby={hintId}
                onClick={() => act((g) => chooseDecision(g, p.id, i))}
              >
                {option.label}
              </button>
              <small id={hintId} className="meta dim">
                {choiceHint(option, step.req)}
              </small>
            </div>
          );
        })}
      </div>
    </article>
  );
}
