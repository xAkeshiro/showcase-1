'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { nav, site } from '../lib/content';
import { Star } from './Star';

export function Header() {
  const ref = useRef<HTMLElement>(null);
  const path = usePathname();
  const home = path === '/v3';
  const [here, setHere] = useState('');
  const [open, setOpen] = useState(false);

  // header colour follows the section underneath it
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const all = [...document.querySelectorAll<HTMLElement>('[data-tone]')];
    // The hero stays pinned underneath, so several sections can match at once:
    // the last one in the document is the one on top.
    const track = (rootMargin: string, cb: (s: HTMLElement) => void) => {
      const hit = new Set<Element>();
      const io = new IntersectionObserver(
        (es) => {
          es.forEach((e) => (e.isIntersecting ? hit.add(e.target) : hit.delete(e.target)));
          const top = all.findLast((s) => hit.has(s));
          if (top) cb(top);
        },
        { rootMargin },
      );
      all.forEach((s) => io.observe(s));
      return io;
    };
    const toneIO = track('-8px 0px -96% 0px', (s) => (el.dataset.on = s.dataset.tone));
    const hereIO = track('-45% 0px -54% 0px', (s) => setHere(s.id));
    return () => {
      toneIO.disconnect();
      hereIO.disconnect();
    };
  }, [path]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = '';
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header ref={ref} className="v3-head" data-on={home ? 'sky' : 'ash'} data-open={open || undefined}>
      <Link href="/v3#top" className="v3-brand" onClick={close} aria-label="Eden Redona, home">
        <Star className="v3-brand-star" />
        <span>Eden Redona</span>
      </Link>
      <nav className="v3-nav" aria-label="Primary">
        {nav.map((n) => (
          <Link key={n.id} href={`/v3#${n.id}`} aria-current={home && here === n.id ? 'true' : undefined}>
            {n.label}
          </Link>
        ))}
        <a href={site.resume} target="_blank" rel="noreferrer">
          Résumé
        </a>
      </nav>
      <button
        type="button"
        className="v3-menu-btn"
        aria-expanded={open}
        aria-controls="v3-menu"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Close' : 'Menu'}
      </button>
      <div id="v3-menu" className="v3-menu" inert={!open}>
        {nav.map((n) => (
          <Link key={n.id} href={`/v3#${n.id}`} onClick={close}>
            <span lang="ja" className="v3-ja" aria-hidden="true">
              {n.ja}
            </span>
            {n.label}
          </Link>
        ))}
        <a href={site.resume} target="_blank" rel="noreferrer">
          Résumé
        </a>
      </div>
    </header>
  );
}
