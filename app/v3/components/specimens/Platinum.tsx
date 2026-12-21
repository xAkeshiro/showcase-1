'use client';

import { useEffect, useRef } from 'react';

/** The real member badge. The light on the metal follows the pointer. */
export function Platinum({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cur = { x: 0, y: 0 };
    let aim: { x: number; y: number } | null = null;
    let raf = 0;
    let seen = false;
    const step = (now: number) => {
      const to = aim ?? { x: Math.sin(now / 2600) * 0.62, y: Math.sin(now / 3700) * 0.4 };
      cur.x += (to.x - cur.x) * 0.07;
      cur.y += (to.y - cur.y) * 0.07;
      el.style.setProperty('--x', cur.x.toFixed(4));
      el.style.setProperty('--y', cur.y.toFixed(4));
      raf = requestAnimationFrame(step);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      if (active && seen) raf = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      aim = { x: ((e.clientX - b.left) / b.width) * 2 - 1, y: ((e.clientY - b.top) / b.height) * 2 - 1 };
    };
    const leave = () => (aim = null);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    io.observe(el);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [active]);

  return (
    <div ref={ref} className="v3-sp-badge">
      <div className="v3-badge">
        {/* eslint-disable-next-line @next/next/no-img-element -- also used as the mask for the light */}
        <img src="/v3/badge.webp" alt="Platinum Safety member badge: a metallic shield with blue stars" width={815} height={834} loading="lazy" />
        <span aria-hidden="true" />
      </div>
    </div>
  );
}
