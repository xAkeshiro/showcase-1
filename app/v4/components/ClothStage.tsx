'use client';

import { useEffect, useRef } from 'react';
import { current, onDye } from '../lib/colorway';
import type { ClothHandle } from '../lib/cloth';
import type { Cloth } from '../lib/inks';

let printedOnce = false;

/**
 * A stretch of moving cloth with a woven label on it. The label is real DOM;
 * once the cloth is live its woven copy takes over and the DOM one goes
 * transparent, so it still reads, selects and scales as text.
 */
export function ClothStage({
  print,
  label,
  className = '',
  children,
}: {
  /** a fixed print; leave out to follow the site's colorway */
  print?: Cloth;
  label: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  const frame = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const f = frame.current;
    const c = canvas.current;
    const l = tag.current;
    if (!f || !c || !l) return;
    const ctl = new AbortController();
    let handle: ClothHandle | null = null;
    const giveUp = () => document.querySelector<HTMLElement>('.v4')?.removeAttribute('data-gl');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    import('../lib/cloth')
      .then((m) =>
        m.hang(
          { canvas: c, frame: f, label: l },
          { print: print ?? current(), still, intro: !printedOnce, live: () => f.setAttribute('data-cloth', 'live') },
          ctl.signal,
        ),
      )
      .then((h) => {
        if (ctl.signal.aborted) return h?.destroy();
        if (!h) return giveUp();
        handle = h;
        printedOnce = true;
      })
      .catch(() => ctl.signal.aborted || giveUp());
    const off = print ? undefined : onDye((d) => handle?.dye(d.place, d.x, d.y));
    return () => {
      ctl.abort();
      off?.();
      handle?.destroy();
    };
  }, [print]);

  return (
    <section ref={frame} className={`v4-stage ${className}`}>
      <canvas ref={canvas} className="v4-canvas" aria-hidden="true" />
      <div ref={tag} className="v4-label">
        {label}
      </div>
      {children}
    </section>
  );
}
