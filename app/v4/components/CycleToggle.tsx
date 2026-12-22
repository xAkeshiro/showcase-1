/** Every section that moves by itself gets one of these. */
export function CycleToggle({ auto, toggle, what }: { auto: boolean; toggle: () => void; what: string }) {
  return (
    <button type="button" className="v4-toggle" onClick={toggle}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={auto ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M4 2.500l9 5.500-9 5.500z'} />
      </svg>
      {auto ? 'Pause' : 'Play'}
      <span className="v4-sr"> {what}</span>
    </button>
  );
}
