'use client';

import { useEffect, useRef } from 'react';

export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** ms since the previous frame, capped */
  dt: number;
  /** ms of running time */
  t: number;
  /** pointer in CSS pixels, or null when it is elsewhere */
  mouse: { x: number; y: number } | null;
  clicks: { x: number; y: number }[];
}

/**
 * A canvas that only animates while `active` and on screen. The pointer lives
 * in a local variable, never in React state. With reduced motion it draws one
 * still frame.
 */
export function useCanvas(active: boolean, make: () => (f: Frame) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const makeRef = useRef(make);

  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = makeRef.current();
    const f: Frame = { ctx, w: 0, h: 0, dt: 0, t: 0, mouse: null, clicks: [] };
    let raf = 0;
    let last = 0;
    let seen = false;

    const paint = () => {
      if (!f.w || !f.h) return;
      ctx.clearRect(0, 0, f.w, f.h);
      draw(f);
      f.clicks.length = 0;
    };
    const loop = (now: number) => {
      f.dt = Math.min(now - last, 40);
      f.t += f.dt;
      last = now;
      paint();
      raf = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!active || !seen || still) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const size = () => {
      const r = Math.min(devicePixelRatio, 2);
      f.w = el.clientWidth;
      f.h = el.clientHeight;
      el.width = Math.round(f.w * r);
      el.height = Math.round(f.h * r);
      ctx.setTransform(r, 0, 0, r, 0, 0);
      paint();
    };
    const at = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const move = (e: PointerEvent) => (f.mouse = at(e));
    const leave = () => (f.mouse = null);
    const down = (e: PointerEvent) => f.clicks.push(at(e));

    const ro = new ResizeObserver(size);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    ro.observe(el);
    io.observe(el);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointerdown', down);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerdown', down);
    };
  }, [active]);

  return ref;
}
