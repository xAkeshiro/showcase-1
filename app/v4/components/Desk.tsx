'use client';

import { desk, patches } from '../lib/content';
import { useCycle } from '../lib/useCycle';
import { CycleToggle } from './CycleToggle';
import { Motif } from './Motif';

export function Desk() {
  const [ref, c] = useCycle<HTMLElement>(patches.length);
  return (
    <section id="desk" ref={ref} className="v4-desk" data-run={c.running || undefined}>
      <div className="v4-desk-text">
        <h2>Four associations, one desk</h2>
        {desk.body.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <ul className="v4-output" aria-label="What the desk made">
          {desk.output.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
        <CycleToggle auto={c.auto} toggle={c.toggle} what="the associations" />
      </div>
      <ul className="v4-patches" {...c.hold}>
        {patches.map((p, i) => {
          const b = desk.brands.find((x) => x.code === p.code)!;
          const on = i === c.active;
          return (
            <li key={p.code} data-on={on || undefined}>
              <div className="v4-patch">
                <Motif id={p.motif} />
                <svg className="v4-stitch" viewBox="0 0 200 200" aria-hidden="true">
                  <circle cx="100" cy="100" r="92" pathLength="100" />
                  {on && c.auto && <circle className="v4-sew" cx="100" cy="100" r="92" pathLength="100" onAnimationEnd={c.next} />}
                </svg>
              </div>
              <h3>{b.state}</h3>
              <p>{b.name}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
