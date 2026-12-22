/** The arrow and star are cut the way the Kikaru K is: 45 degree slabs with a gap. */
export function Arrow({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 80" aria-hidden="true" fill="currentColor">
      <path d="M50 4 96 50V76L37 17Z" />
      <path d="M33 21 4 50V76L46 34Z" />
    </svg>
  );
}

export function Star({ className = '' }: { className?: string }) {
  return (
    <svg className={`v4-star ${className}`} viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
      <path d="M50 0Q56 44 100 50 56 56 50 100 44 56 0 50 44 44 50 0Z" />
    </svg>
  );
}
