/**
 * A title cut once at 45 degrees. The halves arrive along the cut from
 * opposite sides. Assistive tech gets the plain words.
 */
export function Title({ lines, as: Tag = 'h2', cuts = [62, 38] }: { lines: string[]; as?: 'h1' | 'h2'; cuts?: number[] }) {
  const len = Math.max(...lines.map((l) => l.length));
  return (
    <Tag className="v4-title" style={{ '--len': len } as React.CSSProperties}>
      <span className="v4-sr">{lines.join(' ')}</span>
      {lines.map((l, i) => (
        <span key={l + i} aria-hidden="true" className="v4-cut" data-t={l} style={{ '--c': `${cuts[i % cuts.length]}%`, '--i': i } as React.CSSProperties}>
          <i>{l}</i>
        </span>
      ))}
    </Tag>
  );
}
