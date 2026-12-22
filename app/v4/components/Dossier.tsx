'use client';

import { useEffect, useRef } from 'react';
import type { Project } from '../../v3/lib/content';

/** The full story of one project, over the map, beside its mark. */
export function Dossier({ project: p, on, close }: { project: Project; on: boolean; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    ref.current?.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, [on]);
  return (
    <div className="v4-dossier" data-on={on || undefined} inert={!on}>
      <div className="v4-sheet" ref={ref} tabIndex={-1} role="dialog" aria-label={p.title}>
        <p className="v4-meta">
          {p.kind}, {p.years}
        </p>
        <p className="v4-lead">{p.lead}</p>
        <dl className="v4-facts">
          {p.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
        {p.sections.map((s) => (
          <section key={s.title}>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </section>
        ))}
        <p className="v4-made">Made with {p.stack.join(', ')}.</p>
        {p.live && (
          <a className="v4-btn" href={p.live.href} target="_blank" rel="noreferrer">
            Visit {p.live.label}
          </a>
        )}
      </div>
      <button type="button" className="v4-close" onClick={close}>
        Back to the map
      </button>
    </div>
  );
}
