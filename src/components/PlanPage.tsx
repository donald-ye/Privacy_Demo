import type { PageId } from '../App';
import { GROUP_TITLES, dpLabParams, implQuestions, implementationPlan } from '../core/implementation';
import { TECHNOLOGIES } from '../core/technologies';
import type { Assessment } from '../state';
import { DecisionTable, NeedsAssessment } from './shared';
import { Icon } from './Icon';

export function PlanPage({ a, go }: { a: Assessment; go: (p: PageId, dp?: string) => void }) {
  const rec = a.rec;
  if (!rec) return <NeedsAssessment go={go} />;

  const questions = implQuestions(rec.leaf, a.answers, a.impl);
  const plan = implementationPlan(rec.leaf, a.answers, a.impl);
  const answered = questions.filter((q) => a.impl[q.id] !== undefined).length;
  const dp = dpLabParams(rec.leaf, a.impl);

  const groups: { title: string; items: typeof questions }[] = [];
  for (const q of questions) {
    const title = GROUP_TITLES[q.group];
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.items.push(q);
    else groups.push({ title, items: [q] });
  }

  return (
    <div className="two-col wide-side">
      <div>
        <div className="card toolbar">
          <div className="progress">
            <div className="progress-text">
              <strong>{TECHNOLOGIES[rec.leaf].name}</strong> &middot; {answered} of {questions.length} settled
            </div>
            <div className="bar">
              <span style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} />
            </div>
          </div>
        </div>
        {groups.map((g) => (
          <section key={g.title} className="card section">
            <header className="section-head">
              <h2>{g.title}</h2>
            </header>
            {g.items.map((q) => (
              <fieldset key={q.id} className="q">
                <span className={`qnum sub${a.impl[q.id] ? ' done' : ''}`}>
                  <Icon name={a.impl[q.id] ? 'check' : 'arrow'} size={12} />
                </span>
                <div>
                  <legend className="q-title">{q.text}</legend>
                  {q.help && <p className="q-help">{q.help}</p>}
                  <div className="options" role="radiogroup">
                    {q.options.map((o) => {
                      const on = a.impl[q.id] === o.value;
                      return (
                        <label key={o.value} className={`option${on ? ' on' : ''}`}>
                          <input type="radio" name={q.id} value={o.value} checked={on} onChange={() => a.setImpl(q.id, o.value)} />
                          <span className="mark">{on && <Icon name="check" size={12} />}</span>
                          <span>{o.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </fieldset>
            ))}
          </section>
        ))}
      </div>

      <aside className="side">
        {plan.map((s) => (
          <div key={s.title} className="card">
            <div className="eyebrow">{s.title}</div>
            <DecisionTable decisions={s.decisions} />
          </div>
        ))}
        <div className="side-actions">
          {dp && (
            <button className="btn" onClick={() => go('dp', dp)}>
              <Icon name="wave" /> Try these settings in the DP lab
            </button>
          )}
          {rec.leaf === 'kAnon' && (
            <button className="btn" onClick={() => go('kanon')}>
              <Icon name="users" /> Open the k-anonymity lab
            </button>
          )}
          <button className="btn primary" onClick={() => go('report')}>
            View report <Icon name="arrow" />
          </button>
        </div>
      </aside>
    </div>
  );
}
