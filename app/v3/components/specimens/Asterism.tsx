'use client';

import { useCanvas, type Frame } from './useCanvas';

interface Mote {
  hx: number; // home, 0..1
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  solid: boolean;
  ph: number;
}

// deterministic, so the server, the client and every visit agree
const rand = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, solid: boolean) {
  const k = r * 0.16;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + k, y - k, x + r, y);
  ctx.quadraticCurveTo(x + k, y + k, x, y + r);
  ctx.quadraticCurveTo(x - k, y + k, x - r, y);
  ctx.quadraticCurveTo(x - k, y - k, x, y - r);
  if (solid) ctx.fill();
  else ctx.stroke();
}

function make() {
  const rnd = rand(4021);
  const motes: Mote[] = Array.from({ length: 74 }, (_, i) => ({
    hx: 0.05 + rnd() * 0.9,
    hy: 0.07 + rnd() * 0.86,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: i < 6 ? 20 + rnd() * 16 : 3.5 + rnd() * 8,
    solid: rnd() > 0.34,
    ph: rnd() * 6.28,
  }));
  let placed = false;

  return ({ ctx, w, h, dt, t, mouse, clicks }: Frame) => {
    const s = dt / 16.7;
    // with nobody pointing, attention drifts across the field by itself
    const p = mouse ?? { x: w * (0.5 + 0.3 * Math.sin(t * 0.00032)), y: h * (0.5 + 0.26 * Math.sin(t * 0.00047 + 1)) };
    const reach = Math.min(w, h) * 0.36;

    for (const c of clicks)
      for (const m of motes) {
        const dx = m.x - c.x;
        const dy = m.y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = Math.max(0, 1 - d / (reach * 1.9)) * 26;
        m.vx += (dx / d) * f;
        m.vy += (dy / d) * f;
      }
    for (const m of motes) {
      const tx = m.hx * w + Math.sin(t * 0.0003 + m.ph) * 9;
      const ty = m.hy * h + Math.cos(t * 0.00026 + m.ph) * 9;
      if (!placed) {
        m.x = tx;
        m.y = ty;
      }
      m.vx = (m.vx + (tx - m.x) * 0.006 * s) * Math.pow(0.93, s);
      m.vy = (m.vy + (ty - m.y) * 0.006 * s) * Math.pow(0.93, s);
      m.x += m.vx * s;
      m.y += m.vy * s;
    }
    placed = true;

    ctx.lineWidth = 1;
    const near = motes.filter((m) => Math.hypot(m.x - p.x, m.y - p.y) < reach);
    for (let i = 0; i < near.length; i++)
      for (let j = i + 1; j < near.length; j++) {
        const d = Math.hypot(near[i].x - near[j].x, near[i].y - near[j].y);
        const max = reach * 0.62;
        if (d > max) continue;
        ctx.strokeStyle = `rgba(221,224,228,${((1 - d / max) * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(near[i].x, near[i].y);
        ctx.lineTo(near[j].x, near[j].y);
        ctx.stroke();
      }
    ctx.fillStyle = ctx.strokeStyle = '#dde0e4';
    ctx.lineWidth = 1.25;
    for (const m of motes) {
      const lift = Math.max(0, 1 - Math.hypot(m.x - p.x, m.y - p.y) / reach);
      ctx.globalAlpha = 0.5 + 0.5 * lift;
      star(ctx, m.x, m.y, m.r * (1 + lift * 0.45), m.solid);
    }
    ctx.globalAlpha = 1;
  };
}

export function Asterism({ active }: { active: boolean }) {
  const ref = useCanvas(active, make);
  return <canvas ref={ref} className="v3-sp-canvas" role="img" aria-label="A field of four-point stars that connect into constellations" />;
}
