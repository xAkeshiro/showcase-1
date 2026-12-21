/** The KUROSEI star: a regular five-point star. */
export function Star({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M50 3 61.2 37.4 97.6 37.4 68.1 58.8 79.4 93.2 50 72 20.6 93.2 31.9 58.8 2.4 37.4 38.8 37.4Z"
      />
    </svg>
  );
}
