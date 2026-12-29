'use client';

import { useEffect, useRef } from 'react';
import { Arrow } from '../../v4/components/glyphs';

/** the way from one city to the next: the arrow goes as far as you have scrolled */
export function Leg({ from, to, km }: { from: string; to: string; km: number }) {
  const ref = useRef<HTMLDivElement>(null), n = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const draw = () => {
      raf = 0;
      if (!n.current) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > innerHeight + 80) return;
      const p = still ? 1 : Math.min(Math.max((innerHeight * 0.96 - r.top) / (innerHeight * 0.6), 0), 1);
      el.style.setProperty('--p', p.toFixed(4));
      n.current.textContent = Math.round(km * p).toLocaleString('en-US');
    };
    const go = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    addEventListener('scroll', go, { passive: true });
    addEventListener('resize', go);
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', go); removeEventListener('resize', go); };
  }, [km]);
  return (
    <div className="v5-leg" ref={ref} role="img" aria-label={`${from} to ${to}, ${km.toLocaleString('en-US')} kilometres`}>
      <span>{from}</span>
      <i><b /><Arrow /></i>
      <span>{to}</span>
      <em><span ref={n}>{km.toLocaleString('en-US')}</span> km</em>
    </div>
  );
}
