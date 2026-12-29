'use client';

import { useEffect, useRef, useState } from 'react';
import type { Heading as Lines } from '../lib/content';

/** true once the element has come into view */
export function useSeen<T extends HTMLElement>(margin = '0px 0px -18% 0px') {
  const ref = useRef<T>(null), [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [margin]);
  return [ref, seen] as const;
}

/** two lines: ink, then a blue italic that is printed word by word, plus by plus */
export function Heading({ lines: [plain, italic], as: Tag = 'h2' }: { lines: Lines; as?: 'h1' | 'h2' }) {
  const [ref, seen] = useSeen<HTMLHeadingElement>();
  return (
    <Tag ref={ref} className="v5-h" data-on={seen || undefined}>
      <span>{plain}</span>{' '}
      <em>{italic.split(' ').map((w, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{w} </span>)}</em>
    </Tag>
  );
}
