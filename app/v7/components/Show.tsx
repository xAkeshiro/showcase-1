'use client';

import { useEffect, useRef, useState } from 'react';
import { items } from '../../v5/lib/kit';
import { firstOf, LAST, length, markNames, scenes, site, steps, stops, toStep } from '../lib/content';
import { cutPaths } from '../lib/cut';
import { arc, ARC, sizeOf, type FormId, type PlaceId } from '../world/forms';
import type { Marks, Spot } from '../world/marks';
import { CopyEmail } from './CopyEmail';
import { Arrow, Corner, Star } from './glyphs';

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
/** scroll to picture: each thing stands still for a while, then the marks move on */
const picture = (p: number) => { const i = Math.floor(p); return i + clamp((p - i - 0.3) / 0.4); };
const sky: Record<string, number> = { hello: 1, 'to-seattle': 0.7, 'to-tokyo': 0.7, 'to-california': 0.7 };
/** scenes that are looked at the way v7 began: a frame round the thing, and a note beside it */
const framed = (scene: number) => scenes[scene].id === 'california';
/** a jump goes straight there, or comes out of the plain grid when the page opens */
interface Jump { from: number | null; to: number; k: number }

/** the header; a second one, for the eye only, wears the old colours while the ground changes */
function Head({ ghost = false }: { ghost?: boolean }) {
  return (
    <div className={`v7-top${ghost ? ' v7-ghost' : ''}`} data-ground="paper" aria-hidden={ghost || undefined} inert={ghost || undefined}>
      <header className="v7-head">
        <a href="#top" className="v7-brand"><Star />Eden Redona</a>
        <nav className="v7-nav" aria-label="Main">{scenes.filter((s) => s.nav).map((s) => <a key={s.id} href={`#${s.id}`}>{s.nav}</a>)}</nav>
        <a className="v7-link" href="#hello">Say hello<Arrow /></a>
      </header>
    </div>
  );
}

export function Show() {
  const track = useRef<HTMLDivElement>(null), marks = useRef<Marks | null>(null), go = useRef<(step: number) => void>(() => {});
  const [kind, setKind] = useState(0);

  useEffect(() => {
    const root = track.current!, box = root.querySelector<HTMLElement>('.v7-stage')!, canvas = root.querySelector('canvas')!;
    const secs = scenes.map((s) => root.querySelector<HTMLElement>(`[data-scene="${s.id}"]`)!), copies = secs.map((s) => s.querySelector<HTMLElement>('.v7-copy, .v7-trip')!), panels = secs.map((s) => s.querySelector<HTMLElement>('.v7-kit') ?? undefined);
    const notes = secs.map((s) => [...s.querySelectorAll<HTMLElement>('.v7-notes > li, .v7-list > li')]), links = scenes.map((s) => [...root.querySelectorAll<HTMLElement>(`.v7-nav a[href="#${s.id}"]`)]), [ghost, head] = [...root.querySelectorAll<HTMLElement>('.v7-top')];
    const frameEl = root.querySelector<HTMLElement>('.v7-frame')!, corners = [...frameEl.children] as HTMLElement[];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let unit = 1, W = 1, H = 1, mid = 0, target = 0, cur = 0, moved = -9999, jump: Jump | null = null;
    let raf = 0, last = 0, gone = false, idle = 0;
    // the page arrives with its first scene on
    let was = 0, on = true, note = -1, noteOn = false;
    let words: [number, number, number, number][] = [];
    const trips = secs.map((s) => ({ way: s.querySelector<HTMLElement>('.v7-plane'), km: s.querySelector<HTMLElement>('.v7-km b') })), cells = [...root.querySelectorAll<HTMLElement>('.v7-kit > li')];
    let tops = '', way = 0, lit = 0, beat = 0;
    const fr = { x: 0, y: 0, w: 0, h: 0, open: 1 };

    const read = () => { target = toStep(-root.getBoundingClientRect().top / unit); };
    const scroll = () => { read(); moved = performance.now(); wake(); };
    go.current = (i) => window.scrollTo({ top: scrollY + root.getBoundingClientRect().top + stops[i] * unit, behavior: 'instant' });

    /** where a thing stands, and how big it is there */
    const spot = (i: number, f: FormId): Spot => {
      const s = scenes[steps[i].scene], [hw, hh] = sizeOf(f), kind = s.id === 'top' ? 'hero' : s.leg ? 'trip' : s.place ? 'place' : 'framed', base = { ground: s.ground, sky: sky[s.id] ?? 0 };
      if (kind === 'trip') return { ...base, x: 0.5 * W, y: (mid ? 0.4 : 0.36) * H, unit: Math.min((mid ? 0.4 : 0.31) * W, 560) };
      // low: a phone held sideways, or a very low window
      const low = !mid && H <= 520, top = mid ? (H < 720 ? 70 : 88) + (kind === 'place' ? 14 : 0) : 84, room = mid ? (mid * H - top) / 2 : 0;
      const [x, y, rx, ry] = mid ? [0.5 * W, top + room, 0.44 * W, room * (H < 600 ? 0.86 : 0.95)]
        : kind === 'hero' ? [0.71 * W, 0.47 * H, 0.269 * W, 0.37 * H]
        : kind === 'place' ? [0.69 * W, (low ? 0.57 : 0.53) * H, 0.27 * W, (low ? 0.36 : 0.37) * H]
        : [0.58 * W, (low ? 0.55 : 0.485) * H, 0.19 * W, (low ? 0.29 : 0.33) * H];
      return { ...base, x, y, unit: Math.min(rx / (hw || 1), ry / (hh || 1)) };
    };
    const seen = () => {
      const b = box.getBoundingClientRect(), of = (e?: HTMLElement): [number, number, number, number] => { if (!e) return [-999, -999, -999, -999]; const r = e.getBoundingClientRect(); return [r.left - b.left, r.top - b.top, r.right - b.left, r.bottom - b.top]; };
      words = [of(copies[was]), panels[was] ? of(panels[was]) : noteOn && note >= 0 && framed(was) ? of(notes[was][steps[note].at]) : [-999, -999, -999, -999]];
    };
    const measure = () => {
      unit = Math.max((root.offsetHeight - box.offsetHeight) / length, 1);
      W = box.clientWidth; H = box.clientHeight; mid = parseFloat(getComputedStyle(box).getPropertyValue('--mid')) / 100 || 0;
      marks.current?.view(W, H);
      note = -1; noteOn = false; fr.w = 0;
      read(); wake();
    };

    /** the words and the frame follow what is being drawn */
    const apply = (dt: number) => {
      const near = jump ? (jump.k > 0.72 || jump.from === null ? jump.to : jump.from ?? jump.to) : Math.round(cur), off = jump ? (jump.k > 0.72 ? 0 : 1) : Math.abs(cur - near);
      const s = steps[near].scene, there = jump ? steps[jump.from ?? jump.to].scene === steps[jump.to].scene : steps[Math.floor(cur)].scene === steps[Math.min(Math.floor(cur) + 1, LAST)].scene;
      const show = off < 0.22 || there;
      if (s !== was || show !== on) {
        if (s !== was) { secs[was].removeAttribute('data-on'); links[was].forEach((e) => e.removeAttribute('aria-current')); links[s].forEach((e) => e.setAttribute('aria-current', 'true')); frameEl.dataset.ground = scenes[s].ground; }
        secs[s].toggleAttribute('data-on', show);
        was = s; on = show; seen();
      }
      const full = off < 0.06;
      if (near !== note || full !== noteOn) {
        const { x, y, unit: u } = spot(near, steps[near].form), [hw, hh] = sizeOf(steps[near].form);
        if (near !== note) { notes[s].forEach((e, i) => e.toggleAttribute('data-now', i === steps[near].at)); box.style.setProperty('--nx', `${(x + hw * u + (W > 1200 ? 58 : H <= 520 ? 24 : 40)).toFixed(1)}px`); box.style.setProperty('--ny', `${y.toFixed(1)}px`); }
        notes[s][steps[near].at]?.toggleAttribute('data-on', full);
        frameEl.toggleAttribute('data-on', full && framed(s));
        if (!fr.w) Object.assign(fr, { x, y, w: hw * u, h: hh * u });
        note = near; noteOn = full; seen();
      }
      // the frame closes in on it when it is finished
      const { x, y, unit: u } = spot(near, steps[near].form), [hw, hh] = sizeOf(steps[near].form), k = still ? 1 : 1 - Math.exp(-dt * 8);
      fr.x += (x - fr.x) * k; fr.y += (y - fr.y) * k; fr.w += (hw * u - fr.w) * k; fr.h += (hh * u - fr.h) * k; fr.open += ((full ? 0 : 1) - fr.open) * k;
      const pad = (mid || H <= 520 ? 5 : 16) + fr.open * 34;
      corners.forEach((c, i) => { const l = i === 0 || i === 3 ? -1 : 1, t = i < 2 ? -1 : 1; c.style.transform = `translate3d(${(fr.x + l * (fr.w + pad)).toFixed(1)}px, ${(fr.y + t * (fr.h + pad)).toFixed(1)}px, 0) rotate(${i * 90}deg)`; });
      root.style.setProperty('--all', (clamp(-root.getBoundingClientRect().top / unit / length)).toFixed(4));
      // on the way: how far one is follows the scroll
      const leg = scenes[s].leg, trip = trips[s];
      if (leg && trip.way && trip.km) {
        const to = still ? 1 : clamp((target - (near - 0.34)) / 0.68), { unit: u } = spot(near, 'route');
        way = still || Math.abs(to - way) < 0.0005 || off > 0.5 ? to : way + (to - way) * (1 - Math.exp(-dt * 9));
        const px = way * 2 - 1;
        trip.way.style.transform = `translate3d(${(spot(near, 'route').x + px * u).toFixed(1)}px, ${(spot(near, 'route').y - arc(px) * u).toFixed(1)}px, 0) rotate(${(90 + (Math.atan(2 * ARC * px) * 180) / Math.PI).toFixed(2)}deg)`;
        trip.km.textContent = Math.round(leg.km * way).toLocaleString('en-US');
      } else way = 0;
      // the drawings light up one after the other
      if (scenes[s].id === 'likes' && show && !still && (beat += dt) > 1.1) { beat = 0; cells[lit].removeAttribute('data-now'); lit = (lit + 1) % cells.length; cells[lit].setAttribute('data-now', ''); }
    };

    /** the header changes colour exactly where the ground does */
    const crown = (from: number, to: number, t: number) => {
      const a = scenes[steps[from].scene].ground, b = scenes[steps[to].scene].ground, whole = a === b || t <= 0 || t >= 1, now = t <= 0 && a !== b ? a : b, key = whole ? now : `${a}${b}${t.toFixed(4)}`;
      if (key === tops) return;
      tops = key; head.dataset.ground = now; ghost.dataset.ground = a; ghost.style.display = whole ? 'none' : 'block';
      const [on, off] = whole ? ['', ''] : cutPaths(W, H, t);
      head.style.clipPath = on; ghost.style.clipPath = off;
    };

    const frame = (now: number) => {
      raf = 0;
      if (gone || document.hidden) return;
      // a frame's own time can be a little earlier than the clock that woke it
      const dt = clamp((now - last) / 1000, 0, 0.1);
      last = now;
      // left alone between two things, it finishes the nearer one
      const goal = now - moved > 170 ? Math.round(target) : picture(target);
      if (still) { cur = Math.round(target); jump = null; }
      else if (jump) { jump.k += dt / (jump.from === null ? 1.7 : 1.15); if (jump.k >= 1) { cur = jump.to; jump = null; } }
      else if (Math.abs(goal - cur) > 1.6) jump = { from: Math.round(cur), to: Math.round(goal), k: 0 };
      else { const d = goal - cur; cur = Math.abs(d) < 0.002 ? goal : cur + clamp(d * (1 - Math.exp(-dt * 8)), -2.2 * dt, 2.2 * dt); }
      apply(dt);
      const m = marks.current, i = Math.floor(cur);
      if (jump && jump.from !== null && m) crown(jump.from, jump.to, jump.k); else if (jump || !m) crown(note, note, 1); else crown(i, Math.min(i + 1, LAST), cur - i);
      if (m) {
        const a = jump ? jump.from ?? jump.to : i, b = jump ? jump.to : Math.min(i + 1, LAST), fa = jump && jump.from === null ? 'field' : steps[a].form, fb = steps[b].form;
        m.render({ a: fa, b: fb, t: jump ? jump.k : cur - i, at: (f, second) => spot(second ? b : a, f), words, way: way * 2 - 1 }, dt);
        if (box.dataset.ready === undefined) box.dataset.ready = '';
      }
      if (m ? !still || m.busy : jump || Math.abs(goal - cur) > 0 || now - moved < 400) raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    measure();
    cur = Math.round(target);
    void Promise.all([import('../world/marks'), import('../world/forms')]).then(async ([m, f]) => {
      // the place that is needed first is waited for; the others come behind it
      const first = steps[Math.round(target)].form, get = (id: PlaceId) => f.fetchPlace(id).then(() => marks.current?.arrived(id), (e) => console.info('v7: a place is missing', e));
      const want = f.placeIds.find((id) => id === first) ?? 'island';
      await get(want);
      if (gone) return;
      f.placeIds.filter((id) => id !== want).forEach(get);
      marks.current = new m.Marks(canvas, still);
      if (!still) jump = { from: null, to: Math.round(target), k: 0 };
      measure();
      const more = () => { if (!gone && marks.current?.prepare()) idle = window.setTimeout(more, 40); };
      idle = window.setTimeout(more, 1900);
    }).catch((e) => {
      // no WebGL2: printed copies stand in, the words still play
      console.info('v7: showing the still pictures', e);
      box.dataset.flat = '';
      wake();
    });

    const pos = (e: PointerEvent) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const move = (e: PointerEvent) => { marks.current?.point(...pos(e), e.pointerType === 'mouse'); };
    const down = (e: PointerEvent) => { if (e.button === 0) marks.current?.grab(...pos(e)); };
    const drop = () => marks.current?.drop();
    const leave = () => marks.current?.leave();
    // tabbing into a scene that is not on brings it on
    const focus = (e: FocusEvent) => { const el = (e.target as HTMLElement).closest<HTMLElement>('[data-scene]'); if (el && steps[Math.round(target)].scene !== secs.indexOf(el)) go.current(firstOf(el.dataset.scene!)); };

    addEventListener('scroll', scroll, { passive: true });
    addEventListener('resize', measure);
    document.addEventListener('visibilitychange', wake);
    void document.fonts?.ready.then(() => { if (!gone) seen(); });
    box.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down); addEventListener('pointerup', drop); addEventListener('pointercancel', leave); box.addEventListener('pointerleave', leave);
    root.addEventListener('focusin', focus);
    return () => {
      gone = true;
      cancelAnimationFrame(raf); clearTimeout(idle);
      removeEventListener('scroll', scroll); removeEventListener('resize', measure); document.removeEventListener('visibilitychange', wake);
      box.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down); removeEventListener('pointerup', drop); removeEventListener('pointercancel', leave); box.removeEventListener('pointerleave', leave);
      root.removeEventListener('focusin', focus);
      marks.current?.dispose();
      marks.current = null;
    };
  }, []);

  return (
    <div className="v7-track" ref={track} style={{ '--n': length.toFixed(2) } as React.CSSProperties}>
      {scenes.map((s) => <i key={s.id} id={s.id} className="v7-mark" style={{ '--at': stops[firstOf(s.id)].toFixed(2) } as React.CSSProperties} />)}
      <div className="v7-stage">
        <canvas aria-hidden="true" />
        <div className="v7-inner">
          <div className="v7-frame" data-ground="paper" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i}><Corner /></i>)}</div>
          <Head ghost />
          <Head />
          <main>
            {scenes.map((s, n) => {
              const Tag = n ? 'h2' : 'h1', from = firstOf(s.id);
              if (s.leg) return (
                <section key={s.id} className="v7-scene v7-is-trip" data-scene={s.id} data-ground={s.ground} aria-label={`${s.leg.from} to ${s.leg.to}, ${s.leg.km.toLocaleString('en-US')} kilometres`}>
                  <i className="v7-plane" aria-hidden="true"><Arrow /></i>
                  <div className="v7-trip">
                    <p className="v7-ends"><span>{s.leg.from}</span><span>{s.leg.to}<small>{s.leg.when}</small></span></p>
                    <p className="v7-km"><b>{s.leg.km.toLocaleString('en-US')}</b> km</p>
                  </div>
                </section>
              );
              return (
                <section key={s.id} className={`v7-scene v7-is-${s.id}`} data-scene={s.id} data-ground={s.ground} data-on={n ? undefined : ''}>
                  {s.place && <p className="v7-place"><span>{s.place[0]}</span><span>{s.place[1]}</span></p>}
                  <div className="v7-copy">
                    {s.heading && <Tag className="v7-h"><span>{s.heading[0]}</span> <em><span>{s.heading[1]}</span></em></Tag>}
                    <p>{s.when && <b>{s.when}</b>}{s.body}</p>
                    {s.id !== 'california' && s.steps[0].title && (
                      <ol className="v7-list">
                        {s.steps.map((x, i) => (
                          <li key={x.title} data-now={i ? undefined : ''}>
                            <button type="button" onClick={() => go.current(from + i)}>{x.title}</button>
                            <div><p>{x.body}</p></div>
                          </li>
                        ))}
                      </ol>
                    )}
                    {s.live && <a className="v7-link" href={s.live.href} target="_blank" rel="noreferrer">{s.live.label}<Arrow /></a>}
                    {s.id === 'top' && (
                      <div className="v7-go">
                        <a className="v7-btn" href="#oahu">See the work<Arrow /></a>
                        <a className="v7-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
                      </div>
                    )}
                    {s.id === 'california' && (
                      <div className="v7-kinds">
                        {markNames.map((t, k) => (
                          <button key={t} type="button" aria-pressed={k === kind} onClick={() => { setKind(k); marks.current?.marks(k); }}>
                            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{k === 0 ? <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" /> : k === 1 ? <circle cx="12" cy="12" r="8" /> : k === 2 ? <path d="M2 9h20v6H2Z" /> : <path d="M5 5h14v14H5Z" />}</svg>
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                    {s.id === 'hello' && (
                      <>
                        <a className="v7-mail" href={`mailto:${site.email}`}>{site.email}</a>
                        <div className="v7-go">
                          <CopyEmail />
                          <a className="v7-link" href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn<Arrow /></a>
                          <a className="v7-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
                        </div>
                        <p className="v7-credit">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, USGS and NOAA. <a href="/v7/credits.txt" target="_blank" rel="noreferrer">All credits</a></p>
                      </>
                    )}
                  </div>
                  {s.id === 'likes' && (
                    <ul className="v7-kit">
                      {items.map((it, i) => (
                        <li key={it.name} data-now={i === 0 ? '' : undefined}>
                          <svg viewBox="-56 -56 112 112" role="img" aria-label={it.name}>{it.line && <path className="v7-ln" d={it.line} />}{it.ink && <path className="v7-ik" d={it.ink} />}</svg>
                        </li>
                      ))}
                    </ul>
                  )}
                  {s.id === 'california' && (
                    <ol className="v7-notes">
                      {s.steps.map((x, i) => (
                        <li key={x.form} data-now={i ? undefined : ''}>
                          <div className="v7-ticks">{s.steps.map((y, j) => <button key={y.form} type="button" aria-label={y.title} aria-current={i === j ? 'step' : undefined} onClick={() => go.current(from + j)} />)}</div>
                          <h3>{x.title}</h3>
                          {x.body && <p>{x.body}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              );
            })}
          </main>
        </div>
      </div>
    </div>
  );
}
