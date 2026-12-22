'use client';

import Link from 'next/link';
import { key } from '../lib/content';
import { useCycle } from '../lib/useCycle';
import { CycleToggle } from './CycleToggle';
import { Motif } from './Motif';

export function Key() {
  const [ref, c] = useCycle<HTMLElement>(key.length);
  const k = key[c.active];
  return (
    <section id="print" ref={ref} className="v4-key" data-run={c.running || undefined}>
      <div className="v4-key-head">
        <h2>The flowers are places I’ve lived. Everything between them is something I made.</h2>
        <CycleToggle auto={c.auto} toggle={c.toggle} what="the key to the print" />
      </div>
      <div className="v4-key-body" {...c.hold}>
        <div className="v4-key-now" data-cw={k.cloth}>
          <div className="v4-key-plate">
            <Motif key={k.motif} id={k.motif} />
          </div>
          <div className="v4-key-text" key={k.name}>
            <h3>{k.name}</h3>
            <p className="v4-means">{k.means}</p>
            <p>{k.note}</p>
            {k.href.startsWith('/') ? (
              <Link className="v4-link" href={k.href}>
                {k.go}
              </Link>
            ) : (
              <a className="v4-link" href={k.href}>
                {k.go}
              </a>
            )}
          </div>
        </div>
        <ul className="v4-key-grid">
          {key.map((f, i) => (
            <li key={f.motif}>
              <button type="button" data-cw={f.cloth} aria-pressed={i === c.active} onClick={() => c.select(i)}>
                <Motif id={f.motif} />
                <span className="v4-sr">{f.name}</span>
                <svg className="v4-stitch" aria-hidden="true">
                  <rect x="5" y="5" width="calc(100% - 10px)" height="calc(100% - 10px)" pathLength="100" />
                  {i === c.active && c.auto && (
                    <rect className="v4-sew" x="5" y="5" width="calc(100% - 10px)" height="calc(100% - 10px)" pathLength="100" onAnimationEnd={c.next} />
                  )}
                </svg>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
