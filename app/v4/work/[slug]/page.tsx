import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClothStage } from '../../components/ClothStage';
import { Placket } from '../../components/Placket';
import { Specimen } from '../../components/Specimen';
import { figureOf, getProject, projects } from '../../lib/content';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => projects.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProject((await params).slug);
  return p ? { title: p.title, description: p.summary, openGraph: { title: p.title, description: p.summary } } : {};
}

export default async function CasePage({ params }: Props) {
  const p = getProject((await params).slug);
  if (!p) notFound();
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  const figure = figureOf(p.slug).motif;
  // the script is about 0.6em a letter, so long titles step down to stay on one line
  const fit = Math.min(0.2, 1.34 / p.title.length);
  return (
    <div className="v4-case" data-cw={p.slug}>
      <Placket away />
      <main id="v4-main" tabIndex={-1}>
        <article>
          <ClothStage
            print={p.slug}
            className="v4-case-top"
            label={
              <div style={{ '--fit': fit } as React.CSSProperties}>
                <div className="v4-label-top">
                  <p data-ink="a">{p.kind}</p>
                  <svg className="v4-label-flower" viewBox="0 0 280 280" aria-hidden="true" data-figure={figure}>
                    <use href={`/v4/motifs.svg#${figure}`} />
                  </svg>
                </div>
                <h1>
                  <span data-ink="n">{p.title}</span>
                </h1>
                <p data-ink="a">{p.years}</p>
              </div>
            }
          >
            <Link className="v4-cta v4-back" href="/v4#work">
              All work
            </Link>
          </ClothStage>
          <div className="v4-case-lead">
            <p>{p.lead}</p>
            <dl>
              <div>
                <dt>Role</dt>
                <dd>{p.role.join(', ')}</dd>
              </div>
              <div>
                <dt>Built with</dt>
                <dd>{p.stack.join(', ')}</dd>
              </div>
              {p.live && (
                <div>
                  <dt>Live</dt>
                  <dd>
                    <a className="v4-link" href={p.live.href} target="_blank" rel="noreferrer">
                      {p.live.label}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          <Specimen slug={p.slug} />
          <div className="v4-case-body">
            {p.sections.map((s) => (
              <section key={s.title}>
                <h2>{s.title}</h2>
                <p>{s.body}</p>
              </section>
            ))}
            <dl className="v4-facts">
              {p.facts.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Link className="v4-next" data-cw={next.slug} href={`/v4/work/${next.slug}`}>
            <span>
              Next
              <b>{next.title}</b>
            </span>
          </Link>
        </article>
      </main>
    </div>
  );
}
