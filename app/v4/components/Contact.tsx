import Link from 'next/link';
import { site } from '../lib/content';
import { CopyEmail } from './CopyEmail';
import { LocalTime } from './LocalTime';
import { Swatches } from './Swatches';

export function Contact() {
  return (
    <section id="contact" className="v4-contact">
      <div className="v4-letter">
        <h2>Let’s make the next one</h2>
        <p>Open for select freelance work: brand, web, motion, or all three.</p>
        <a className="v4-mail" href={`mailto:${site.email}`}>
          {site.email}
        </a>
        <div className="v4-letter-row">
          <CopyEmail />
          <a className="v4-link" href={site.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
          <a className="v4-link" href={site.resume} target="_blank" rel="noreferrer">
            Résumé
          </a>
        </div>
        <p className="v4-now">
          It’s <LocalTime /> in {site.location}.
        </p>
      </div>
      <footer className="v4-selvedge">
        <span className="v4-dots" aria-hidden="true">
          {'gabcdefh'.split('').map((k) => (
            <i key={k} style={{ background: `var(--${k})` }} />
          ))}
        </span>
        <span>© 2026 Eden Redona</span>
        <Swatches />
        <span className="v4-elsewhere">
          <Link href="/">Kurosei</Link>
          <Link href="/v3">Version 3</Link>
        </span>
      </footer>
    </section>
  );
}
