'use client';

import { HONOLULU, course } from '../lib/geo';
import { lived } from '../lib/content';
import { useTurns } from '../lib/useTurns';
import { Arrow } from './glyphs';
import { Steps } from './Steps';
import { Title } from './Title';

const R = 92 / 6600; // chart units per kilometre
const spots = lived.map((l) => {
  const { km, bearing } = course(HONOLULU, l);
  const a = (bearing * Math.PI) / 180;
  const away = km > 1;
  return { ...l, km: away ? Math.round(km) : 0, bearing: away ? bearing : 0, x: away ? +(Math.sin(a) * km * R).toFixed(2) : 0, y: away ? +(-Math.cos(a) * km * R).toFixed(2) : 0 };
});
const star = (r: number) => `M0-${r}Q${r * 0.12}-${r * 0.12} ${r} 0 ${r * 0.12} ${r * 0.12} 0 ${r}-${r * 0.12} ${r * 0.12}-${r} 0-${r * 0.12}-${r * 0.12} 0-${r}Z`;
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

/** Everywhere I've lived, by true distance and direction from Honolulu. */
export function Homes({ on }: { on: boolean }) {
  const turns = useTurns(spots.length);
  const p = spots[turns.i];
  return (
    <>
      <div className="v4-chart">
        <svg viewBox="-104 -104 208 208" role="img" aria-label="Chart of the four places by distance and direction from Honolulu">
          {[2000, 4000, 6000].map((km, i) => (
            <circle key={km} className="v4-ring" r={km * R} style={{ '--i': i } as React.CSSProperties} />
          ))}
          <g className="v4-ticks">
            {TICKS.map((a) => (
              <path key={a} d={a % 30 ? 'M0-98V-96' : 'M0-98V-93'} transform={`rotate(${a})`} />
            ))}
          </g>
          {spots.slice(1).map((s, i) => (
            <path key={s.city} className="v4-leg" d={`M0 0L${s.x} ${s.y}`} pathLength={1} data-on={turns.i === i + 1 || undefined} />
          ))}
          {spots.map((s, i) => (
            <path key={s.city} className="v4-spot" d={star(i === turns.i ? 9 : 5)} transform={`translate(${s.x} ${s.y})`} data-on={turns.i === i || undefined} />
          ))}
        </svg>
        <div className="v4-needle" style={{ '--b': `${p.bearing}deg` } as React.CSSProperties} data-off={!p.km || undefined}>
          <Arrow />
        </div>
      </div>
      <div className="v4-copy">
        <Title key={p.city} lines={[p.city.toUpperCase()]} />
        <p key={p.when} className="v4-line">
          <b>{p.when}</b>
          {p.km ? `, ${p.km.toLocaleString('en-US')} km from home. ` : '. '}
          {SHORT[p.city]}
        </p>
        {on && <Steps turns={turns} names={spots.map((s) => s.city)} what="places" />}
      </div>
    </>
  );
}

const SHORT: Record<string, string> = {
  Honolulu: 'Where everything on this chart is measured from.',
  Seattle: 'Two years running events and creative for four trade associations, on-site.',
  Tokyo: 'The same desk, seventeen hours ahead, in the language I grew up studying.',
  Sacramento: 'Home base now, with clients on both sides of the Pacific in reach.',
};
