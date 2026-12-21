import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CaseSpecimen } from '../../components/CaseSpecimen';
import { Reveal } from '../../components/Reveal';
import { getProject, projects } from '../../lib/content';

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
  return (
    <article className="v3-case">
      <header className="v3-case-head" data-tone="ash">
        <Link className="v3-link" href="/v3#work">
          All work
        </Link>
        <h1>{p.title}</h1>
        <p className="v3-case-lead">{p.lead}</p>
        <dl>
          <div>
            <dt>{p.kind}</dt>
            <dd className="v3-num">{p.years}</dd>
          </div>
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
                <a className="v3-link" href={p.live.href} target="_blank" rel="noreferrer">
                  {p.live.label}
                </a>
              </dd>
            </div>
          )}
        </dl>
      </header>
      <figure className="v3-case-screen" data-tone="ink">
        <CaseSpecimen slug={p.slug} />
        <figcaption>{p.hint}</figcaption>
      </figure>
      <div className="v3-case-body" data-tone="ash">
        {p.sections.map((s) => (
          <Reveal key={s.title} className="v3-case-sec">
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </Reveal>
        ))}
        <Reveal>
          <dl className="v3-facts">
            {p.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
      <Link className="v3-next" data-tone="blue" href={`/v3/work/${next.slug}`}>
        <span>Next</span>
        <b>{next.title}</b>
      </Link>
    </article>
  );
}
