'use client';

import { desk } from '../lib/content';
import { CycleToggle } from './CycleToggle';
import { Reveal } from './Reveal';
import { useCycle } from './useCycle';

export function Desk() {
  const [ref, c] = useCycle(desk.brands.length);
  return (
    <section id="desk" className="v3-sec v3-desk" data-tone="pale">
      <Reveal className="v3-desk-say">
        <h2>
          Four brands.
          <br />
          One desk.
        </h2>
        {desk.body.map((b) => (
          <p key={b}>{b}</p>
        ))}
      </Reveal>
      <div ref={ref} className="v3-slabs" data-running={c.running || undefined} {...c.hold}>
        {desk.brands.map((b, i) => (
          <button key={b.code} type="button" data-on={i === c.active || undefined} aria-pressed={i === c.active} onClick={() => c.select(i)}>
            <b>{b.code}</b>
            <span>{b.state}</span>
            <small>{b.name}</small>
            <i className="v3-bar" onAnimationEnd={c.next} />
          </button>
        ))}
      </div>
      <Reveal className="v3-desk-foot">
        <ul className="v3-output" aria-label="What the desk produced">
          {desk.output.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
        <CycleToggle auto={c.auto} toggle={c.toggle} what="the brand cycle" />
      </Reveal>
    </section>
  );
}
