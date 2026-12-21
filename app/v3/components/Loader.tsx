'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { ASSETS, introPlayed, introStored, markIntro, readyCount, report, subscribeReady } from './ready';
import { Star } from './Star';

const MIN = 1500;
const MAX = 3600;

/** Counts real assets, then swipes away to the left. */
export function Loader() {
  const [gone, setGone] = useState(introPlayed);
  const count = useSyncExternalStore(subscribeReady, readyCount, () => 0);
  const out = useSyncExternalStore(subscribeReady, introPlayed, () => false);

  useEffect(() => {
    document.fonts.ready.then(() => report('type'));
    if (introPlayed()) return;
    if (introStored()) return markIntro();
    const t0 = performance.now();
    let id = window.setTimeout(markIntro, MAX);
    const check = () => {
      if (readyCount() < ASSETS.length || introPlayed()) return;
      clearTimeout(id);
      id = window.setTimeout(markIntro, Math.max(0, MIN - (performance.now() - t0)));
    };
    const un = subscribeReady(check);
    check();
    return () => {
      un();
      clearTimeout(id);
    };
  }, []);

  if (gone) return null;
  return (
    <div
      className="v3-load"
      data-out={out || undefined}
      role="status"
      aria-label="Loading"
      onTransitionEnd={(e) => e.target === e.currentTarget && setGone(true)}
    >
      <div className="v3-load-mark" aria-hidden="true">
        <i />
        <i />
        <Star />
      </div>
      <div className="v3-load-foot" aria-hidden="true">
        <span>Eden Redona</span>
        <b style={{ transform: `scaleX(${count / ASSETS.length})` }} />
      </div>
    </div>
  );
}
