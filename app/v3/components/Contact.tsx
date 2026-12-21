import Link from 'next/link';
import { site } from '../lib/content';
import { CopyEmail } from './CopyEmail';
import { Reveal } from './Reveal';

export function Contact() {
  return (
    <section id="contact" className="v3-contact" data-tone="blue">
      <Reveal className="v3-contact-say">
        <h2>
          Let&rsquo;s make
          <br />
          something rare.
        </h2>
        <a className="v3-mail" href={`mailto:${site.email}`}>
          {site.email}
        </a>
        <div className="v3-acts">
          <CopyEmail />
          <a className="v3-link" href={site.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
          <a className="v3-link" href={site.resume} target="_blank" rel="noreferrer">
            Résumé, PDF
          </a>
        </div>
      </Reveal>
      <div className="v3-contact-cjk" aria-hidden="true">
        <span lang="ja" className="v3-ja">
          連絡
        </span>
        <span lang="ko" className="v3-ko">
          연락
        </span>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- full-bleed silhouette */}
      <img className="v3-sil" src="/v3/silhouette.webp" alt="" width={2560} height={1440} loading="lazy" />
      <footer className="v3-foot">
        <span>© 2026 Eden Redona</span>
        <Link href="/">KUROSEI Creative Studio</Link>
        <a href="#top">Back to top</a>
      </footer>
    </section>
  );
}
