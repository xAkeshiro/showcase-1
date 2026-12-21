'use client';

import { useEffect, useState } from 'react';
import { site } from '../lib/content';

export function CopyEmail() {
  const [state, setState] = useState<'idle' | 'done' | 'fail'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const id = setTimeout(() => setState('idle'), 2200);
    return () => clearTimeout(id);
  }, [state]);
  return (
    <button
      type="button"
      className="v3-btn"
      onClick={() =>
        navigator.clipboard.writeText(site.email).then(
          () => setState('done'),
          () => setState('fail'),
        )
      }
    >
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'fail' ? 'Select it above to copy' : 'Copy address'}</span>
    </button>
  );
}
