'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { indexOf, site, stops, type StopId } from '../lib/content';
import { course, maps, type LatLon } from '../lib/geo';
import { heading, sites } from '../world/shots';
import type { World } from '../world/world';
import { Arrow, Bridge, Needle, Star, Tower } from './glyphs';
import { CopyEmail } from './CopyEmail';
import { Dossier } from './Dossier';
import { Plates } from './Plates';
import { Title } from './Title';

const LAST = stops.length - 1;
const LIKES = indexOf('likes');
/** the other cities, as signposts off the coast of the island */
const away = sites.filter((s) => s.map !== 'oahu').map((s) => ({ s, km: Math.round(course(maps.oahu.home, maps[s.map].home).km) }));
const place: Record<string, string> = { seattle: 'Seattle', tokyo: 'Tokyo', 'art-code': 'Sacramento' };
/** where each signpost stands, km east and north of the island: wide screens, tall screens */
const posts: Record<string, [[number, number], [number, number]]> = {
  seattle: [[28, 43], [9, 57]],
  tokyo: [[-42, 21], [-23, 36]],
  'art-code': [[30, 23], [31, 38]],
};
const homeOf = (i: number): LatLon | null => (stops[i].id === 'likes' ? null : maps[stops[i].map].home);
const none = () => () => {};

/** #kikaru is a stop, #kikaru/more is its story */
function read(hash: string) {
  const [id, more] = hash.replace('#', '').split('/');
  const i = Math.max(indexOf(id), 0);
  return { i, open: more === 'more' && !!stops[i].story };
}

export function Atlas() {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [zenith, setZenith] = useState('');
  const [route, setRoute] = useState<{ key: number; km: number; bearing: number } | null>(null);
  const [plateTone, setPlateTone] = useState<'paper' | 'ink'>('ink');
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const trace = useRef<HTMLDivElement>(null);
  const overhead = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const now = useRef({ at: 0, open: false });
  const live = useSyncExternalStore(none, () => true, () => false);

  const show = useCallback((i: number, more = false, how: 'push' | 'replace' | 'none' = 'replace') => {
    const was = now.current;
    if (was.at === i && was.open === more) return;
    now.current = { at: i, open: more };
    setAt(i);
    setOpen(more);
    const id = stops[i].id;
    const w = world.current;
    const a = homeOf(was.at), b = homeOf(i);
    if (w && a && b && a !== b) {
      const c = course(a, b);
      setRoute((r) => ({ key: (r?.key ?? 0) + 1, km: Math.round(c.km), bearing: c.bearing }));
    } else setRoute(null);
    if (id === 'likes') {
      // the plates slide over the map, which then waits underneath
      w?.go(id);
      setTimeout(() => { if (now.current.at === LIKES) w?.sleep(true); }, 900);
    } else {
      w?.plate(false);
      w?.sleep(false);
      w?.go(id, more);
    }
    const url = i ? `#${id}${more ? '/more' : ''}` : location.pathname;
    if (how === 'push') history.pushState(null, '', url);
    else if (how === 'replace') history.replaceState(null, '', url);
  }, []);
  const step = useCallback((d: number) => {
    const i = Math.min(Math.max(now.current.at + d, 0), LAST);
    if (!now.current.open) show(i);
  }, [show]);

  // ---- the map
  useEffect(() => {
    const el = canvas.current!;
    const start = read(location.hash);
    now.current = { at: start.i, open: start.open };
    let w: World | null = null, gone = false;
    let shown: number | null = null;
    void (async () => {
      try {
        const { World } = await import('../world/world');
        if (gone) return;
        w = new World(el, {
          ready: () => setReady(true),
          zenith: setZenith,
          trace: (h, x, y) => {
            const t = trace.current;
            if (!t) return;
            if (h === null) { if (shown !== null) { t.style.opacity = '0'; shown = null; } return; }
            if (h !== shown) t.firstElementChild!.textContent = String(h);
            if (shown === null) t.style.opacity = '1';
            shown = h;
            t.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          },
        }, { still: matchMedia('(prefers-reduced-motion: reduce)').matches });
        world.current = w;
        const pin = (k: string) => els.current.get(k) ?? null;
        for (const s of sites) {
          if (s.map === 'oahu') w.anchor(s.id, pin(s.id), s.map, s.at);
          else w.signpost(s.id, pin(s.id), s.at!, ...posts[s.id]);
          w.anchor(`l-${s.id}`, pin(`l-${s.id}`), s.map, s.label!.at);
        }
        w.zenithEl = overhead.current;
        await w.load(stops[now.current.at].id, now.current.open);
        if (now.current.at === LIKES) w.sleep(true);
      } catch (e) {
        // no WebGL: a still picture of the island stands in, everything else works
        console.info('v4: showing the still map', e);
        w?.dispose();
        world.current = null;
        if (!gone) { setFlat(true); setReady(true); }
      }
    })();
    const size = () => w?.resize();
    addEventListener('resize', size);
    return () => {
      gone = true;
      removeEventListener('resize', size);
      w?.dispose();
      world.current = null;
    };
  }, []);

  // ---- ways to move
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const { i, open } = read(location.hash);
      if (i) { setAt(i); setOpen(open); }
    });
    const pop = () => {
      const { i, open } = read(location.hash);
      show(i, open, 'none');
    };
    let sum = 0, last = 0, lock = 0, trail = 0, spent = false;
    const wheel = (e: WheelEvent) => {
      if (now.current.open || e.ctrlKey) return;
      e.preventDefault();
      const t = performance.now();
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, a = Math.abs(d);
      // a trackpad keeps coasting after one push: only a pause or a fresh push counts again
      const fresh = t - last > 220 || (t > lock && (a > trail * 1.8 + 8 || (a >= 80 && t > lock + 500)));
      if (spent && fresh) { spent = false; sum = 0; }
      trail = t - last > 220 ? a : trail * 0.7 + a * 0.3;
      last = t;
      if (spent || t < lock) return;
      sum += d;
      if (Math.abs(sum) > 36) { step(Math.sign(sum)); sum = 0; spent = true; lock = t + 800; }
    };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (now.current.open) { if (e.key === 'Escape') show(now.current.at); return; }
      const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (d) { e.preventDefault(); step(d); }
      else if (e.key === 'Home') show(0);
      else if (e.key === 'End') show(LAST);
    };
    let sx = 0, sy = 0, touch = false;
    const down = (e: TouchEvent) => { touch = e.touches.length === 1; sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
    const up = (e: TouchEvent) => {
      if (!touch || now.current.open) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 46) return;
      step(Math.abs(dy) > Math.abs(dx) ? -Math.sign(dy) : -Math.sign(dx));
    };
    addEventListener('popstate', pop);
    addEventListener('hashchange', pop);
    addEventListener('wheel', wheel, { passive: false });
    addEventListener('keydown', key);
    addEventListener('touchstart', down, { passive: true });
    addEventListener('touchend', up, { passive: true });
    return () => {
      cancelAnimationFrame(id);
      removeEventListener('popstate', pop);
      removeEventListener('hashchange', pop);
      removeEventListener('wheel', wheel);
      removeEventListener('keydown', key);
      removeEventListener('touchstart', down);
      removeEventListener('touchend', up);
    };
  }, [show, step]);

  // closing a project hands the focus back to the button that opened it
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) document.querySelector<HTMLElement>('.v4-stop[data-on] .v4-btn')?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  const stop = stops[at];
  const next = at === LAST ? stops[0] : stops[at + 1];
  const tone = open || (stop.id === 'likes' && plateTone === 'ink') ? 'ink' : 'paper';
  const hold = (k: string) => (el: HTMLElement | null) => { if (el) els.current.set(k, el); else els.current.delete(k); };
  const link = (id: StopId) => ({
    href: `#${id}`,
    onClick: (e: React.MouseEvent) => { e.preventDefault(); show(indexOf(id)); },
  });

  return (
    <main
      className="v4-atlas"
      data-at={stop.id}
      data-site={!!stop.at || undefined}
      data-route={!!route || undefined}
      data-open={open || undefined}
      data-ready={ready || undefined}
      data-flat={flat || undefined}
      data-tone={tone}
      onPointerMove={(e) => world.current?.pointer(e.clientX, e.clientY, e.pointerType === 'mouse' && (e.target as Element) === canvas.current)}
      onPointerLeave={() => world.current?.leave()}
    >
      <canvas ref={canvas} className="v4-map" aria-hidden="true" onClick={(e) => { if (world.current?.tap(e.clientX, e.clientY) && stop.story && !open) show(at, true, 'push'); }} />
      <div className="v4-trace" ref={trace} aria-hidden="true"><b>0</b> m</div>

      {/* the names on the island, which are also the way in */}
      <div className="v4-pins">
        {sites.filter((s) => s.map === 'oahu').map((s) => (
          <a key={s.id} {...link(s.id)} className="v4-pin" data-pin={s.id} tabIndex={at === 0 ? 0 : -1} ref={hold(s.id)}>
            <Star />
            <span>{s.name}</span>
          </a>
        ))}
        {away.map(({ s, km }) => (
          <a key={s.id} {...link(s.id)} className="v4-pin v4-far" data-pin={s.id} tabIndex={at === 0 ? 0 : -1} ref={hold(s.id)}>
            <i><Arrow /></i>
            <em>{s.id === 'tokyo' ? <Tower /> : s.id === 'seattle' ? <Needle /> : <Bridge />}</em>
            <span>{place[s.id]} <small>{km.toLocaleString('en-US')} km</small></span>
          </a>
        ))}
        {sites.map((s) => (
          <span key={s.id} className="v4-peak" data-high={s.label!.high || undefined} data-here={(s.id === stop.id && !open) || undefined} ref={hold(`l-${s.id}`)} aria-hidden="true">
            <span>{s.label!.text}</span>
          </span>
        ))}
      </div>
      {route && (
        <div key={route.key} className="v4-route" style={{ '--b': `${route.bearing}deg` } as React.CSSProperties} aria-hidden="true">
          <i><Arrow /></i>
          <b>{route.km.toLocaleString('en-US')} km</b>
        </div>
      )}
      <div className="v4-overhead" ref={overhead} aria-hidden="true"><span>{zenith}</span></div>

      {stops.map((s, i) => {
        const on = i === at;
        return (
          <section key={s.id} className={`v4-stop v4-s-${s.id}`} data-on={on || undefined} aria-label={s.name} inert={live && (!on || open)}>
            {s.id === 'likes' ? (
              <Plates on={on} world={world} tone={setPlateTone} />
            ) : (
              <div className="v4-copy">
                <Title lines={s.title} as={i ? 'h2' : 'h1'} />
                <p className="v4-line">
                  {s.tag && <b>{s.tag}</b>}
                  {s.line}
                </p>
                {s.story && (
                  <button type="button" className="v4-btn" onClick={() => show(i, true, 'push')}>
                    {s.story.open}
                  </button>
                )}
                {s.id === 'contact' && (
                  <div className="v4-hello">
                    <a className="v4-mail" href={`mailto:${site.email}`}>{site.email}</a>
                    <p>
                      <CopyEmail />
                      <a href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
                      <a href={site.resume} target="_blank" rel="noreferrer">Résumé</a>
                    </p>
                    {zenith && <p className="v4-now">The blue star is {zenith}, the brightest one near the top of the sky over Honolulu right now.</p>}
                    <p className="v4-credit">
                      Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, USGS and NOAA. <a href="/v4/credits.txt" target="_blank" rel="noreferrer">All credits</a>
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      {stop.story && <Dossier key={stop.id} project={stop.story} on={open} close={() => show(at, false)} />}

      <header className="v4-hud">
        <a {...link('island')} className="v4-brand" aria-label="Eden Redona, back to the island">
          <Star />
          <span>Eden Redona</span>
        </a>
        <nav className="v4-scale" aria-label="Stops">
          <ol>
            {stops.map((s, i) => (
              <li key={s.id}>
                <a {...link(s.id)} aria-current={i === at ? 'page' : undefined}>
                  <span>{s.name}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <a {...link(next.id)} className="v4-next">
        <span>{at === LAST ? 'Back to the island' : next.name}</span>
        <i style={{ transform: `rotate(${heading(stop.id, next.id)}deg)` }}>
          <Arrow />
        </i>
      </a>
      <p className="v4-sr" aria-live="polite">{stop.name}</p>
    </main>
  );
}
