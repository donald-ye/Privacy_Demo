import { GROUP_TITLES, implQuestions, implementationPlan, type ImplAnswers } from '../core/implementation';
import type { Answers } from '../core/questions';
import type { Leaf } from '../core/tree';

interface Props {
  leaf: Leaf;
  base: Answers;
  impl: ImplAnswers;
  onAnswer: (id: string, value: string) => void;
}

export function ImplementationSection({ leaf, base, impl, onAnswer }: Props) {
  const questions = implQuestions(leaf, base, impl);
  const plan = implementationPlan(leaf, base, impl);
  const answered = questions.filter((q) => impl[q.id] !== undefined).length;

  // Group the questions under their headings, keeping order.
  const groups: { title: string; items: typeof questions }[] = [];
  for (const q of questions) {
    const title = GROUP_TITLES[q.group];
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.items.push(q);
    else groups.push({ title, items: [q] });
  }

  return (
    <section className="implementation" aria-labelledby="impl-heading">
      <div className="section-head">
        <h3 id="impl-heading">Implementation details</h3>
        <span className="muted">
          {answered} of {questions.length} answered
        </span>
      </div>
      <p className="lede">
        These questions only depend on the technology above. Each answer fills in a decision in the table below.
      </p>

      <div className="impl-grid">
        <form onSubmit={(e) => e.preventDefault()}>
          {groups.map((g) => (
            <div key={g.title}>
              <h4>{g.title}</h4>
              {g.items.map((q) => (
                <fieldset key={q.id} className={`question small${impl[q.id] ? ' is-answered' : ''}`}>
                  <legend>{q.text}</legend>
                  {q.help && <p className="help">{q.help}</p>}
                  {q.options.map((o) => (
                    <label key={o.value} className="choice">
                      <input
                        type="radio"
                        name={q.id}
                        value={o.value}
                        checked={impl[q.id] === o.value}
                        onChange={() => onAnswer(q.id, o.value)}
                      />
                      <span>{o.label}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
          ))}
        </form>

        <div>
          {plan.map((section) => (
            <table key={section.title} className="data decisions">
              <caption>{section.title}</caption>
              <thead>
                <tr>
                  <th scope="col">Decision</th>
                  <th scope="col">Choice and reason</th>
                </tr>
              </thead>
              <tbody>
                {section.decisions.map((d) => (
                  <tr key={d.topic} className={d.pending ? 'pending' : d.level ? `row-${d.level}` : undefined}>
                    <th scope="row">{d.topic}</th>
                    <td>
                      {!d.pending && <div className="choice-value">{d.choice}</div>}
                      <div className="why">{d.why}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      </div>
    </section>
  );
}
