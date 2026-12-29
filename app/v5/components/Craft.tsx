'use client';

import { craft } from '../lib/content';
import { useTurns } from '../lib/useTurns';
import { Figure } from './Figure';
import { useSeen } from './Heading';

/** one star, drawn, laid out and modelled. It goes round by itself until you pick */
export function Craft() {
  const turns = useTurns(craft.stages.length);
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref}>
      <Figure id="craft" className="v5-wide" value={turns.i} label={craft.label} alt="A four-point star, first drawn with the pen tool, then placed in a screen layout, then as a solid 3D model">
        <div className="v5-tabs" data-paused={turns.paused || !seen || undefined}>
          {craft.stages.map((s, i) => (
            <button key={s} type="button" aria-pressed={i === turns.i} onClick={() => turns.set(i)}>
              <small>{i + 1}</small>{s}
              {i === turns.i && <i key={turns.i} onAnimationEnd={turns.next} />}
            </button>
          ))}
          <button type="button" className="v5-pause" onClick={turns.toggle} aria-label={turns.paused ? 'Play' : 'Pause'}>
            <svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">{turns.paused ? <path d="M5 2 17 10 5 18Z" /> : <path d="M4 3h4v14H4ZM12 3h4v14h-4Z" />}</svg>
          </button>
        </div>
      </Figure>
    </div>
  );
}
