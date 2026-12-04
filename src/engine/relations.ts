import { chance, clamp, pick, weighted } from './rng';
import { addHistory } from './disciple';
import type { Disciple, GameState, Relation } from './types';
import { alive, log } from './world';

const mentors = (d: Disciple) => d.rank === '长老' || d.rank === '亲传';

export function assignMaster(g: GameState, studentId: string, masterId?: string) {
  const student = alive(g).find((d) => d.id === studentId);
  if (!student || student.rank === '掌门') return '×该弟子不可拜师';
  if (student.masterId === masterId) return '师徒安排无需变更';
  const master = alive(g).find((d) => d.id === masterId);
  if (masterId) {
    if (!master || master === student || !mentors(master)) return '×请选其他长老或亲传';
    if (alive(g).filter((d) => d.masterId === masterId).length >= 3) return '×师父已带满三人';
    for (let ancestor: Disciple | undefined = master; ancestor;) {
      if (ancestor === student) return '×不可与自己的徒弟循环拜师';
      const id: string | undefined = ancestor.masterId;
      ancestor = alive(g).find((d) => d.id === id);
    }
  }
  student.masterId = masterId;
  g.relations = g.relations.filter((r) => r.kind !== '师徒' || r.b !== studentId);
  if (master) g.relations.push({ a: master.id, b: student.id, kind: '师徒', value: 60 });
  const text = master ? `${student.name}拜${master.name}为师。` : `${student.name}解除师徒安排。`;
  log(g, '人事', text);
  return text;
}

export function detachRelations(g: GameState, person: Disciple, died = false) {
  for (const relation of g.relations) {
    if (relation.a !== person.id && relation.b !== person.id) continue;
    const other = g.disciples.find((d) => d.id === (relation.a === person.id ? relation.b : relation.a) && d.alive);
    if (!other) continue;
    if (other.masterId === person.id) {
      delete other.masterId;
      if (died) change(g, other, -22, -8, `师父${person.name}故去`);
    }
    if (died && relation.kind === '情缘') change(g, other, -38, 0, `痛失情缘${person.name}`);
  }
  delete person.masterId;
  g.relations = g.relations.filter((r) => r.a !== person.id && r.b !== person.id);
}

export function leaveSect(g: GameState, d: Disciple, text: string) {
  log(g, '人事', text, undefined, true);
  d.alive = false;
  addHistory(g, d, '叛出师门');
  detachRelations(g, d);
  g.disciples = g.disciples.filter((member) => member !== d);
  g.tournamentEntrants = g.tournamentEntrants.filter((id) => id !== d.id);
  g.stats.deserted++;
}

function change(g: GameState, d: Disciple, mood: number, loyalty: number, cause: string) {
  const oldMood = Math.round(d.mood),
    oldLoyalty = Math.round(d.loyalty);
  d.mood = clamp(d.mood + mood, 0, 100);
  d.loyalty = clamp(d.loyalty + loyalty, 0, 100);
  const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));
  log(
    g,
    '人事',
    `${d.name}${cause}，心情${signed(Math.round(d.mood) - oldMood)}，忠诚${signed(Math.round(d.loyalty) - oldLoyalty)}。`,
  );
}

export function masterBreakthrough(g: GameState, master: Disciple) {
  for (const student of alive(g).filter((d) => d.masterId === master.id)) {
    change(g, student, 10, 4, `得知师父${master.name}突破`);
  }
}

export function monthlyRelations(g: GameState) {
  const ds = alive(g).filter((d) => !d.expedition);
  if (ds.length >= 2 && chance(g, 0.18)) {
    const a = pick(g, ds);
    const eligible = ds.filter(
      (d) => d !== a && !g.relations.some((r) => [r.a, r.b].includes(a.id) && [r.a, r.b].includes(d.id)),
    );
    if (eligible.length) {
      const b = pick(g, eligible);
      const traits = [...a.traits, ...b.traits];
      const kinds = [
        { kind: '同门挚友', weight: 6 + traits.filter((t) => t === '豪爽').length * 5 },
        { kind: '宿敌', weight: 3 + traits.filter((t) => t === '好胜').length * 5 },
        {
          kind: '情缘',
          weight:
            a.age >= 18 &&
            b.age >= 18 &&
            !g.relations.some((r) => r.kind === '情缘' && [r.a, r.b].some((id) => id === a.id || id === b.id))
              ? 2
              : 0,
        },
      ] as const;
      const { kind } = weighted(
        g,
        [...kinds].filter((k) => k.weight > 0),
        (x) => x.weight,
      );
      g.relations.push({ a: a.id, b: b.id, kind, value: 50 });
      log(g, '人事', `${a.name}与${b.name}结成${kind}。`);
    }
  }
  for (const r of g.relations) {
    if (r.kind !== '情缘') continue;
    const pair = ds.filter((d) => d.id === r.a || d.id === r.b);
    if (pair.length === 2) for (const d of pair) change(g, d, 0, 2, '与同门情缘相守');
  }
}

export function rivalTraining(g: GameState, trained: Set<string>) {
  for (const r of g.relations) {
    if (r.kind !== '宿敌' || !trained.has(r.a) || !trained.has(r.b)) continue;
    for (const d of alive(g).filter((d) => d.id === r.a || d.id === r.b)) change(g, d, -2, 0, '与宿敌同场练功');
  }
}

export function expeditionFriend(g: GameState, d: Disciple) {
  const region = d.expedition?.regionId;
  if (!region) return;
  for (const r of g.relations) {
    if (r.kind !== '同门挚友') continue;
    const id = r.a === d.id ? r.b : r.b === d.id ? r.a : undefined;
    const friend = g.disciples.find(
      (x) => x.id === id && x.alive && x.expedition?.regionId === region && x.injury < 65,
    );
    if (friend) return friend;
  }
}

export function displayedRelation(g: GameState, r: Relation, id: string) {
  const other = g.disciples.find((d) => d.id === (r.a === id ? r.b : r.a));
  return other ? `${r.kind === '师徒' ? (r.a === id ? '徒弟' : '师父') : r.kind} · ${other.name}（${r.value}）` : '';
}
