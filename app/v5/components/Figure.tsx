'use client';

import { useEffect, useRef } from 'react';
import { hang, setFigure } from '../lib/press';
import type { FigId } from '../lib/content';

export function Figure({ id, alt, label, value, children, className = '' }: { id: FigId; alt: string; label: [string, string]; value?: number; children?: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const first = useRef(value);
  useEffect(() => hang(ref.current!, id, first.current), [id]);
  useEffect(() => { if (value !== undefined && ref.current) setFigure(ref.current, value); }, [value]);
  return (
    <figure className={`v5-fig ${className}`}>
      <figcaption className="v5-label"><span>{label[0]}</span><span>{label[1]}</span></figcaption>
      <canvas ref={ref} role="img" aria-label={alt} data-fig={id} />
      {children}
    </figure>
  );
}

/** paper turning into ink, mark by mark */
export function Fade() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => hang(ref.current!, 'fade'), []);
  return <canvas ref={ref} className="v5-fade" aria-hidden="true" />;
}
