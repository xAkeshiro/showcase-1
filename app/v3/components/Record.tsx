import { experience, honors, skills } from '../lib/content';
import { Reveal } from './Reveal';

export function Record() {
  return (
    <section id="record" className="v3-sec v3-record" data-tone="ash">
      <Reveal className="v3-title">
        <h2>Record</h2>
        <span lang="ko" className="v3-ko" aria-hidden="true">
          기록
        </span>
      </Reveal>
      <Reveal>
        <p className="v3-claim">
          One video crossed <b>1M+ views</b>. A community grew to <b>67K signups</b>. Board decks went to roughly{' '}
          <b>40 directors</b> across four associations.
        </p>
      </Reveal>
      <Reveal>
        <h3>Experience</h3>
        <ol className="v3-exp">
          {experience.map((e) => (
            <li key={e.role}>
              <span className="v3-num">{e.years}</span>
              <b>{e.role}</b>
              <span>{e.org}</span>
            </li>
          ))}
        </ol>
      </Reveal>
      <div className="v3-record-2">
        <Reveal>
          <h3>Tools and trades</h3>
          <div className="v3-skills">
            {skills.map((s) => (
              <div key={s.title}>
                <h4>{s.title}</h4>
                <ul>
                  {s.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={90}>
          <h3>Honors</h3>
          <ul className="v3-honors">
            {honors.map((h) => (
              <li key={h.title}>
                <b>{h.title}</b>
                <span>{h.note}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
