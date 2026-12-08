import { useEffect, useMemo, useState } from 'react';
import { decodeImpl, dpLabParams, encodeImpl, implementationPlan, sanitizeImpl, type ImplAnswers } from '../core/implementation';
import { answer, decodeAnswers, encodeAnswers, progress, visibleQuestions, type Answers } from '../core/questions';
import { toMarkdown } from '../core/report';
import { TECHNOLOGIES } from '../core/technologies';
import { recommend, walk } from '../core/tree';
import { DecisionTree } from './DecisionTree';
import { ImplementationSection } from './ImplementationSection';

const REGISTRY_CASE: Answers = {
  release: 'aggregate',
  trust: 'curator',
  outside: 'likely',
  accuracy: 'yes',
  repeat: 'yes',
  law: 'us',
  mandated: 'regulator',
};

const REGISTRY_IMPL: ImplAnswers = {
  'dp.releases': '3',
  'dp.unit': 'bounded',
  'dp.cap': '2',
  'dp.query': 'counts',
  'dp.smallest': '5',
  'dp.error': '5',
  'law.covered': 'yes',
  'law.safeHarbor': 'no',
  'law.audience': 'public',
};

function readUrl(): Answers {
  return decodeAnswers(new URLSearchParams(window.location.search).get('a'));
}

function readImplUrl(): ImplAnswers {
  return decodeImpl(new URLSearchParams(window.location.search).get('i'));
}

function setParam(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value);
  else params.delete(key);
}

function writeUrl(a: Answers, impl: ImplAnswers) {
  const params = new URLSearchParams(window.location.search);
  setParam(params, 'a', encodeAnswers(a));
  setParam(params, 'i', encodeImpl(impl));
  const qs = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function ToolPage({ onOpenLab }: { onOpenLab: (p: 'dp' | 'kanon', dpParams?: string) => void }) {
  const [answers, setAnswers] = useState<Answers>(readUrl);
  const [rawImpl, setRawImpl] = useState<ImplAnswers>(readImplUrl);
  const [copied, setCopied] = useState(false);

  const questions = visibleQuestions(answers);
  const { answered, total } = progress(answers);
  const path = useMemo(() => walk(answers), [answers]);
  const rec = useMemo(() => recommend(answers), [answers]);
  const done = answered === total;
  // Stage-two answers only make sense for the current technology.
  const impl = useMemo(() => (rec ? sanitizeImpl(rec.leaf, answers, rawImpl) : {}), [rec, answers, rawImpl]);

  useEffect(() => writeUrl(answers, impl), [answers, impl]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('Copy this link', window.location.href);
    }
  };

  return (
    <div className="tool-layout">
      <section aria-labelledby="q-heading">
        <div className="section-head">
          <h2 id="q-heading">Questionnaire</h2>
          <span className="muted">
            {answered} of {total} answered
          </span>
        </div>
        <p className="lede">
          Five questions decide the technology. A few follow-ups appear depending on your answers. Questions 3 and 5
          don&rsquo;t change the branch you end up on, but they change what gets layered on top.
        </p>
        <div className="button-row">
          <button
            className="button"
            onClick={() => {
              setAnswers(REGISTRY_CASE);
              setRawImpl(REGISTRY_IMPL);
            }}
          >
            Fill in the registry case
          </button>
          <button
            className="button secondary"
            onClick={() => {
              setAnswers({});
              setRawImpl({});
            }}
            disabled={answered === 0}
          >
            Clear
          </button>
        </div>

        <form onSubmit={(e) => e.preventDefault()}>
          {questions.map((q) => (
            <fieldset key={q.id} className={`question${answers[q.id] ? ' is-answered' : ''}`}>
              <legend>
                <span className="qnum">{q.number ? `Q${q.number}` : 'Follow-up'}</span>
                {q.text}
              </legend>
              {q.help && <p className="help">{q.help}</p>}
              {q.options.map((o) => (
                <label key={o.value} className="choice">
                  <input
                    type="radio"
                    name={q.id}
                    value={o.value}
                    checked={answers[q.id] === o.value}
                    onChange={() => setAnswers((a) => answer(a, q.id, o.value))}
                  />
                  <span>{o.label}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </form>
      </section>

      <section aria-labelledby="r-heading" className="result-column">
        <figure className="figure">
          <DecisionTree path={path} />
          <figcaption>
            <b>Figure 1.</b> The decision tree. The path for the current answers is drawn in blue.
          </figcaption>
        </figure>

        <div className="result" aria-live="polite">
          <h2 id="r-heading">Recommendation</h2>
          {!rec && <p className="muted">Answer the questions until the path reaches a technology on the right of the tree.</p>}
          {rec && (
            <>
              {!done && (
                <p className="callout check">
                  Provisional. {total - answered} question{total - answered === 1 ? '' : 's'} left, which may add
                  conditions below.
                </p>
              )}
              <h3 className="tech-name">{TECHNOLOGIES[rec.leaf].name}</h3>
              <p>{TECHNOLOGIES[rec.leaf].summary}</p>
              <p className="muted">
                <b>Main limitation.</b> {TECHNOLOGIES[rec.leaf].limit}
              </p>

              <h4>Combine with</h4>
              <ul>
                {rec.addOns.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>

              {rec.notes.length > 0 && (
                <>
                  <h4>Notes</h4>
                  {rec.notes.map((n) => (
                    <div key={n.title + n.text} className={`callout ${n.level}`}>
                      <b>{n.title}.</b> {n.text}
                    </div>
                  ))}
                </>
              )}

              <h4>How to implement it</h4>
              <ol className="steps">
                {TECHNOLOGIES[rec.leaf].steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>

              <div className="button-row">
                <button
                  className="button secondary"
                  onClick={() =>
                    download('privacy-recommendation.md', toMarkdown(answers, rec, new Date(), implementationPlan(rec.leaf, answers, impl)))
                  }
                >
                  Download summary
                </button>
                <button className="button secondary" onClick={copyLink}>
                  {copied ? 'Link copied' : 'Copy link to these answers'}
                </button>
                {rec.leaf === 'centralDp' && (
                  <button className="button" onClick={() => onOpenLab('dp', dpLabParams(rec.leaf, impl) ?? undefined)}>
                    {dpLabParams(rec.leaf, impl) ? 'Open the DP lab with these settings' : 'Try it on the registry data'}
                  </button>
                )}
                {rec.leaf === 'kAnon' && (
                  <button className="button" onClick={() => onOpenLab('kanon')}>
                    Try it on sample records
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {rec && (
        <div className="full-width">
          <ImplementationSection
            leaf={rec.leaf}
            base={answers}
            impl={impl}
            onAnswer={(id, value) => setRawImpl({ ...impl, [id]: value })}
          />
        </div>
      )}
    </div>
  );
}
