export function CycleToggle({ auto, toggle, what }: { auto: boolean; toggle: () => void; what: string }) {
  return (
    <button type="button" className="v3-toggle" onClick={toggle} aria-label={`${auto ? 'Pause' : 'Play'} ${what}`}>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d={auto ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2 1l9 5-9 5z'} fill="currentColor" />
      </svg>
      {auto ? 'Pause' : 'Play'}
    </button>
  );
}
