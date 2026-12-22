import type { Turns } from '../lib/useTurns';

/** Four short bars: which item is showing, how long is left, and a pause. */
export function Steps({ turns, names, what }: { turns: Turns; names: string[]; what: string }) {
  return (
    <div className="v4-steps" data-paused={turns.paused || undefined}>
      <ol>
        {names.map((n, i) => (
          <li key={n}>
            <button type="button" onClick={() => turns.set(i)} aria-label={n} aria-current={i === turns.i || undefined}>
              {i === turns.i && <i key={turns.i} onAnimationEnd={turns.next} />}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="v4-pause" onClick={turns.toggle} aria-label={turns.paused ? `Play ${what}` : `Pause ${what}`}>
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
          {turns.paused ? <path d="M5 2 17 10 5 18Z" /> : <path d="M4 3h4v14H4ZM12 3h4v14h-4Z" />}
        </svg>
      </button>
    </div>
  );
}
