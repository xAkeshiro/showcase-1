'use client';

import { useEffect, useState } from 'react';
import { useColorway, wear } from '../lib/colorway';
import { places } from '../lib/content';
import { useCycle } from '../lib/useCycle';
import { CycleToggle } from './CycleToggle';
import { Motif } from './Motif';

/** Four bolts of cloth, one per home. The active one is rolled out. */
export function Places() {
  const [ref, c] = useCycle<HTMLElement>(places.length);
  const cw = useColorway();
  // the other three prints only load once this section is close
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return (
    <section id="places" ref={ref} className="v4-places" data-run={c.running || undefined} data-near={near || undefined}>
      <div className="v4-head">
        <h2>Four homes, four cloths</h2>
        <p>Same figures every time, with that place’s flower grown largest. Wear any of them and the whole site changes with you.</p>
        <CycleToggle auto={c.auto} toggle={c.toggle} what="the places" />
      </div>
      <ol className="v4-bolts" {...c.hold}>
        {places.map((p, i) => {
          const on = i === c.active;
          return (
            <li key={p.id} data-cw={p.id} data-on={on || undefined}>
              <button type="button" className="v4-bolt" aria-expanded={on} aria-controls={`bolt-${p.id}`} onClick={() => c.select(i)}>
                <span className="v4-bolt-name">{p.city}</span>
              </button>
              <div className="v4-bolt-card" id={`bolt-${p.id}`} inert={!on}>
                <Motif id={p.flower.motif} />
                <div>
                  <h3>{p.city}</h3>
                  <p className="v4-means">
                    {p.when}
                    {p.from}
                  </p>
                  <p>{p.body}</p>
                  <button
                    type="button"
                    className="v4-cta"
                    disabled={cw === p.id}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      void wear(p.id, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
                    }}
                  >
                    {cw === p.id ? `Wearing ${p.city}` : `Wear ${p.city}`}
                  </button>
                </div>
              </div>
              {on && c.auto && <i className="v4-bolt-thread" aria-hidden="true" onAnimationEnd={c.next} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
