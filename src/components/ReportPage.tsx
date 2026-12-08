import type { PageId } from '../App';
import { implementationPlan } from '../core/implementation';
import { CONSULT_TEXT } from '../core/laws';
import { QUESTIONS, optionLabel } from '../core/questions';
import { toMarkdown } from '../core/report';
import { TECHNOLOGIES } from '../core/technologies';
import { PRODUCT } from '../product';
import type { Assessment } from '../state';
import { DecisionTree } from './DecisionTree';
import { Icon } from './Icon';
import { DecisionTable, NeedsAssessment } from './shared';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function ReportPage({ a, go }: { a: Assessment; go: (p: PageId) => void }) {
  const rec = a.rec;
  if (!rec) return <NeedsAssessment go={go} />;
  const tech = TECHNOLOGIES[rec.leaf];
  const plan = implementationPlan(rec.leaf, a.answers, a.impl);
  const today = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <>
      <div className="report-actions">
        <button className="btn" onClick={() => download('privacy-report.md', toMarkdown(a.answers, rec, new Date(), plan))}>
          <Icon name="download" /> Download Markdown
        </button>
        <button className="btn" onClick={() => window.print()}>
          <Icon name="printer" /> Print or save as PDF
        </button>
      </div>

      <article className="report card">
        <header className="report-head">
          <div className="eyebrow">
            {PRODUCT.name} privacy assessment &middot; {today}
          </div>
          <h2>{a.name}</h2>
          <div className="report-verdict">
            <div>
              <div className="mini-label">Recommended technology</div>
              <div className="verdict-name">{tech.name}</div>
            </div>
            <div>
              <div className="mini-label">Laws</div>
              <div className="chips">
                {rec.legal.consult ? (
                  <span className="pill warn">Further legal consultation</span>
                ) : (
                  rec.legal.applicable.map((l) => (
                    <span key={l.id} className="chip">
                      Check {l.short}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </header>

        <section>
          <h3>Summary</h3>
          <p>{tech.summary}</p>
          <p className="muted">
            <strong>Main limitation.</strong> {tech.limit}
          </p>
        </section>

        <section>
          <h3>Decision path</h3>
          <DecisionTree path={rec.path} />
        </section>

        <section className="report-grid">
          <div>
            <h3>Combine with</h3>
            <ul className="ticks">
              {rec.addOns.map((x) => (
                <li key={x}>
                  <Icon name="check" size={14} /> {x}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Flags</h3>
            {rec.notes.length === 0 && <p className="muted">None.</p>}
            {rec.notes.map((n) => (
              <div key={n.title + n.text} className={`banner ${n.level}`}>
                <Icon name={n.level === 'ok' ? 'check' : 'alert'} />
                <div>
                  <strong>{n.title}.</strong> {n.text}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3>Legal</h3>
          {rec.legal.consult ? (
            <div className="banner check">
              <Icon name="scale" />
              <div>{CONSULT_TEXT}</div>
            </div>
          ) : (
            <dl className="law-list">
              {rec.legal.applicable.map((l) => (
                <div key={l.id}>
                  <dt>
                    Check {l.short} <span className="muted">{l.name} &middot; triggered by {l.rule}</span>
                  </dt>
                  <dd>{l.requires}</dd>
                </div>
              ))}
            </dl>
          )}
          {rec.legal.notes.map((n) => (
            <div key={n} className="banner check">
              <Icon name="info" />
              <div>{n}</div>
            </div>
          ))}
        </section>

        {plan.map((s) => (
          <section key={s.title}>
            <h3>{s.title}</h3>
            <DecisionTable decisions={s.decisions} />
          </section>
        ))}

        <section>
          <h3>Implementation steps</h3>
          <ol className="steps">
            {tech.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>

        <section>
          <h3>Answers on file</h3>
          <dl className="answers">
            {QUESTIONS.filter((q) => a.answers[q.id] !== undefined).map((q) => (
              <div key={q.id}>
                <dt>
                  {q.number ? `Q${q.number}. ` : q.tag ? `${q.tag}. ` : ''}
                  {q.text}
                </dt>
                <dd>{optionLabel(q, a.answers[q.id])}</dd>
              </div>
            ))}
          </dl>
        </section>

        <footer className="report-foot">
          Prepared with {PRODUCT.name} by {PRODUCT.team}. Decision support only; not legal advice.
        </footer>
      </article>
    </>
  );
}
