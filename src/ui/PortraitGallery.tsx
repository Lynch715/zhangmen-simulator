import { useState } from 'react';
import { REALMS } from '../data/core';
import { FEMALE_CHARS, MALE_CHARS, SURNAMES } from '../data/names';
import { portraitRoll } from '../engine/portrait';
import type { Alignment, Disciple, Rank } from '../engine/types';
import { Portrait } from './Portrait';
import { ThemeSetting } from './ThemeSetting';

type Cohort = { age: [number, number]; rank: Rank; realm: number; injury?: number; deceased?: boolean };
const COHORTS: Cohort[] = [
  { age: [14, 16], rank: '外门', realm: 0 },
  { age: [17, 19], rank: '内门', realm: 1 },
  { age: [20, 24], rank: '外门', realm: 1, injury: 45 },
  { age: [23, 29], rank: '亲传', realm: 2 },
  { age: [28, 35], rank: '内门', realm: 2, injury: 74 },
  { age: [33, 39], rank: '掌门', realm: 3 },
  { age: [40, 48], rank: '亲传', realm: 4 },
  { age: [42, 49], rank: '长老', realm: 3, deceased: true },
  { age: [50, 57], rank: '长老', realm: 4 },
  { age: [58, 64], rank: '掌门', realm: 5, injury: 53 },
  { age: [65, 78], rank: '长老', realm: 5 },
  { age: [71, 89], rank: '掌门', realm: 6, deceased: true },
];
const ALIGNMENTS: Alignment[] = ['正', '中', '邪'];
const DEFAULT_SEED = 15390;

function readSeed() {
  const raw = new URLSearchParams(location.search).get('seed');
  return raw && /^\d{1,10}$/.test(raw) ? Number(raw) >>> 0 : DEFAULT_SEED;
}

function specimens(seed: number) {
  return COHORTS.flatMap((cohort, group) =>
    (['男', '女'] as const).map((gender, index) => {
      const id = `portrait-${seed}-${group}-${index}`;
      const roll = (key: string) => portraitRoll(id + ':' + key);
      const number = (key: string, min: number, max: number) => min + Math.floor(roll(key) * (max - min + 1));
      const pick = (key: string, pool: string[]) => pool[number(key, 0, pool.length - 1)];
      const names = gender === '男' ? MALE_CHARS : FEMALE_CHARS;
      const d: Disciple = {
        id,
        name: pick('surname', SURNAMES) + pick('first', names) + pick('second', names),
        gender,
        age: number('age', ...cohort.age),
        lifespan: 100,
        attrs: {
          bili: number('bili', 28, 85),
          shenfa: number('shenfa', 28, 85),
          wuxing: number('wuxing', 28, 85),
          gengu: 50,
          xinxing: 50,
          fuyuan: 50,
        },
        traits: [],
        rank: cohort.rank,
        realm: cohort.realm,
        injury: cohort.injury ?? 0,
        alive: !cohort.deceased,
        cultivation: 0,
        neili: 0,
        stamina: 100,
        mood: 70,
        loyalty: 70,
        fame: 0,
        wins: 0,
        losses: 0,
        skills: [],
        task: { kind: '修炼' },
        joinedTurn: 0,
        bottleneck: 0,
        btBoost: 0,
        history: [],
      };
      return { d, alignment: ALIGNMENTS[(group + index) % ALIGNMENTS.length], order: roll('order') };
    }),
  ).sort((a, b) => a.order - b.order);
}

const referenceDisciple: Disciple = {
  ...specimens(DEFAULT_SEED)[0].d,
  id: 'gongbi-life-3',
  name: '沈清岚',
  gender: '女',
  rank: '亲传',
  realm: 2,
  injury: 0,
  alive: true,
};
const ageExamples = [18, 45, 70].map((age) => ({ ...referenceDisciple, age }));
const genderExamples = (['男', '女'] as const).map((gender) => ({
  ...referenceDisciple,
  id: 'gongbi-pair',
  name: gender === '男' ? '男像' : '女像',
  gender,
  age: 23,
}));
const expressionExamples = [...genderExamples, { ...genderExamples[0], name: '阴狠男像', traits: ['阴狠'] }];

export function PortraitGallery() {
  const [seed, setSeed] = useState(readSeed);
  const samples = specimens(seed);
  const avatars = [
    ...expressionExamples,
    ageExamples[2],
    samples.find(({ d }) => d.injury >= 70)!.d,
    samples.find(({ d }) => !d.alive)!.d,
  ];
  return (
    <main className="portrait-gallery">
      <header className="portrait-gallery-header">
        <div>
          <h1>工笔立绘样张</h1>
          <p className="dim">
            24 名弟子 · 样张种子 <span className="digits">{seed}</span>
          </p>
        </div>
        <div className="row portrait-gallery-tools">
          <ThemeSetting />
          <button
            className="primary"
            onClick={() => {
              const next = crypto.getRandomValues(new Uint32Array(1))[0];
              const url = new URL(location.href);
              url.searchParams.set('seed', String(next));
              history.replaceState(history.state, '', url);
              setSeed(next);
            }}
          >
            换一批
          </button>
          <a href={import.meta.env.BASE_URL}>返回游戏</a>
        </div>
      </header>

      <div className="portrait-comparisons">
        <section aria-labelledby="portrait-ages">
          <h2 className="title-slip" id="portrait-ages">
            同人对比
          </h2>
          <div className="portrait-comparison-row">
            {ageExamples.map((d) => (
              <figure key={d.age}>
                <Portrait disciple={d} size="drawer" alignment="正" />
                <figcaption className="meta dim">{d.age} 岁</figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section aria-labelledby="portrait-genders">
          <h2 className="title-slip" id="portrait-genders">
            男女对照
          </h2>
          <div className="portrait-comparison-row">
            {expressionExamples.map((d) => (
              <figure key={d.name}>
                <Portrait disciple={d} size="drawer" alignment="正" />
                <figcaption className="meta dim">
                  {d.gender} · {d.traits.includes('阴狠') ? '阴狠' : '23 岁'}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
        <section aria-labelledby="portrait-avatars">
          <h2 className="title-slip" id="portrait-avatars">
            40 px 名单头像
          </h2>
          <div className="portrait-avatar-row">
            {avatars.map((d) => (
              <Portrait key={`${d.id}-${d.gender}-${d.age}`} disciple={d} size="avatar" />
            ))}
          </div>
        </section>
      </div>

      <h2 className="title-slip" id="portrait-samples">
        随机样张
      </h2>
      <ul className="portrait-gallery-grid" aria-labelledby="portrait-samples">
        {samples.map(({ d, alignment }) => {
          const condition = !d.alive ? '已故' : d.injury >= 70 ? '重伤' : d.injury >= 40 ? '负伤' : '';
          return (
            <li key={d.id}>
              <figure className="portrait-sample">
                <Portrait disciple={d} size="drawer" alignment={alignment} />
                <figcaption>
                  <h3>{d.name}</h3>
                  <div className="meta dim">
                    {d.gender} · {d.age} 岁 · {d.rank}
                  </div>
                  <div className="row meta portrait-sample-state">
                    <span className="dim">
                      {REALMS[d.realm].name} · {alignment === '中' ? '中立' : `${alignment}派`}
                    </span>
                    {condition && <span className={!d.alive ? 'tag' : 'tag ochre'}>{condition}</span>}
                  </div>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
