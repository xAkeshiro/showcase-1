'use client';

import { useColorway, wear } from '../lib/colorway';
import { places } from '../lib/content';

/** Cuts the whole site from another place's cloth. */
export function Swatches() {
  const cw = useColorway();
  return (
    <div className="v4-swatches" role="group" aria-label="Colorway">
      {places.map((p) => (
        <button
          key={p.id}
          type="button"
          data-cw={p.id}
          aria-pressed={cw === p.id}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            void wear(p.id, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
          }}
        >
          <i aria-hidden="true" />
          {p.city}
        </button>
      ))}
    </div>
  );
}
