import { experience, honors, site, skills } from '../lib/content';

/** Printed on the wrong side of the cloth, where the colours go quiet. */
export function Record() {
  return (
    <section id="record" className="v4-record">
      <div className="v4-record-main">
        <h2>Record</h2>
        <ol className="v4-jobs">
          {experience.map((e) => (
            <li key={e.role}>
              <span className="v4-years">{e.years}</span>
              <h3>{e.role}</h3>
              <p>{e.org}</p>
            </li>
          ))}
        </ol>
        <h3 className="v4-sub">Honors and certificates</h3>
        <ul className="v4-honors">
          {honors.map((h) => (
            <li key={h.title}>
              <b>{h.title}</b>
              <span>{h.note}</span>
            </li>
          ))}
        </ul>
      </div>
      <aside className="v4-care" aria-label="Skills">
        <p className="v4-care-made">Made in Honolulu, Hawaii</p>
        {skills.map((s) => (
          <div key={s.title}>
            <h3>{s.title}</h3>
            <p>{s.items.join(', ')}</p>
          </div>
        ))}
        <div>
          <h3>Languages</h3>
          <p>English, native. Japanese, conversational. Localization across English, Japanese, and Korean</p>
        </div>
        <div>
          <h3>Care</h3>
          <p>Email is the fastest route. I reply within a day.</p>
        </div>
        <a className="v4-link" href={site.resume} target="_blank" rel="noreferrer">
          Résumé (PDF)
        </a>
      </aside>
    </section>
  );
}
