'use client';

import { useEffect, useRef, useState } from 'react';
import { Arrow, Star } from '../../v4/components/glyphs';
import { profile } from '../lib/camera';
import { california, craft, cyber, hello, hero, kikaru, kit, screens, seattle, site, tokyo, type Heading as Lines, type Stop } from '../lib/content';
import { items } from '../lib/kit';
import { find, indexOf, light, restOf, scan, scanAt, scenes, starts, total } from '../lib/scenes';
import type { Flight } from '../world/flight';
import { CopyEmail } from './CopyEmail';

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const stops: Record<string, Stop> = Object.fromEntries([craft, cyber, kikaru, seattle, tokyo, california].map((s) => [s.id, s]));
/** the way there: the real height of the flight, drawn as one line */
const STEPS = 260, HIGH = profile(STEPS), lineY = (k: number) => 34 - k * 30;
const LINE = 'M' + HIGH.map((h, i) => `${((i / STEPS) * 1000).toFixed(1)} ${lineY(h).toFixed(1)}`).join('L');
const heightOf = (p: number) => { const x = clamp(p / total) * STEPS, i = Math.min(Math.floor(x), STEPS - 1); return lineY(HIGH[i] + (HIGH[i + 1] - HIGH[i]) * (x - i)); };
const calls = [craft, cyber, kikaru, seattle, tokyo, california, kit, hello].map((s) => ({ id: s.id, nav: s.nav, p: restOf(indexOf(s.id)) }));
/** the drawings hang in the sky, one behind the other, round the middle of the view */
const hung = items.map((_, i) => { const a = i * 2.4 + 0.5, r = 0.26 + (i % 3) * 0.07; return { x: Math.cos(a) * r * 1.25, y: Math.sin(a) * r * 0.86 - 0.05, z: 1.15 + i * 0.62 }; });
const FAR = hung[hung.length - 1].z - 0.45;

/** two lines: one plain, then an italic that is printed word by word */
function Heading({ lines: [plain, italic], as: Tag = 'h2' }: { lines: Lines; as?: 'h1' | 'h2' }) {
  return (
    <Tag className="v6-h">
      <span>{plain}</span>{' '}
      <em>{italic.split(' ').map((w, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{w} </span>)}</em>
    </Tag>
  );
}

export function Fly() {
  const track = useRef<HTMLDivElement>(null), flight = useRef<Flight | null>(null), go = useRef<(p: number) => void>(() => {});
  const [marks, setMarks] = useState(0);

  useEffect(() => {
    const root = track.current!, q$ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const box = q$('.v6-stage'), head = q$('.v6-head'), bar = q$('.v6-bar'), canvas = q$<HTMLCanvasElement>('canvas'), dot = q$('.v6-dot');
    const secs = scenes.map((s) => q$<HTMLElement>(`[data-scene="${s.id}"]`));
    const points = secs.map((s) => [...s.querySelectorAll<HTMLElement>('.v6-points > li')]);
    const links = calls.map((s) => q$<HTMLElement>(`.v6-route a[href="#${s.id}"]`));
    const fix = [...root.querySelectorAll<HTMLElement>('.v6-fix b')], sky = [...root.querySelectorAll<HTMLElement>('.v6-item')];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let unit = 1, target = 0, p = 0, haze = 0, jump = false, speed = 0, tall = false, W = 1, H = 1;
    let raf = 0, last = 0, gone = false, first = true;
    // the page arrives with its first scene on
    let was = 0, on = true, at = -1, call = -2;
    const moods = new Map<HTMLElement, string>();

    const read = () => { target = clamp(-root.getBoundingClientRect().top / unit, 0, total); wake(); };
    const measure = () => {
      unit = Math.max((root.offsetHeight - box.offsetHeight) / total, 1);
      const mid = parseFloat(getComputedStyle(box).getPropertyValue('--mid')) / 100 || 0;
      tall = mid > 0;
      W = box.clientWidth; H = box.clientHeight;
      flight.current?.view(W, H, mid);
      read();
    };
    go.current = (x) => window.scrollTo({ top: scrollY + root.getBoundingClientRect().top + x * unit, behavior: 'instant' });

    /** everything on the page that follows the flight, apart from the picture */
    const apply = () => {
      const [i, q] = find(p), s = scenes[i], el = secs[i], stop = stops[s.id];
      const show = haze < 0.25 && (s.kind === 'hello' ? q > 0.3 : s.kind === 'clouds' ? q > 0.33 && q < 0.7 : s.kind === 'kit' ? q > 0.03 && q < 0.96 : i === 0 ? q < 0.9 : q > 0.1 && q < (s.id === california.id ? 0.86 : 0.97));
      if (i !== was || show !== on) {
        if (was !== i) { secs[was].removeAttribute('data-on'); at = -1; }
        el.toggleAttribute('data-on', show);
        was = i; on = show;
      }
      // words are white as soon as the ground is blue
      const l = light(i, q), blue = Math.max(l.blue, clamp(haze * 1.35 - 0.1)), up = haze > 0 ? jump : l.up;
      for (const [e, y] of [[box, 0.5], [head, 0.95], [bar, 0.05]] as const) {
        const m = clamp(blue * 1.75 - (up ? y : 1 - y) * 0.75) > 0.5 ? 'dusk' : l.mood;
        if (moods.get(e) !== m) { moods.set(e, m); e.dataset.mood = m; }
      }
      root.style.setProperty('--all', (p / total).toFixed(4));
      dot.style.top = `${((heightOf(p) / 40) * 100).toFixed(2)}%`;
      const c = calls.findIndex((x) => x.id === s.id);
      if (c !== call) { links[call]?.removeAttribute('aria-current'); links[c]?.setAttribute('aria-current', 'true'); call = c; }

      const list = points[i], n = stop?.points?.length ?? 0;
      if (n) {
        const [now, x] = scan(q, n);
        if (now !== at) { at = now; list.forEach((e, j) => { e.toggleAttribute('data-now', j === now); e.querySelector('button')!.setAttribute('aria-expanded', String(j === now)); }); }
        list[now].style.setProperty('--k', x.toFixed(3));
      }
      if (s.kind === 'clouds') {
        const x = clamp((q - 0.28) / 0.44);
        el.style.setProperty('--p', x.toFixed(4));
        el.querySelector('b')!.textContent = Math.round(s.leg!.km * x).toLocaleString('en-US');
      }
      if (s.kind === 'kit') {
        // fly through the drawings: each grows as it comes, says its name in the middle, and passes
        const z = clamp((q - 0.04) / 0.92) * FAR, size = Math.min(tall ? W * 0.44 : W * 0.2, H * 0.3), cx = W * (tall ? 0.5 : 0.7), cy = H * (tall ? 0.29 : 0.47);
        sky.forEach((e, j) => {
          const d = hung[j].z - z, a = smooth((d - 0.42) / 0.2) * smooth((5.2 - d) / 1.6);
          e.style.visibility = a > 0.01 ? 'visible' : 'hidden';
          if (a <= 0.01) return;
          e.style.opacity = a.toFixed(3);
          e.style.transform = `translate3d(${(cx + (hung[j].x * H) / d).toFixed(1)}px, ${(cy + (hung[j].y * H * (tall ? 0.6 : 1)) / d).toFixed(1)}px, 0) scale(${((size / 200) * (1 / d)).toFixed(4)})`;
          e.toggleAttribute('data-now', d > 0.62 && d < 1.24);
        });
      }
    };
    /** what only the picture knows: where the points are, and where the camera is */
    const place = () => {
      const f = flight.current;
      if (!f) return;
      const s = scenes[was], list = points[was];
      if (list.length && !tall) f.spots(s.id).forEach((o, j) => { list[j].style.setProperty('--x', `${o.x.toFixed(1)}px`); list[j].style.setProperty('--y', `${o.y.toFixed(1)}px`); });
      const { lat, lon, alt } = f.fix;
      fix[0].textContent = `${Math.abs(lat).toFixed(3)}° ${lat < 0 ? 'S' : 'N'}`;
      fix[1].textContent = `${Math.abs(lon).toFixed(3)}° ${lon < 0 ? 'W' : 'E'}`;
      fix[2].textContent = `${(Math.round(alt / 10) * 10).toLocaleString('en-US')} m`;
    };

    const frame = (now: number) => {
      raf = 0;
      if (gone || document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (first || still) { p = target; first = false; }
      else {
        // somewhere far away was asked for: into the clouds, and out of them just before it
        if (!jump && Math.abs(target - p) > 2.9) jump = true;
        if (jump) { haze = Math.min(haze + dt / 0.42, 1); if (haze >= 1) { const [i] = find(target); p = Math.max(starts[i], target - 1.1); jump = false; speed = 0; } }
        else {
          haze = Math.max(haze - dt / 0.7, 0);
          // follow the scroll with a little weight, and never faster than one can watch
          const d = target - p, want = clamp(d * 5.5, -4.5, 4.5);
          speed += (want - speed) * (1 - Math.exp(-dt * 12));
          p = Math.abs(d) < 0.0004 ? target : p + clamp(speed * dt, -Math.abs(d), Math.abs(d));
        }
      }
      apply();
      flight.current?.render(p, dt, haze, jump);
      place();
      if (flight.current ? !still : p !== target || jump || haze > 0) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    measure();
    void import('../world/flight').then((m) => {
      if (gone) return;
      flight.current = new m.Flight(canvas, still, wake);
      box.dataset.ready = '';
      measure();
    }).catch((e) => {
      // no WebGL: printed copies of the places stand in, everything else plays
      console.info('v6: showing the still pictures', e);
      box.dataset.flat = '';
      wake();
    });

    let from: [number, number] | null = null;
    const pos = (e: PointerEvent) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const move = (e: PointerEvent) => { const [x, y] = pos(e); flight.current?.point(x, y, e.pointerType === 'mouse'); if (still) wake(); };
    const down = (e: PointerEvent) => { from = [e.clientX, e.clientY]; };
    const up = (e: PointerEvent) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 8) { const [x, y] = pos(e); flight.current?.tap(x, y); wake(); } from = null; };
    const leave = () => { from = null; flight.current?.leave(); };
    // tabbing into a scene that is not on brings it on
    const focus = (e: FocusEvent) => { const el = (e.target as HTMLElement).closest('[data-scene]'), i = secs.findIndex((s) => s === el); if (i >= 0 && i !== find(target)[0]) go.current(restOf(i)); };

    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', measure);
    document.addEventListener('visibilitychange', wake);
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', leave); canvas.addEventListener('pointercancel', leave);
    root.addEventListener('focusin', focus);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      removeEventListener('scroll', read); removeEventListener('resize', measure); document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('pointercancel', leave);
      root.removeEventListener('focusin', focus);
      flight.current?.dispose();
      flight.current = null;
    };
  }, []);

  return (
    <div className="v6-track" ref={track} style={{ '--n': total } as React.CSSProperties}>
      {scenes.map((s, i) => <i key={s.id} id={s.id} className="v6-mark" style={{ '--at': restOf(i) } as React.CSSProperties} />)}
      <div className="v6-stage" data-mood="day">
        <canvas aria-hidden="true" />
        <div className="v6-inner">
          <header className="v6-head" data-mood="day">
            <a href="#top" className="v6-brand"><Star />Eden Redona</a>
            <a className="v6-link" href={`#${hello.id}`}>Say hello<Arrow /></a>
          </header>
          <main>
            {scenes.map((s) => {
              const x = stops[s.id];
              if (s.kind === 'hero') return (
                <section key={s.id} className="v6-scene v6-hero" data-scene={s.id} data-on="">
                  <div className="v6-copy">
                    <Heading lines={hero.heading} as="h1" />
                    <p>{hero.body}</p>
                    <div className="v6-go">
                      <a className="v6-btn" href={`#${craft.id}`}>Start the flight<Arrow /></a>
                      <a className="v6-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
                    </div>
                  </div>
                </section>
              );
              if (x) return (
                <section key={s.id} className="v6-scene" data-scene={s.id}>
                  <div className="v6-copy">
                    <Heading lines={x.heading} />
                    <p>{x.when && <b>{x.when}</b>}{x.body}</p>
                    {x.live && <a className="v6-link" href={x.live.href} target="_blank" rel="noreferrer">{x.live.label}<Arrow /></a>}
                    {s.id === california.id && (
                      <div className="v6-tabs">
                        {screens.map((t, k) => (
                          <button key={t} type="button" aria-pressed={k === marks} onClick={() => { setMarks(k); flight.current?.marks(k); }}>
                            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{k === 0 ? <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" /> : k === 1 ? <circle cx="12" cy="12" r="9" /> : k === 2 ? <path d="M2 5h20v3H2ZM2 11h20v5H2ZM2 19h20v2H2Z" /> : <path d="M4 4h16v16H4Z" />}</svg>
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {x.points && (
                    <ol className="v6-points">
                      {x.points.map((o, i) => (
                        <li key={o.title} data-now={i === 0 ? '' : undefined}>
                          <button type="button" aria-expanded={i === 0} onClick={() => go.current(starts[indexOf(s.id)] + s.len * scanAt(i, x.points!.length))}><i />{o.title}</button>
                          {o.body && <p>{o.body}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              );
              if (s.leg) return (
                <section key={s.id} className="v6-scene v6-clouds" data-scene={s.id} aria-label={`${s.leg.from} to ${s.leg.to}, ${s.leg.km.toLocaleString('en-US')} kilometres`}>
                  <p className="v6-way"><span>{s.leg.from}</span><i><Arrow /></i><span>{s.leg.to}</span></p>
                  <p className="v6-km"><b>{s.leg.km.toLocaleString('en-US')}</b> km</p>
                </section>
              );
              if (s.kind === 'kit') return (
                <section key={s.id} className="v6-scene" data-scene={s.id}>
                  <ul className="v6-sky">
                    {items.map((it) => (
                      <li key={it.name} className="v6-item">
                        <svg viewBox="-56 -56 112 112" aria-hidden="true">{it.line && <path className="v6-ln" d={it.line} />}{it.ink && <path className="v6-ik" d={it.ink} />}</svg>
                        <span>{it.name}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="v6-copy"><Heading lines={kit.heading} /><p>{kit.body}</p></div>
                </section>
              );
              return (
                <section key={s.id} className="v6-scene v6-hello" data-scene={s.id}>
                  <div className="v6-copy">
                    <Heading lines={hello.heading} />
                    <p>{hello.body}</p>
                    <a className="v6-mail" href={`mailto:${site.email}`}>{site.email}</a>
                    <div className="v6-go">
                      <CopyEmail />
                      <a className="v6-link" href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn<Arrow /></a>
                      <a className="v6-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
                    </div>
                    <p className="v6-credit">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, USGS and NOAA. <a href="/v6/credits.txt" target="_blank" rel="noreferrer">All credits</a></p>
                  </div>
                </section>
              );
            })}
          </main>
          <div className="v6-bar" data-mood="day">
            <nav className="v6-route" aria-label="The flight">
              <div>
                <svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path d={LINE} /><path className="v6-flown" d={LINE} /></svg>
                <i className="v6-dot" />
                {calls.map((c) => <a key={c.id} href={`#${c.id}`} style={{ left: `${((c.p / total) * 100).toFixed(2)}%`, '--h': `${((heightOf(c.p) / 40) * 100).toFixed(1)}%` } as React.CSSProperties}><span>{c.nav}</span></a>)}
              </div>
            </nav>
            <p className="v6-fix" aria-hidden="true"><b>21.460° N</b><b>157.980° W</b><b>0 m</b></p>
          </div>
        </div>
      </div>
    </div>
  );
}
