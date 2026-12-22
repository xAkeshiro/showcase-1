'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { nav } from '../lib/content';

/** The button placket. One button, and it does up the hole of the section you are in. */
export function Placket({ away = false }: { away?: boolean }) {
  const [at, setAt] = useState(away ? 1 : 0);
  useEffect(() => {
    if (away) return;
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) setAt(Math.max(0, nav.findIndex((n) => n.id === e.target.id)));
      },
      { rootMargin: '-45% 0px -54% 0px' },
    );
    for (const id of ['print-top', ...nav.map((n) => n.id)]) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    // glide only for links clicked on this page, so arriving from a case page lands straight away
    const html = document.documentElement;
    let id: ReturnType<typeof setTimeout>;
    const glide = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.('.v4 a[href^="#"]') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      html.style.scrollBehavior = 'smooth';
      clearTimeout(id);
      id = setTimeout(() => (html.style.scrollBehavior = ''), 1500);
    };
    document.addEventListener('click', glide, true);
    return () => {
      io.disconnect();
      document.removeEventListener('click', glide, true);
      clearTimeout(id);
      html.style.scrollBehavior = '';
    };
  }, [away]);
  return (
    <nav className="v4-placket" aria-label="Sections">
      <Link className="v4-home" href="/v4" aria-label="Eden Redona, top of page" onClick={() => !away && window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
        ER
      </Link>
      <ol style={{ '--at': at } as React.CSSProperties}>
        {nav.map((n, i) => (
          <li key={n.id}>
            <a href={`${away ? '/v4' : ''}#${n.id}`} aria-current={i === at ? 'true' : undefined}>
              <svg className="v4-hole" viewBox="0 0 44 16" aria-hidden="true">
                <rect x="3" y="3" width="38" height="10" rx="5" />
                <path d="M10 8h24" />
              </svg>
              {n.label}
            </a>
          </li>
        ))}
        <li className="v4-button" aria-hidden="true">
          <svg viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="22" />
            <circle className="v4-rim" cx="24" cy="24" r="16" />
            <path d="M18 18L30 30M30 18L18 30" />
          </svg>
        </li>
      </ol>
    </nav>
  );
}
