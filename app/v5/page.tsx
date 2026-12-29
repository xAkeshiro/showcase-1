import Link from 'next/link';
import { Arrow, Star } from '../v4/components/glyphs';
import { Bridge } from './components/Bridge';
import { CopyEmail } from './components/CopyEmail';
import { Craft } from './components/Craft';
import { Fade, Figure } from './components/Figure';
import { Heading } from './components/Heading';
import { Kit } from './components/Kit';
import { Leg } from './components/Leg';
import { craft, cyber, hello, hero, kikaru, kit, legs, nav, sacramento, seattle, site, tokyo, type Place } from './lib/content';

const alts: Record<string, string> = {
  cyberpatriot: 'Koko Crater in contour lines, with a podium holding the numbers 1 and 2',
  kikaru: 'The Kikaru K standing over Diamond Head',
  seattle: 'The Space Needle over Puget Sound, with Mount Rainier behind it',
  tokyo: 'Tokyo Tower beside Tokyo Bay, with Mount Fuji behind it',
};

function Copy({ s }: { s: Place }) {
  return (
    <div className="v5-copy">
      <Heading lines={s.heading} />
      <p><b>{s.when}</b>{s.body}</p>
      {s.live && <a className="v5-link" href={s.live.href} target="_blank" rel="noreferrer">{s.live.label}<Arrow /></a>}
    </div>
  );
}
function Notes({ s }: { s: Place }) {
  return (
    <dl className="v5-notes">
      {s.notes!.map((x) => (
        <div key={x.title}><dt>{x.title}</dt><dd>{x.body}</dd></div>
      ))}
    </dl>
  );
}
/** words beside a figure */
function Side({ s, flip }: { s: Place; flip?: boolean }) {
  return (
    <section id={s.id} className="v5-side" data-flip={flip || undefined}>
      <Copy s={s} />
      <Figure id={s.fig} label={s.label} alt={alts[s.id]} />
      {s.notes && <Notes s={s} />}
    </section>
  );
}

export default function Page() {
  return (
    <>
      <a className="v5-skip" href="#oahu">Skip to the work</a>
      <header className="v5-head">
        <Link href="/v5" className="v5-brand"><Star />Eden Redona</Link>
        <nav aria-label="Places">{nav.map((n) => <a key={n.id} href={`#${n.id}`}>{n.label}</a>)}</nav>
        <a className="v5-link" href={`#${hello.id}`}>{hello.nav}<Arrow /></a>
      </header>
      <main>
        <section className="v5-hero">
          <div className="v5-copy">
            <Heading lines={hero.heading} as="h1" />
            <p>{hero.body}</p>
            <div className="v5-go">
              <a className="v5-btn" href={`#${craft.id}`}>See the work<Arrow /></a>
              <a className="v5-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
            </div>
          </div>
          <Figure id="oahu" label={hero.label} alt="Oahu as a round piece of map: contour lines for the land, plus signs for the sea">
            <p className="v5-hint">{hero.hint}</p>
          </Figure>
        </section>

        <section id={craft.id} className="v5-full">
          <div className="v5-row"><Heading lines={craft.heading} /><p>{craft.body}</p></div>
          <Craft />
        </section>

        <Side s={cyber} flip />
        <Side s={kikaru} />

        <Leg {...legs.seattle} />
        <Side s={seattle} flip />
        <Leg {...legs.tokyo} />
        <Side s={tokyo} />
        <Leg {...legs.sacramento} />

        <section id={sacramento.id} className="v5-full">
          <div className="v5-row"><Heading lines={sacramento.heading} /><p><b>{sacramento.when}</b>{sacramento.body}</p></div>
          <Bridge />
        </section>

        <section id={kit.id} className="v5-full">
          <div className="v5-row"><Heading lines={kit.heading} /><p>{kit.body}</p></div>
          <Kit />
        </section>

        <Fade />
        <section id={hello.id} className="v5-hello">
          <Heading lines={hello.heading} />
          <p>{hello.body}</p>
          <a className="v5-mail" href={`mailto:${site.email}`}>{site.email}</a>
          <div className="v5-go">
            <CopyEmail />
            <a className="v5-link" href={site.linkedin} target="_blank" rel="noreferrer">LinkedIn<Arrow /></a>
            <a className="v5-link" href={site.resume} target="_blank" rel="noreferrer">Résumé<Arrow /></a>
          </div>
          <footer>
            <p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, USGS and NOAA. <a href="/v5/credits.txt" target="_blank" rel="noreferrer">All credits</a></p>
            <p><Link href="/v4">The same places as a flight, v4</Link></p>
          </footer>
        </section>
      </main>
    </>
  );
}
