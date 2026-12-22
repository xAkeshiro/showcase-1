'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useCanvas, type Frame } from '../../v3/components/specimens/useCanvas';
import type { Slug } from '../lib/content';
import { inks } from '../lib/inks';
import { Motif } from './Motif';

/* ---------- Asterism: open seats fill up, one artist at a time ---------- */

const A = inks.asterism;
const star = (ctx: CanvasRenderingContext2D, x: number, y: number, q: number) => {
  const k = q * 0.13;
  ctx.beginPath();
  ctx.moveTo(x, y - q);
  ctx.quadraticCurveTo(x + k, y - k, x + q, y);
  ctx.quadraticCurveTo(x + k, y + k, x, y + q);
  ctx.quadraticCurveTo(x - k, y + k, x - q, y);
  ctx.quadraticCurveTo(x - k, y - k, x, y - q);
  ctx.closePath();
};
function sky() {
  const N = 46;
  // golden-ratio scatter: even, never a grid
  const seats = Array.from({ length: N }, (_, i) => ({ u: (0.5 + i * 0.754877) % 1, v: (0.5 + i * 0.56984) % 1, q: 13 + ((i * 7) % 5) * 5, on: 0, at: -1 }));
  let next = 500;
  let filled = 0;
  return ({ ctx, w, h, dt, t, mouse, clicks }: Frame) => {
    const X = (s: (typeof seats)[0]) => 40 + s.u * (w - 80);
    const Y = (s: (typeof seats)[0]) => 40 + s.v * (h - 80);
    const k = Math.min(1, w / 900);
    const sit = (x: number, y: number) => {
      const s = seats.filter((o) => o.at < 0).sort((a, b) => Math.hypot(X(a) - x, Y(a) - y) - Math.hypot(X(b) - x, Y(b) - y))[0];
      if (s) {
        s.at = t;
        filled++;
      }
    };
    for (const c of clicks) sit(c.x, c.y);
    if (t > next) {
      if (filled < N) sit(w * (0.5 + 0.42 * Math.sin(filled * 1.7)), h * (0.5 + 0.4 * Math.cos(filled * 2.3)));
      else {
        seats.forEach((s) => (s.at = -1));
        filled = 0;
      }
      next = t + (filled === N ? 4200 : 520);
    }
    const reach = Math.min(w, h) * 0.34;
    ctx.strokeStyle = A.e;
    ctx.lineWidth = 2;
    for (const s of seats) s.on += ((s.at >= 0 ? 1 : 0) - s.on) * (1 - Math.pow(0.9, dt / 16.7));
    for (let i = 0; i < N; i++)
      for (let j = i + 1; j < N; j++) {
        const a = seats[i];
        const b = seats[j];
        const d = Math.hypot(X(a) - X(b), Y(a) - Y(b));
        const o = Math.min(a.on, b.on);
        if (d > reach || o < 0.02 || (i * 5 + j * 3) % 4 === 0) continue;
        ctx.globalAlpha = o * (1 - d / reach);
        ctx.beginPath();
        ctx.moveTo(X(a), Y(a));
        ctx.lineTo(X(b), Y(b));
        ctx.stroke();
      }
    ctx.globalAlpha = 1;
    for (const s of seats) {
      const near = mouse ? Math.max(0, 1 - Math.hypot(X(s) - mouse.x, Y(s) - mouse.y) / 170) : 0;
      star(ctx, X(s), Y(s), s.q * k * (1 + near * 0.6 + (s.on > 0.02 && s.on < 0.98 && s.at >= 0 ? Math.sin(s.on * Math.PI) * 0.7 : 0)));
      ctx.fillStyle = A.g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = A.f;
      ctx.stroke();
      ctx.globalAlpha = s.on;
      ctx.fillStyle = A.f;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  };
}

/* ---------- Wavelet: the same 13 by 8 field, reach and speed ---------- */

const W = inks.wavelet;
function field() {
  const pts = Array.from({ length: 104 }, () => ({ dx: 0, dy: 0 }));
  const waves: { x: number; y: number; t0: number }[] = [];
  let next = 500;
  return ({ ctx, w, h, dt, t, mouse, clicks }: Frame) => {
    const u = w / 1040;
    const H = h / u;
    for (const c of clicks) {
      waves.push({ x: c.x / u, y: c.y / u, t0: t });
      next = t + 3400;
    }
    if (!mouse && t > next) {
      const i = Math.floor(t / 3400);
      waves.push({ x: 1040 * (0.25 + 0.5 * ((i * 0.618) % 1)), y: H * (0.3 + 0.4 * ((i * 0.382) % 1)), t0: t });
      next = t + 3400;
    }
    while (waves.length && t - waves[0].t0 > 1900) waves.shift();
    const k = 1 - Math.pow(0.82, dt / 16.7);
    ctx.save();
    ctx.scale(u, u);
    pts.forEach((p, i) => {
      const hx = (1040 / 14) * ((i % 13) + 1);
      const hy = (H / 9) * (Math.floor(i / 13) + 1);
      let tx = 0;
      let ty = 0;
      let glow = 0;
      const push = (x: number, y: number, f: (d: number) => number, by: number) => {
        const dx = hx - x;
        const dy = hy - y;
        const d = Math.hypot(dx, dy) || 1;
        const a = f(d);
        tx += (dx / d) * a * by;
        ty += (dy / d) * a * by;
        glow = Math.max(glow, a);
      };
      if (mouse) push(mouse.x / u, mouse.y / u, (d) => Math.max(0, 1 - d / 160), 44);
      for (const v of waves) push(v.x, v.y, (d) => Math.max(0, 1 - Math.abs(d - (t - v.t0)) / 90) * Math.max(0, 1 - (t - v.t0) / 1500), 34);
      p.dx += (tx - p.dx) * k;
      p.dy += (ty - p.dy) * k;
      ctx.beginPath();
      ctx.arc(hx + p.dx, hy + p.dy, 6 + glow * 13, 0, 7);
      ctx.fillStyle = glow > 0.5 ? W.c : glow > 0.2 ? W.e : W.f;
      ctx.fill();
    });
    ctx.restore();
  };
}

function Field({ make, label }: { make: () => (f: Frame) => void; label: string }) {
  const ref = useCanvas(true, make);
  return <canvas ref={ref} className="v4-field" role="img" aria-label={label} />;
}

/* ---------- Kikaru: the interface in its three languages ---------- */

const LANGS = [
  { code: 'en', name: 'English', title: 'Portfolio', find: 'Discover artists', follow: 'Follow' },
  { code: 'ja', name: '日本語', title: 'ポートフォリオ', find: 'アーティストを探す', follow: 'フォロー' },
  { code: 'ko', name: '한국어', title: '포트폴리오', find: '아티스트 찾기', follow: '팔로우' },
] as const;

function Interface() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const l = LANGS[i];
  return (
    <div className="v4-ui">
      <div className="v4-phone" lang={l.code}>
        <div className="v4-phone-top">
          <b key={`t${i}`}>{l.title}</b>
          <span key={`f${i}`}>{l.follow}</span>
        </div>
        <div className="v4-phone-find" key={`s${i}`}>
          {l.find}
        </div>
        <div className="v4-phone-grid" aria-hidden="true">
          {(['honolulu', 'seattle', 'tokyo', 'sacramento'] as const).map((c, n) => (
            <i key={c} data-cw={c}>
              <Motif id={['ilima', 'dahlia', 'cherry', 'camellia'][n]} />
            </i>
          ))}
        </div>
      </div>
      <div className="v4-langs" role="group" aria-label="Interface language">
        {LANGS.map((x, n) => (
          <button
            key={x.code}
            type="button"
            lang={x.code}
            aria-pressed={n === i}
            onClick={() => {
              setI(n);
              setAuto(false);
            }}
          >
            {x.name}
            {n === i && auto && <i aria-hidden="true" onAnimationEnd={() => setI((n + 1) % LANGS.length)} />}
          </button>
        ))}
      </div>
    </div>
  );
}

const CAPTION: Record<Slug, string> = {
  'platinum-safety': 'The member badge',
  kikaru: 'Interface study. Choose a language',
  asterism: 'Open seats fill one by one. Click to seat an artist',
  wavelet: 'Click anywhere to send a ripple',
};

export function Specimen({ slug }: { slug: Slug }) {
  return (
    <figure className="v4-specimen">
      {slug === 'platinum-safety' && <Image className="v4-badge" src="/v4/badge.webp" width={815} height={834} alt="Platinum Safety member badge: a metallic winged shield with blue stars" />}
      {slug === 'kikaru' && <Interface />}
      {slug === 'asterism' && <Field make={sky} label="Outlined four-point stars filling in one at a time and linking to their neighbors" />}
      {slug === 'wavelet' && <Field make={field} label="A grid of 104 points that bends around the pointer and carries ripples" />}
      <figcaption>{CAPTION[slug]}</figcaption>
    </figure>
  );
}
