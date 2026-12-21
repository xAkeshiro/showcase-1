'use client';

import Link from 'next/link';
import { projects } from '../lib/content';
import { CycleToggle } from './CycleToggle';
import { Reveal } from './Reveal';
import { specimens } from './specimens';
import { useCycle } from './useCycle';

export function Work() {
  const [ref, c] = useCycle(projects.length);
  return (
    <section id="work" className="v3-sec v3-work" data-tone="ash">
      <div ref={ref} className="v3-work-body" data-running={c.running || undefined}>
        <div className="v3-screen" {...c.hold}>
          {projects.map((p, i) => {
            const Specimen = specimens[p.slug];
            const on = i === c.active;
            return (
              <div key={p.slug} className="v3-screen-item" data-on={on || undefined} inert={!on}>
                <Specimen active={on} />
              </div>
            );
          })}
        </div>
        <div className="v3-work-side">
          <Reveal className="v3-title">
            <h2>Work</h2>
            <span lang="ja" className="v3-ja" aria-hidden="true">
              作品
            </span>
          </Reveal>
          <ol className="v3-list">
            {projects.map((p, i) => (
              <li key={p.slug} data-on={i === c.active || undefined}>
                <button type="button" onClick={() => c.select(i)} aria-current={i === c.active || undefined}>
                  <span>{p.title}</span>
                  <small>{p.tag}</small>
                </button>
                <i className="v3-bar" onAnimationEnd={c.next} />
              </li>
            ))}
          </ol>
          <div className="v3-stack">
            {projects.map((p, i) => (
              <div key={p.slug} data-on={i === c.active || undefined} inert={i !== c.active}>
                <p>{p.summary}</p>
                <Link className="v3-btn" href={`/v3/work/${p.slug}`}>
                  Open {p.title}
                </Link>
              </div>
            ))}
          </div>
        </div>
        <div className="v3-screen-foot">
          <p>{projects[c.active].hint}</p>
          <CycleToggle auto={c.auto} toggle={c.toggle} what="the project cycle" />
        </div>
      </div>
    </section>
  );
}
