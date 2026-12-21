'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Walks through `count` items one by one. The active item's progress bar is a
 * CSS animation and its `animationend` advances the cycle, so the bar and the
 * timer can never drift apart and pausing the bar pauses the cycle.
 * It holds while hovered or off screen, and choosing an item stops it.
 */
export function useCycle(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const next = useCallback(() => setActive((i) => (i + 1) % count), [count]);
  const select = useCallback((i: number) => {
    setActive(i);
    setAuto(false);
  }, []);

  const cycle = {
    active,
    auto,
    seen,
    running: auto && seen && !held,
    next,
    select,
    toggle: () => setAuto((a) => !a),
    hold: {
      onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && setHeld(true),
      onPointerLeave: () => setHeld(false),
    },
  };
  return [ref, cycle] as const;
}
