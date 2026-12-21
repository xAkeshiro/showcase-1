'use client';

import { useSyncExternalStore } from 'react';
import { site } from '../lib/content';

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: site.timeZone,
  hour: '2-digit',
  minute: '2-digit',
});
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 5000);
  return () => clearInterval(id);
};

/** The real time where Eden is. */
export function LocalTime() {
  const t = useSyncExternalStore(
    subscribe,
    () => fmt.format(new Date()),
    () => '--:--',
  );
  return <time className="v3-num">{t}</time>;
}
