'use client';

import { useEffect, useRef, useState } from 'react';
import { Arrow, Star } from '../../v4/components/glyphs';
import { california, craft, cyber, hello, hero, kikaru, kit, nav, screens, seattle, site, tokyo, type Heading as Lines, type Place } from '../lib/content';
import { items } from '../lib/kit';
import { find, restOf, scenes, sea, starts, total } from '../lib/scenes';
import type { Stage } from '../world/stage';
import { CopyEmail } from './CopyEmail';

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const places: Record<string, Place> = { [cyber.id]: cyber, [kikaru.id]: kikaru, [seattle.id]: seattle, [tokyo.id]: tokyo };
/** where each way of making the star begins, as a share of its scene, and where a click on it goes */
const STAGES = [[0, 0.27], [0.36, 0.54], [0.65, 0.84], [1, 1]];

/** two lines: ink, then a blue italic that is printed word by word */
function Heading({ lines: [plain, italic], as: Tag = 'h2' }: { lines: Lines; as?: 'h1' | 'h2' }) {
  return (
    <Tag className="v5-h">
      <span>{plain}</span>{' '}
      <em>{italic.split(' ').map((w, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{w} </span>)}</em>
    </Tag>
  );
}
const Label = ({ of: [a, b] }: { of: [string, string] }) => <p className="v5-label"><span>{a}</span><span>{b}</span></p>;

export function Show() {
  const track = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), go = useRef<(p: number) => void>(() => {});
  const [marks, setMarks] = useState(0);

  useEffect(() => {
    const root = track.current!, q$ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const box = q$('.v5-stage'), canvas = q$<HTMLCanvasElement>('canvas'), slot = q$('.v5-slot'), flood = q$('.v5-flood');
    const secs = scenes.map((s) => q$(`[data-scene="${s.id}"]`));
    const links = scenes.map((s) => root.querySelector(`.v5-head nav a[href="#${s.id}"]`));
    const tabs = [...secs[1].querySelectorAll<HTMLElement>('.v5-tabs button')], tiles = [...root.querySelectorAll<HTMLElement>('.v5-kit li')];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let unit = 1, target = 0, p = 0, veil = 0, jump = false, speed = 0;
    let raf = 0, last = 0, gone = false, flat = false, first = true;
    // the page arrives with its first scene on
    let was = 0, on = true, note = -1, tile = -1, dark: boolean | null = null;

    const read = () => { target = clamp(-root.getBoundingClientRect().top / unit, 0, total); wake(); };
    const measure = () => {
      unit = Math.max((root.offsetHeight - box.offsetHeight) / total, 1);
      const a = box.getBoundingClientRect(), b = slot.getBoundingClientRect();
      stage.current?.view({ w: a.width, h: a.height, cx: b.left - a.left + b.width / 2, cy: b.top - a.top + b.height / 2, bw: b.width, bh: b.height });
      read();
    };
    go.current = (x) => window.scrollTo({ top: scrollY + root.getBoundingClientRect().top + x * unit, behavior: 'instant' });

    /** everything on the page that follows the scroll, apart from the drawing */
    const apply = () => {
      const [i, q] = find(p), s = scenes[i], el = secs[i];
      const calm = veil < 0.2;
      const show = calm && (s.kind === 'hello' ? q > 0.44 : s.kind === 'sea' ? q > 0.24 && q < 0.75 : (i === 0 || scenes[i - 1].kind === 'sea' || q > 0.04) && (scenes[i + 1]?.kind === 'sea' || q < 0.95));
      if (i !== was || show !== on) {
        if (was !== i) { secs[was].removeAttribute('data-on'); links[was]?.removeAttribute('aria-current'); }
        el.toggleAttribute('data-on', show);
        links[i]?.setAttribute('aria-current', 'true');
        if (was !== i) note = -1;
        was = i; on = show;
      }
      root.style.setProperty('--all', (p / total).toFixed(4));
      const list = el.querySelectorAll<HTMLElement>('.v5-notes > div');
      if (list.length) {
        const k = clamp(Math.floor((q - 0.36) / 0.2), 0, list.length - 1);
        if (k !== note) { note = k; list.forEach((x, n) => x.toggleAttribute('data-now', n === k)); }
      }
      if (i === 1) tabs.forEach((b, n) => {
        const k = clamp((q - STAGES[n][0]) / (STAGES[n + 1][0] - STAGES[n][0]));
        b.style.setProperty('--p', k.toFixed(3));
        b.setAttribute('aria-pressed', String(k > 0 && k < 1));
      });
      if (s.kind === 'sea') {
        const k = clamp((q - 0.2) / 0.5);
        el.style.setProperty('--p', k.toFixed(4));
        el.querySelector('b')!.textContent = Math.round(s.leg!.km * k).toLocaleString('en-US');
      }
      if (s.kind === 'kit') {
        // twelve drawings, five apart, so that they do not go in reading order
        const k = (clamp(Math.floor((q - 0.06) / 0.074), 0, 11) * 5) % 12;
        if (k !== tile) { tile = k; tiles.forEach((x, n) => x.toggleAttribute('data-now', n === k)); }
      }
      const [top, foot] = sea(i, q), wet = Math.min(top - 0.95, 0.95 - foot) / 0.42 > 0.5;
      if (wet !== dark) { dark = wet; box.toggleAttribute('data-dark', wet); }
      if (flat) flood.style.clipPath = `inset(${clamp(1 - top + 0.2) * 100}% 0 ${clamp(foot + 0.2) * 100}% 0)`;
    };

    const frame = (now: number) => {
      raf = 0;
      if (gone || document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (first || still) { p = target; first = false; }
      else {
        // a link or a key can ask for somewhere far away: clear the stage, then play that scene from its start
        if (!jump && Math.abs(target - p) > 2.7) jump = true;
        if (jump && veil < 1) veil = Math.min(veil + dt / 0.32, 1);
        if (jump && veil >= 1) { const [i] = find(target); p = Math.max(starts[i], target - 1.3); stage.current?.again(i); veil = 0; jump = false; speed = 0; }
        if (!jump) {
          // follow the scroll with a little weight, and never faster than one can watch
          const d = target - p, want = clamp(d * 6.5, -5, 5);
          speed += (want - speed) * (1 - Math.exp(-dt * 14));
          p = Math.abs(d) < 0.0004 ? target : p + clamp(speed * dt, -Math.abs(d), Math.abs(d));
        }
      }
      apply();
      stage.current?.render(p, dt, jump ? veil : 0);
      if (stage.current || p !== target || jump) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    measure();
    void import('../world/stage').then((m) => {
      if (gone) return;
      stage.current = new m.Stage(canvas, still, wake);
      box.dataset.ready = '';
      measure();
    }).catch((e) => {
      // no WebGL: printed copies of the figures stand in, everything else plays
      console.info('v5: showing the still figures', e);
      flat = true; box.dataset.flat = '';
      wake();
    });

    let from: number | null = null, moved = 0;
    const at = (e: PointerEvent) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const move = (e: PointerEvent) => {
      const [x, y] = at(e);
      stage.current?.point(x, y, e.pointerType === 'mouse');
      if (from !== null) { stage.current?.drag(e.clientX - from); moved += Math.abs(e.clientX - from); from = e.clientX; }
    };
    const down = (e: PointerEvent) => { from = e.clientX; moved = 0; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); };
    const up = (e: PointerEvent) => { if (from !== null && moved < 6) { const [x, y] = at(e); stage.current?.tap(x, y); } from = null; };
    const leave = () => { from = null; stage.current?.leave(); };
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
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  return (
    <div className="v5-track" ref={track} style={{ '--n': total } as React.CSSProperties}>
      {scenes.map((s, i) => <i key={s.id} id={s.id} className="v5-mark" style={{ '--at': restOf(i) } as React.CSSProperties} />)}
      <div className="v5-stage">
        <canvas aria-hidden="true" />
        <div className="v5-flood" aria-hidden="true" />
        <div className="v5-inner">
          <div className="v5-slot" aria-hidden="true" />
          <header className="v5-head">
            <a href="#top" className="v5-brand"><Star />Eden Redona</a>
            <nav aria-label="Places">{nav.map((n) => <a key={n.id} href={`#${n.id}`}>{n.label}</a>)}</nav>
            <a className="v5-link" href={`#${hello.id}`}>{hello.nav}<Arrow /></a>
          </header>
          <main>
            <section className="v5-scene v5-hero" data-scene="top" data-on="">
              <div className="v5-copy">
                <Heading lines={hero.heading} as="h1" />
                <p>{hero.body}</p>
                <div className="v5-go">
                  <a className="v5-btn" href={`#${craft.id}`}>See the work<Arrow /></a>
                  <a className="v5-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
                </div>
              </div>
              <div className="v5-plate" data-fig="oahu"><Label of={hero.label} /><p className="v5-hint">{hero.hint}</p></div>
            </section>

            <section className="v5-scene" data-scene={craft.id}>
              <div className="v5-copy"><Heading lines={craft.heading} /><p>{craft.body}</p></div>
              <div className="v5-plate" data-fig="craft">
                <Label of={craft.label} />
                <div className="v5-tabs">
                  {craft.stages.map((t, i) => <button key={t} type="button" aria-pressed={i === 0} onClick={() => go.current(starts[1] + scenes[1].len * STAGES[i][1])}><small>{i + 1}</small>{t}</button>)}
                </div>
              </div>
            </section>

            {scenes.slice(2).map((s) => {
              const x = places[s.id];
              if (x) return (
                <section key={s.id} className="v5-scene" data-scene={s.id}>
                  <div className="v5-copy">
                    <Heading lines={x.heading} />
                    <p><b>{x.when}</b>{x.body}</p>
                    {x.notes && (
                      <dl className="v5-notes">
                        {x.notes.map((n, i) => <div key={n.title} data-now={i === 0 ? '' : undefined}><dt>{n.title}</dt><dd><span>{n.body}</span></dd></div>)}
                      </dl>
                    )}
                    {x.live && <a className="v5-link" href={x.live.href} target="_blank" rel="noreferrer">{x.live.label}<Arrow /></a>}
                  </div>
                  <div className="v5-plate" data-fig={x.fig}><Label of={x.label} /></div>
                </section>
              );
              if (s.leg) return (
                <section key={s.id} className="v5-scene v5-sea" data-scene={s.id} aria-label={`${s.leg.from} to ${s.leg.to}, ${s.leg.km.toLocaleString('en-US')} kilometres`}>
                  <p className="v5-way"><span>{s.leg.from}</span><i><Arrow /></i><span>{s.leg.to}</span></p>
                  <p className="v5-km"><b>{s.leg.km.toLocaleString('en-US')}</b> km</p>
                </section>
              );
              if (s.kind === 'kit') return (
                <section key={s.id} className="v5-scene" data-scene={s.id}>
                  <div className="v5-copy"><Heading lines={kit.heading} /><p>{kit.body}</p></div>
                  <div className="v5-plate">
                    <ul className="v5-kit">
                      {items.map((it, i) => (
                        <li key={it.name} data-now={i === 0 ? '' : undefined}>
                          <svg viewBox="-56 -56 112 112" role="img" aria-label={it.name}>{it.line && <path className="v5-ln" d={it.line} />}{it.ink && <path className="v5-ik" d={it.ink} />}</svg>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              );
              if (s.id === california.id) return (
                <section key={s.id} className="v5-scene" data-scene={s.id}>
                  <div className="v5-copy"><Heading lines={california.heading} /><p><b>{california.when}</b>{california.body}</p></div>
                  <div className="v5-plate" data-fig="california">
                    <Label of={california.label} />
                    <p className="v5-hint">{california.hint}</p>
                    <div className="v5-tabs">
                      {screens.map((t, k) => (
                        <button key={t} type="button" aria-pressed={k === marks} onClick={() => { setMarks(k); stage.current?.marks(k); }}>
                          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{k === 0 ? <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" /> : k === 1 ? <circle cx="12" cy="12" r="9" /> : k === 2 ? <path d="M2 5h20v3H2ZM2 11h20v5H2ZM2 19h20v2H2Z" /> : <path d="M4 4h16v16H4Z" />}</svg>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              );
              return (
                <section key={s.id} className="v5-scene v5-hello" data-scene={s.id}>
                  <div className="v5-copy">
                    <Heading lines={hello.heading} />
                    <p>{hello.body}</p>
                    <a className="v5-mail" href={`mailto:${site.email}`}>{site.email}</a>
                    <div className="v5-go">
                      <CopyEmail />
                      <a className="v5-link" href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn<Arrow /></a>
                      <a className="v5-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
                    </div>
                  </div>
                  <footer>
                    <p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, USGS and NOAA. <a href="/v5/credits.txt" target="_blank" rel="noreferrer">All credits</a></p>
                    <p><a href="/v4">The same places as a flight, v4</a></p>
                  </footer>
                </section>
              );
            })}
          </main>
        </div>
      </div>
    </div>
  );
}
