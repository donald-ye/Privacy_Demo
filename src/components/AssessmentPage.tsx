import type { PageId } from '../App';
import { LAWS } from '../core/laws';
import { answer, progress, questionList, type Question, type Section } from '../core/questions';
import { TECHNOLOGIES } from '../core/technologies';
import type { Assessment } from '../state';
import { DecisionTree } from './DecisionTree';
import { Icon } from './Icon';

const SECTIONS: { id: Section; title: string; blurb: string }[] = [
  { id: 'release', title: 'Release', blurb: 'What leaves your organization, and in what form.' },
  { id: 'threat', title: 'Threat model', blurb: 'Who you have to trust, and what an attacker might know.' },
  {
    id: 'legal',
    title: 'Q5 \u00b7 Legal screener',
    blurb: 'Yes/no questions that check the six privacy laws from class. Follow-ups appear only when they matter.',
  },
];

function LawChecks({ a }: { a: Assessment }) {
  return (
    <div className="law-checks" aria-label="Law checks">
      {LAWS.map((l) => {
        const on = l.applies(a.answers);
        const asked = l.inputs.some((id) => a.answers[id] !== undefined);
        return (
          <div key={l.id} className={`law-check${on ? ' on' : ''}`} title={`Rule: ${l.rule}`}>
            <span className="law-check-state">{on ? <Icon name="check" size={12} /> : null}</span>
            <span className="law-check-name">{on ? `Check ${l.short}` : l.short}</span>
            <span className="law-check-rule">{on ? l.rule : asked ? 'Not triggered' : l.rule}</span>
          </div>
        );
      })}
    </div>
  );
}

function OptionCards({ q, a }: { q: Question; a: Assessment }) {
  const yesNo = q.options.length === 2 && q.options[0]!.value === 'yes' && q.options[0]!.label === 'Yes';
  return (
    <div className={`options${q.options.length > 3 ? ' cols' : ''}${yesNo ? ' inline' : ''}`} role="radiogroup">
      {q.options.map((o) => {
        const on = a.answers[q.id] === o.value;
        return (
          <label key={o.value} className={`option${on ? ' on' : ''}`}>
            <input
              type="radio"
              name={q.id}
              value={o.value}
              checked={on}
              onChange={() => a.setAnswers((cur) => answer(cur, q.id, o.value))}
            />
            <span className="mark">{on && <Icon name="check" size={12} />}</span>
            <span>{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}

export function AssessmentPage({ a, go }: { a: Assessment; go: (p: PageId, dp?: string) => void }) {
  const items = questionList(a.answers);
  const { answered, total } = progress(a.answers);
  const pct = total ? Math.round((answered / total) * 100) : 0;
  const rec = a.rec;
  const tech = rec ? TECHNOLOGIES[rec.leaf] : null;
  const legalDone = items.filter((x) => x.question.section === 'legal' && !x.skipped).every((x) => a.answers[x.question.id] !== undefined);

  return (
    <div className="two-col">
      <div>
        <div className="card toolbar">
          <div className="progress">
            <div className="progress-text">
              <strong>{answered}</strong> of {total} answered
            </div>
            <div className="bar">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="toolbar-actions">
            <button className="btn" onClick={a.loadCase}>
              <Icon name="sparkle" /> Load example: clinical trial registry
            </button>
            <button className="btn ghost" onClick={a.reset} disabled={answered === 0}>
              <Icon name="refresh" /> Reset
            </button>
          </div>
        </div>

        {SECTIONS.map((s) => {
          const rows = items.filter((x) => x.question.section === s.id);
          return (
            <section key={s.id} className="card section">
              <header className="section-head">
                <h2>{s.title}</h2>
                <p>{s.blurb}</p>
                {s.id === 'legal' && <LawChecks a={a} />}
              </header>
              {rows.map(({ question: q, skipped }) =>
                skipped ? (
                  <div key={q.id} className="q skipped">
                    <span className="qnum">Q{q.number}</span>
                    <div>
                      <div className="q-title">{q.text}</div>
                      <div className="q-skip">{skipped}</div>
                    </div>
                  </div>
                ) : (
                  <fieldset key={q.id} className="q">
                    <span className={`qnum${a.answers[q.id] ? ' done' : ''}${q.number || q.tag ? '' : ' sub'}`}>
                      {q.number ? `Q${q.number}` : q.tag ? q.tag : <Icon name="arrow" size={12} />}
                    </span>
                    <div>
                      <legend className="q-title">{q.text}</legend>
                      {q.help && <p className="q-help">{q.help}</p>}
                      <OptionCards q={q} a={a} />
                    </div>
                  </fieldset>
                ),
              )}
            </section>
          );
        })}
      </div>

      <aside className="side">
        <div className="card rec-card" aria-live="polite">
          <div className="eyebrow">Recommendation</div>
          {!rec && (
            <div className="empty">
              <p>Answer the release questions to reach a technology.</p>
            </div>
          )}
          {rec && tech && (
            <>
              <h2 className="rec-name">{tech.name}</h2>
              <p className="rec-summary">{tech.summary}</p>
              {answered < total && (
                <div className="pill warn">
                  {total - answered} question{total - answered === 1 ? '' : 's'} left may add conditions
                </div>
              )}
              <div className="rec-block">
                <div className="mini-label">Combine with</div>
                <ul className="ticks">
                  {rec.addOns.map((x) => (
                    <li key={x}>
                      <Icon name="check" size={14} /> {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rec-block">
                <div className="mini-label">Laws</div>
                {rec.legal.consult && legalDone && <span className="pill warn">Further legal consultation</span>}
                {rec.legal.consult && !legalDone && <span className="muted">Answer the legal screener</span>}
                <div className="chips">
                  {rec.legal.applicable.map((l) => (
                    <span key={l.id} className="chip">
                      Check {l.short}
                    </span>
                  ))}
                </div>
              </div>
              {rec.notes.some((n) => n.level !== 'ok') && (
                <div className="rec-block">
                  <div className="mini-label">Flags</div>
                  {rec.notes
                    .filter((n) => n.level !== 'ok')
                    .map((n) => (
                      <div key={n.title} className={`flag ${n.level}`}>
                        <Icon name="alert" size={14} /> {n.title}
                      </div>
                    ))}
                </div>
              )}
              <button className="btn primary block" onClick={() => go('plan')}>
                Continue to implementation plan <Icon name="arrow" />
              </button>
            </>
          )}
        </div>

        <div className="card">
          <div className="eyebrow">Decision path</div>
          <DecisionTree path={a.path} />
        </div>
      </aside>
    </div>
  );
}
