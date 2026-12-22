/** One figure from the print, coloured by whichever inks are in scope. */
export function Motif({ id, className }: { id: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 280 280" aria-hidden="true" focusable="false">
      <use href={`/v4/motifs.svg#${id}`} />
    </svg>
  );
}
