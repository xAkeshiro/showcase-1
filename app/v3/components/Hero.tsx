'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { site } from '../lib/content';
import { Barcode } from './Barcode';
import { VIEW, mountEmblem, type EmblemHandle } from './emblem';
import { LocalTime } from './LocalTime';
import { introPlayed, report, subscribeReady } from './ready';

const pct = (n: number) => `${n * 100}%`;

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLImageElement>(null);
  const fore = useRef<HTMLImageElement>(null);
  const lit = useSyncExternalStore(subscribeReady, introPlayed, () => false);
  const [state, setState] = useState<'wait' | 'live' | 'still'>('wait');

  useEffect(() => {
    const el = root.current;
    const host = canvas.current;
    if (!el || !host) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let emblem: EmblemHandle | null = null;
    let dead = false;
    let visible = true;

    back.current?.decode().catch(() => {}).finally(() => report('backdrop'));
    fore.current?.decode().catch(() => {}).finally(() => report('foreground'));
    mountEmblem(host, reduce)
      .then((h) => {
        if (dead) return h.dispose();
        emblem = h;
        h.run(visible && !document.hidden);
        setState('live');
      })
      .catch(() => !dead && setState('still'))
      .finally(() => report('emblem'));

    // layers follow the pointer; written straight to CSS variables
    const aim = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;
    const step = () => {
      cur.x += (aim.x - cur.x) * 0.06;
      cur.y += (aim.y - cur.y) * 0.06;
      el.style.setProperty('--mx', cur.x.toFixed(4));
      el.style.setProperty('--my', cur.y.toFixed(4));
      raf = Math.abs(aim.x - cur.x) + Math.abs(aim.y - cur.y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !visible || reduce) return;
      aim.x = (e.clientX / innerWidth) * 2 - 1;
      aim.y = (e.clientY / innerHeight) * 2 - 1;
      emblem?.point(aim.x, aim.y);
      if (!raf) raf = requestAnimationFrame(step);
    };
    // the hero is pinned while the page slides over it, so "visible" is a scroll question
    const vis = () => emblem?.run(visible && !document.hidden);
    const scroll = () => {
      const p = Math.min(scrollY / el.offsetHeight, 1);
      if (p < 1 !== visible) {
        visible = p < 1;
        el.style.visibility = visible ? '' : 'hidden';
        vis();
      }
      if (!visible || reduce) return;
      el.style.setProperty('--sy', p.toFixed(4));
      emblem?.scroll(p);
    };
    scroll();
    addEventListener('pointermove', move, { passive: true });
    addEventListener('scroll', scroll, { passive: true });
    document.addEventListener('visibilitychange', vis);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('scroll', scroll);
      document.removeEventListener('visibilitychange', vis);
      emblem?.dispose();
    };
  }, []);

  return (
    <section ref={root} className="v3-hero" data-tone="sky" data-state={state} data-lit={lit || undefined}>
      <div className="v3-stage" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- layers must stay pixel-registered */}
        <img ref={back} className="v3-l-back" src={state === 'still' ? '/v3/full.webp' : '/v3/back.webp'} alt="" fetchPriority="high" />
        <div className="v3-fog v3-fog-a" />
        <div className="v3-fog v3-fog-b" />
      </div>
      <h1 className="v3-name">
        <span>Eden</span> <span>Redona</span>
      </h1>
      <div className="v3-stage" aria-hidden="true">
        <div
          ref={canvas}
          className="v3-l-live"
          style={{ left: pct(VIEW.x), top: pct(VIEW.y), width: pct(VIEW.w), height: pct(VIEW.h) }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- see above */}
        <img ref={fore} className="v3-l-fore" src="/v3/fore.webp" alt="" />
      </div>
      <div className="v3-hero-foot">
        <div className="v3-hero-say">
          <p>{site.intro}</p>
          <div className="v3-acts">
            <a className="v3-btn" href="#work">
              See the work
            </a>
            <a className="v3-link" href="#contact">
              Open for freelance
            </a>
          </div>
        </div>
        <div className="v3-hero-now">
          <p>
            {site.location}
            <br />
            <LocalTime /> local time
          </p>
          <Barcode text="KUROSEI.STUDIO" className="v3-barcode" />
        </div>
      </div>
    </section>
  );
}
