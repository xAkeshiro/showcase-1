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

/** the landmarks in one colour, for the signposts on the island */
export function Needle() {
  return (
    <svg viewBox="0 0 48 108" aria-hidden="true" fill="currentColor">
      <path d="M23.4 0h1.2l1.2 9h-3.6ZM20 10h8l2 4H18ZM8 22 17 15H31L40 22ZM3 24H45L42 28.5H6ZM11 30H37L30 36H18ZM16.5 37h4C20.5 62 18 74 11.5 108H6.5C13.5 74 16.5 62 16.5 37ZM31.5 37h-4C27.5 62 30 74 36.5 108h5C34.5 74 31.5 62 31.5 37ZM22.6 37h2.8v71h-2.8ZM9 86h30v3H9Z" />
    </svg>
  );
}
export function Tower() {
  return (
    <svg viewBox="0 0 60 108" aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <path d="M29.3 0h1.4l.8 25h-3ZM25 26h10v5H25ZM26.5 32h7l2.5 19h-12ZM30 35l2 5-2 5-2-5ZM20 52h20v7H20ZM22.5 60h15C40 78 47 94 57 108h-8C44 98 37 91 30 91S16 98 11 108H3C13 94 20 78 22.5 60ZM30 63l4.5 6-4.5 6-4.5-6ZM30 77l5.5 5-5.5 5-5.5-5Z" />
    </svg>
  );
}
export function Bridge() {
  return (
    <svg viewBox="0 0 112 52" aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <path d="M34 0h5v3h2v49H32V3h2ZM73 0h5v3h2v49H71V3h2ZM43 34 49 23H63L69 34ZM47 32h5V25h-1.200ZM54 25v7h4v-7ZM60 25v7h5L61.2 25ZM43 35h26v3H43ZM2 38 8 27H30V38ZM5.5 36H11V29H9.300ZM13 29v7h6v-7ZM21 29v7h7v-7ZM110 38 104 27H82V38ZM106.5 36H101V29h1.700ZM99 29v7h-6v-7ZM91 29v7h-7v-7ZM0 39H31v3H0ZM81 39h31v3H81Z" />
    </svg>
  );
}
