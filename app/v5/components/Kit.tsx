'use client';

import { useEffect, useRef, useState } from 'react';
import { items } from '../lib/kit';

/** twelve drawings; one at a time is inked in and drawn again */
export function Kit() {
  const [on, set] = useState(0);
  const root = useRef<HTMLUListElement>(null), hold = useRef(false);
  useEffect(() => {
    let id = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id);
      // 5 steps at a time walks through all twelve without going in reading order
      if (e.isIntersecting && !still) id = window.setInterval(() => { if (!hold.current) set((i) => (i + 5) % items.length); }, 2400);
    });
    io.observe(root.current!);
    return () => { clearInterval(id); io.disconnect(); };
  }, []);
  return (
    <ul className="v5-kit" ref={root} onPointerLeave={() => { hold.current = false; }}>
      {items.map((it, i) => (
        <li key={it.name} data-on={i === on || undefined} onPointerEnter={(e) => { if (e.pointerType === 'mouse') { hold.current = true; set(i); } }} onClick={() => set(i)}>
          <svg viewBox="-56 -56 112 112" role="img" aria-label={it.name}>
            {it.line && <path className="v5-ln" d={it.line} pathLength={1} />}
            {it.ink && <path className="v5-ik" d={it.ink} />}
          </svg>
        </li>
      ))}
    </ul>
  );
}
