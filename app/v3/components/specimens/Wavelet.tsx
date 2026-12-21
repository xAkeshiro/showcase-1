'use client';

import { useCanvas, type Frame } from './useCanvas';

const COLS = 13;
const ROWS = 8;
const REACH = 160;
const SPEED = 1; // unit per millisecond
const REST = 3400;

function make() {
  const pts = Array.from({ length: COLS * ROWS }, () => ({ dx: 0, dy: 0 }));
  const waves: { x: number; y: number; t0: number }[] = [];
  let next = 500;

  return ({ ctx, w, h, dt, t, mouse, clicks }: Frame) => {
    // work in a 1040-unit wide field so reach and speed mean the same at any size
    const u = w / 1040;
    const H = h / u;
    const gx = 1040 / (COLS + 1);
    const gy = H / (ROWS + 1);
    for (const c of clicks) {
      waves.push({ x: c.x / u, y: c.y / u, t0: t });
      next = t + REST;
    }
    if (!mouse && t > next) {
      const i = Math.floor(t / REST);
      waves.push({ x: 1040 * (0.25 + 0.5 * ((i * 0.618) % 1)), y: H * (0.3 + 0.4 * ((i * 0.382) % 1)), t0: t });
      next = t + REST;
    }
    while (waves.length && t - waves[0].t0 > 1900) waves.shift();

    const k = 1 - Math.pow(0.82, dt / 16.7);
    ctx.save();
    ctx.scale(u, u);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const p = pts[r * COLS + c];
        const hx = gx * (c + 1);
        const hy = gy * (r + 1);
        let tx = 0;
        let ty = 0;
        let glow = 0;
        if (mouse) {
          const dx = hx - mouse.x / u;
          const dy = hy - mouse.y / u;
          const d = Math.hypot(dx, dy) || 1;
          const f = Math.max(0, 1 - d / REACH);
          tx += (dx / d) * f * 44;
          ty += (dy / d) * f * 44;
          glow = f;
        }
        for (const v of waves) {
          const dx = hx - v.x;
          const dy = hy - v.y;
          const d = Math.hypot(dx, dy) || 1;
          const age = t - v.t0;
          const band = Math.max(0, 1 - Math.abs(d - age * SPEED) / 90) * Math.max(0, 1 - age / 1500);
          tx += (dx / d) * band * 34;
          ty += (dy / d) * band * 34;
          glow = Math.max(glow, band);
        }
        p.dx += (tx - p.dx) * k;
        p.dy += (ty - p.dy) * k;
        const x = hx + p.dx;
        const y = hy + p.dy;
        ctx.strokeStyle = 'rgba(221,224,228,.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(x, y);
        ctx.stroke();
        const s = 5 + glow * 13;
        ctx.fillStyle = glow > 0.35 ? '#00f' : '#dde0e4';
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    ctx.restore();
  };
}

export function Wavelet({ active }: { active: boolean }) {
  const ref = useCanvas(active, make);
  return <canvas ref={ref} className="v3-sp-canvas" role="img" aria-label="A grid of 104 points that bends around the pointer and carries ripples" />;
}
