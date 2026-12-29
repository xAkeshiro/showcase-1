'use client';

import { useState } from 'react';
import { sacramento, screens } from '../lib/content';
import { setScreen } from '../lib/press';
import { Figure } from './Figure';

/** the last figure also decides what every figure on the page is printed with */
export function Bridge() {
  const [i, set] = useState(0);
  return (
    <Figure id="sacramento" className="v5-wide" label={sacramento.label} alt="Sacramento’s Tower Bridge over a river, with the Sierra Nevada behind it">
      <p className="v5-hint">{sacramento.hint}</p>
      <div className="v5-tabs">
        {screens.map((s, k) => (
          <button key={s} type="button" aria-pressed={k === i} onClick={() => { set(k); setScreen(k); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              {k === 0 ? <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" /> : k === 1 ? <circle cx="12" cy="12" r="9" /> : k === 2 ? <path d="M2 5h20v3H2ZM2 11h20v5H2ZM2 19h20v2H2Z" /> : <path d="M4 4h16v16H4Z" />}
            </svg>
            {s}
          </button>
        ))}
      </div>
    </Figure>
  );
}
