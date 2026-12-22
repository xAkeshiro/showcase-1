'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { figureOf, projects } from '../lib/content';
import { useCycle } from '../lib/useCycle';
import { CycleToggle } from './CycleToggle';
import { Motif } from './Motif';

/** Chest pockets, cut so the print runs straight across them. */
export function Work() {
  const [ref, c] = useCycle<HTMLElement>(projects.length);
  const cloth = useRef<HTMLDivElement>(null);
  const p = projects[c.active];

  // matching the print: each pocket shows the piece of cloth it covers
  useEffect(() => {
    const el = cloth.current;
    if (!el) return;
    const match = () => {
      const o = el.getBoundingClientRect();
      for (const f of el.querySelectorAll<HTMLElement>('.v4-pocket-front')) {
        const r = f.getBoundingClientRect();
        f.style.backgroundPosition = `${o.left - r.left}px ${o.top - r.top}px`;
      }
    };
    match();
    const ro = new ResizeObserver(match);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <section id="work" ref={ref} className="v4-work" data-run={c.running || undefined}>
      <div className="v4-work-cloth" ref={cloth} {...c.hold}>
        <h2 className="v4-strip">
          <span>What’s in my pockets</span>
        </h2>
        <ul className="v4-pockets">
          {projects.map((q, i) => (
            <li key={q.slug} data-on={i === c.active || undefined}>
              <Link href={`/v4/work/${q.slug}`} onPointerEnter={(e) => e.pointerType === 'mouse' && c.show(i)} onFocus={() => c.show(i)}>
                <span className="v4-card" data-cw={q.slug}>
                  <b>{q.title}</b>
                  <Motif id={figureOf(q.slug).motif} />
                </span>
                <span className="v4-pocket-front">
                  <svg viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M8 6H292V262L262 292H38L8 262Z" />
                    <path d="M8 46H292" />
                  </svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="v4-hem">
        <div className="v4-hem-text" key={p.slug}>
          <h3>{p.title}</h3>
          <p className="v4-means">
            {p.kind}, {p.years}
          </p>
          <p>{p.summary}</p>
        </div>
        <div className="v4-hem-side">
          <dl key={p.slug}>
            {p.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
          <div className="v4-hem-foot">
            <Link className="v4-cta" href={`/v4/work/${p.slug}`}>
              Open {p.title}
            </Link>
            <CycleToggle auto={c.auto} toggle={c.toggle} what="the projects" />
          </div>
        </div>
        {c.auto && <i key={c.active} className="v4-hem-thread" aria-hidden="true" onAnimationEnd={c.next} />}
      </div>
    </section>
  );
}
