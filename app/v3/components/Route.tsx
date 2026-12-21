'use client';

import { MAP, legs, stops } from '../lib/journey';
import { CycleToggle } from './CycleToggle';
import { Reveal } from './Reveal';
import { useCycle } from './useCycle';

const km = new Intl.NumberFormat('en-US');

export function Route() {
  const [ref, c] = useCycle(stops.length);
  const s = stops[c.active];
  return (
    <section id="route" className="v3-sec v3-route" data-tone="ink">
      <Reveal className="v3-title">
        <h2>Route</h2>
        <span lang="ja" className="v3-ja" aria-hidden="true">
          航路
        </span>
      </Reveal>
      <div ref={ref} data-running={c.running || undefined}>
        <div className="v3-map" style={{ '--fx': s.x / MAP.width, '--fy': s.y / MAP.height } as React.CSSProperties}>
          <div className="v3-map-in">
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
            <img src="/v3/pacific.svg" alt="Map of the North Pacific" width={MAP.width} height={MAP.height} loading="lazy" />
            <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} aria-hidden="true">
              {legs.map((l, i) => (
                <path key={l.km} d={l.d} pathLength={1} data-state={i === c.active - 1 ? 'now' : i < c.active ? 'done' : undefined} />
              ))}
              {stops.map((p, i) => (
                <g key={p.id} transform={`translate(${p.x} ${p.y})`} data-on={i === c.active || undefined}>
                  <rect x={-5} y={-5} width={10} height={10} />
                  <rect className="v3-ping" x={-15} y={-15} width={30} height={30} />
                </g>
              ))}
            </svg>
            <div className="v3-map-name" key={s.id} style={{ left: `${(s.x / MAP.width) * 100}%`, top: `${(s.y / MAP.height) * 100}%` }} data-side={s.x > 1250 ? 'l' : 'r'} aria-hidden="true">
              <span lang="ja" className="v3-ja">
                {s.ja}
              </span>
            </div>
          </div>
        </div>
        <ol className="v3-stops">
          {stops.map((p, i) => (
            <li key={p.id} data-on={i === c.active || undefined}>
              <button type="button" onClick={() => c.select(i)} aria-current={i === c.active || undefined}>
                <b>{p.city}</b>
                <small>{p.when}</small>
              </button>
              <i className="v3-bar" onAnimationEnd={c.next} />
              <div className="v3-stop-body">
                <div>
                  <h3>{p.tag}</h3>
                  <p>{p.body}</p>
                  {i > 0 && (
                    <p className="v3-num">
                      {km.format(legs[i - 1].km)} km from {stops[i - 1].city}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <CycleToggle auto={c.auto} toggle={c.toggle} what="the route" />
      </div>
    </section>
  );
}
