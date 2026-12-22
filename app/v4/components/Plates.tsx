'use client';

import { useEffect, useRef, useState } from 'react';
import type { World } from '../world/world';
import { useTurns } from '../lib/useTurns';
import { Steps } from './Steps';
import { Title } from './Title';

const plates = [
  {
    id: 'like',
    name: 'What I like',
    title: ['WHAT I', 'LIKE'],
    line: 'The graphic design in Arknights, Endfield and Girls’ Frontline: futuristic, and a little apocalyptic. These four plates are my take.',
  },
  { id: 'maps', name: 'Maps', title: ['MAPS'], line: 'A whole mountain in nothing but lines. Move, and this one follows you.' },
  { id: 'arrows', name: 'Arrows', title: ['ARROWS'], line: 'Signs that look sure of themselves. These all follow you.' },
  { id: 'stars', name: 'Black star', title: ['BLACK', 'STAR'], line: 'Kurosei, the name I work under, in Japanese, Chinese and Korean.' },
] as const;
export type PlateId = (typeof plates)[number]['id'];
export const plateTone = (id: PlateId) => (id === 'arrows' ? 'paper' : 'ink');

export function Plates({ on, world, tone }: { on: boolean; world: React.RefObject<World | null>; tone: (t: 'paper' | 'ink') => void }) {
  const turns = useTurns(plates.length);
  const [pair, setPair] = useState<{ now: number; was: number }>({ now: 0, was: -1 });
  if (pair.now !== turns.i) setPair({ now: turns.i, was: pair.now });
  const now = plates[turns.i];
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!on) return;
    tone(plateTone(now.id));
    world.current?.plate(now.id === 'maps');
  }, [on, now.id, world, tone]);

  // the pointer is handed to the drawings as two css variables
  useEffect(() => {
    const el = root.current;
    if (!on || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0;
    const move = (e: PointerEvent) => {
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
      raf ||= requestAnimationFrame(tick);
    };
    const tick = () => {
      x += (tx - x) * 0.09;
      y += (ty - y) * 0.09;
      el.style.setProperty('--px', x.toFixed(4));
      el.style.setProperty('--py', y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    addEventListener('pointermove', move);
    return () => {
      removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, [on]);

  return (
    <div className="v4-plates" ref={root} data-on={on || undefined}>
      {plates.map((p, i) => (
        <div
          key={p.id}
          className={`v4-plate v4-p-${p.id}`}
          data-on={i === turns.i || undefined}
          data-was={(i === pair.was && i !== turns.i) || undefined}
          data-way={now.id === 'maps' ? 'out' : 'in'}
        >
          {p.id === 'like' && <Shards />}
          {p.id === 'arrows' && <Arrows on={on && i === turns.i} />}
          {p.id === 'stars' && <Words />}
        </div>
      ))}
      <div className="v4-copy" data-tone={plateTone(now.id)}>
        <Title key={now.id} lines={[...now.title]} />
        <p key={now.id + 'l'} className="v4-line">
          {now.line}
        </p>
        {on && <Steps turns={turns} names={plates.map((p) => p.name)} what="plates" />}
      </div>
    </div>
  );
}

/** a black star broken along 45 degree lines, drifting back together */
function Shards() {
  const cuts = [-62, -30, -9, 9, 30, 62];
  const S = 'M0-100Q12-12 100 0 12 12 0 100-12 12-100 0-12-12 0-100Z';
  return (
    <svg className="v4-shards" viewBox="-110 -110 220 220" aria-hidden="true">
      <defs>
        {[...cuts, 160].map((c, i) => {
          const a = i ? cuts[i - 1] : -160;
          return (
            <clipPath key={c} id={`v4-c${i}`}>
              <path d={`M${a + 0.8 - 160} -160L${c - 0.8 - 160} -160L${c - 0.8 + 160} 160L${a + 0.8 + 160} 160Z`} />
            </clipPath>
          );
        })}
      </defs>
      {[...cuts, 160].map((c, i) => (
        <g key={c} className="v4-shard" style={{ '--k': i - 3 } as React.CSSProperties}>
          <path d={S} clipPath={`url(#v4-c${i})`} />
        </g>
      ))}
    </svg>
  );
}

function Words() {
  return (
    <div className="v4-words" aria-hidden="true">
      <b lang="ja" data-t="黒星" />
      <b lang="zh" data-t="黑星" />
      <b lang="ko" data-t="검은별" />
    </div>
  );
}

/** a field of cut arrows that turn to face the pointer */
function Arrows({ on }: { on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !on) return;
    const g = c.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const a = new Path2D('M0 -46 46 0V26L-13 -33Z'), b = new Path2D('M-17 -29 -46 0V26L-4 -16Z');
    let raf = 0, w = 0, h = 0, cell = 0, cols = 0, rows = 0, dpr = 1, t0 = performance.now(), last = t0;
    let turn: Float32Array;
    // the words and the way on keep clear ground
    let clear: DOMRect[] = [];
    const taken = (x: number, y: number) => clear.some((r) => x > r.left - cell * 0.42 && x < r.right + cell * 0.42 && y > r.top - cell * 0.42 && y < r.bottom + cell * 0.42);
    const ptr = { x: 0, y: 0, seen: -1e9 };
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      c.width = w * dpr; c.height = h * dpr;
      cell = Math.max(Math.min(w / 11, h / 6.5), 74);
      cols = Math.round(w / cell); rows = Math.round(h / cell);
      turn = new Float32Array(cols * rows).fill(Math.PI / 4);
      const root = c.closest('.v4-atlas')!;
      clear = [...root.querySelectorAll('.v4-plates > .v4-copy > *, .v4-next, .v4-scale, .v4-brand')].map((e) => e.getBoundingClientRect());
    };
    const move = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.seen = performance.now(); };
    const draw = (now: number) => {
      const t = (now - t0) / 1000, dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      // with no pointer around, they watch something invisible drift past
      const idle = now - ptr.seen > 2500;
      const x = idle ? w * (0.5 + 0.42 * Math.sin(t * 0.7)) : ptr.x, y = idle ? h * (0.5 + 0.4 * Math.sin(t * 1.1 + 1)) : ptr.y;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      for (let j = 0, i = 0; j < rows; j++)
        for (let k = 0; k < cols; k++, i++) {
          const cx = ((k + 0.5) * w) / cols, cy = ((j + 0.5) * h) / rows;
          if (taken(cx, cy)) continue;
          const d = Math.hypot(x - cx, y - cy);
          let to = Math.atan2(y - cy, x - cx) + Math.PI / 2 - turn[i];
          to = ((((to + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
          turn[i] += to * (still ? 1 : 1 - Math.exp(-dt * (3 + 900 / (d + 160))));
          const near = Math.max(0, 1 - d / (cell * 2.6));
          const grow = still ? 1 : Math.min(Math.max(t * 2.6 - (k + rows - j) * 0.1, 0), 1);
          const s = (cell / 100) * (0.34 + near * 0.5) * grow * (2 - grow);
          if (s <= 0) continue;
          g.save();
          g.translate(cx, cy);
          g.rotate(turn[i]);
          g.scale(s, s);
          g.fillStyle = near > 0.42 ? '#0000ff' : '#0b0c0f';
          g.fill(a);
          g.fill(b);
          g.restore();
        }
      if (!still) raf = requestAnimationFrame(draw);
    };
    size();
    addEventListener('resize', size);
    addEventListener('pointermove', move);
    raf = requestAnimationFrame((n) => { t0 = last = n; draw(n); });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      removeEventListener('pointermove', move);
    };
  }, [on]);
  return <canvas ref={ref} aria-hidden="true" />;
}
