'use client';

import { useState } from 'react';

/**
 * Steps through n items. The page's own progress bar is the clock: when its
 * CSS animation ends, next() runs, so pausing the bar pauses everything.
 */
export function useTurns(n: number) {
  const [i, set] = useState(0);
  const [paused, setPaused] = useState(false);
  return {
    i,
    set,
    paused,
    toggle: () => setPaused((p) => !p),
    next: () => set((v) => (v + 1) % n),
  };
}
export type Turns = ReturnType<typeof useTurns>;
