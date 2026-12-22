'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Walks through items one by one. The active item's stitching is a CSS
 * animation whose `animationend` advances the cycle, so what you see is the
 * timer. It waits while hovered, focused or off screen, and stops for good
 * once someone chooses an item.
 */
export function useCycle<T extends HTMLElement = HTMLDivElement>(count: number) {
  const ref = useRef<T>(null);
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '-25% 0px -25% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const next = useCallback(() => setActive((i) => (i + 1) % count), [count]);
  const show = useCallback((i: number) => setActive(i), []);
  const select = useCallback((i: number) => {
    setActive(i);
    setAuto(false);
  }, []);

  return [
    ref,
    {
      active,
      auto,
      running: auto && seen && !held,
      next,
      show,
      select,
      toggle: () => setAuto((a) => !a),
      hold: {
        onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && setHeld(true),
        onPointerLeave: () => setHeld(false),
        onFocus: (e: React.FocusEvent) => (e.target as HTMLElement).matches(':focus-visible') && setHeld(true),
        onBlur: () => setHeld(false),
      },
    },
  ] as const;
}
