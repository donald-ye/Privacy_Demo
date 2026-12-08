import { describe, expect, it } from 'vitest';
import { QUESTIONS, answer, decodeAnswers, encodeAnswers, progress, questionList, sanitize, visibleQuestions, type Answers } from './questions';
import { toMarkdown } from './report';
import { TECHNOLOGIES } from './technologies';
import { LEAVES, recommend, walk, type Leaf } from './tree';

/** Every complete, valid set of answers, built by answering visible questions depth-first. */
function allCompleteAnswerSets(): Answers[] {
  const out: Answers[] = [];
  const go = (a: Answers) => {
    const next = visibleQuestions(a).find((q) => a[q.id] === undefined);
    if (!next) return void out.push(a);
    // The legal screener is enumerated separately in laws.test.ts; here each
    // screener question takes its first option to keep the count manageable.
    const values = next.tag ? [next.options[0]!.value] : next.options.map((o) => o.value);
    for (const v of values) go(sanitize({ ...a, [next.id]: v }));
  };
  go({});
  return out;
}

describe('questionnaire', () => {
  it('has unique ids and option values', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) expect(new Set(q.options.map((o) => o.value)).size).toBe(q.options.length);
  });

  it('numbers the four technology questions; Q5 is the legal screener', () => {
    expect(QUESTIONS.filter((q) => q.number).map((q) => q.number)).toEqual([1, 2, 3, 4]);
    expect(QUESTIONS.filter((q) => q.section === 'legal' && q.tag).length).toBe(14);
  });

  it('sanitize drops junk, unknown ids, bad values and hidden answers', () => {
    expect(sanitize(null)).toEqual({});
    expect(sanitize('nope')).toEqual({});
    expect(sanitize({ release: 'aggregate', bogus: 'x', trust: 7 })).toEqual({ release: 'aggregate' });
    expect(sanitize({ release: 'aggregate', accuracy: 'maybe' })).toEqual({ release: 'aggregate' });
    // risk only applies to records with real values
    expect(sanitize({ release: 'aggregate', risk: 'reid' })).toEqual({ release: 'aggregate' });
  });

  it('changing an early answer clears follow-ups that stop applying, transitively', () => {
    let a = answer({}, 'release', 'records');
    a = answer(a, 'realValues', 'yes');
    a = answer(a, 'risk', 'reid');
    a = answer(a, 'release', 'aggregate');
    expect(a).toEqual({ release: 'aggregate' });
  });

  it('round-trips through the URL encoding and rejects tampered input', () => {
    const a: Answers = { release: 'aggregate', trust: 'curator', accuracy: 'yes', healthLinked: 'yes', healthEntity: 'yes' };
    expect(decodeAnswers(encodeAnswers(a))).toEqual(a);
    expect(decodeAnswers('release.aggregate~accuracy.<script>~foiaRequest.yes')).toEqual({ release: 'aggregate', foiaRequest: 'yes' });
    // links from before the screener (multi-choice `laws`) are ignored, not crashed on
    expect(decodeAnswers('release.aggregate~laws.health,federal')).toEqual({ release: 'aggregate' });
    // old-style links with the removed `law` question are ignored, not crashed on
    expect(decodeAnswers('release.aggregate~law.us')).toEqual({ release: 'aggregate' });
    expect(decodeAnswers('')).toEqual({});
    expect(decodeAnswers('garbage')).toEqual({});
  });

  it('reports progress over visible questions only', () => {
    // release, outside, mandated, plus the six screener gateways (L1, L5, L7, L9, L12, L14)
    expect(progress({})).toEqual({ answered: 0, total: 9 });
    expect(progress({ release: 'aggregate' })).toEqual({ answered: 1, total: 12 });
  });
});

describe('conditional display', () => {
  it('lists every numbered question, greying out the ones that do not apply', () => {
    const before = questionList({});
    expect(before.filter((x) => x.question.number).map((x) => x.question.number)).toEqual([1, 2, 3, 4]);
    expect(before.find((x) => x.question.id === 'accuracy')!.skipped).toMatch(/Q1/);

    const records = questionList({ release: 'records' });
    expect(records.find((x) => x.question.id === 'accuracy')!.skipped).toMatch(/aggregate/);
    expect(records.find((x) => x.question.id === 'trust')!.skipped).toMatch(/central and local/);
    expect(records.find((x) => x.question.id === 'realValues')!.skipped).toBeNull();
    // unnumbered follow-ups that don't apply are simply absent
    expect(records.some((x) => x.question.id === 'repeat')).toBe(false);

    const agg = questionList({ release: 'aggregate' });
    expect(agg.every((x) => x.skipped === null)).toBe(true);
  });

  it('asks the trust question only for aggregate releases', () => {
    expect(visibleQuestions({ release: 'aggregate' }).some((q) => q.id === 'trust')).toBe(true);
    expect(visibleQuestions({ release: 'joint' }).some((q) => q.id === 'trust')).toBe(false);
    expect(sanitize({ release: 'records', trust: 'curator' })).toEqual({ release: 'records' });
  });
});

describe('decision tree', () => {
  const sets = allCompleteAnswerSets();

  it('every complete answer set ends at a leaf with content', () => {
    expect(sets.length).toBeGreaterThan(50);
    for (const a of sets) {
      const rec = recommend(a);
      expect(rec, JSON.stringify(a)).not.toBeNull();
      expect(TECHNOLOGIES[rec!.leaf].steps.length).toBeGreaterThan(0);
      expect(rec!.addOns.length).toBeGreaterThan(0);
    }
  });

  it('every leaf is reachable', () => {
    const reached = new Set<Leaf>(sets.map((a) => recommend(a)!.leaf));
    expect([...reached].sort()).toEqual([...LEAVES].sort());
  });

  it('partial answers stop partway and give no recommendation', () => {
    expect(walk({})).toEqual(['root']);
    expect(recommend({ release: 'aggregate', accuracy: 'yes' })).toBeNull();
    expect(walk({ release: 'aggregate', accuracy: 'yes' })).toEqual(['root', 'aggregate', 'trust']);
  });

  it('routes the registry case to central DP with the regulator note', () => {
    const rec = recommend({
      release: 'aggregate', trust: 'curator', outside: 'likely', accuracy: 'yes', repeat: 'yes', healthLinked: 'yes', healthEntity: 'yes', foiaRequest: 'yes', mandated: 'regulator',
    })!;
    expect(rec.leaf).toBe('centralDp');
    expect(rec.path).toEqual(['root', 'aggregate', 'trust', 'centralDp']);
    expect(rec.addOns.join(' ')).toMatch(/budget split/);
    expect(rec.notes.map((n) => n.level)).toEqual(['ok', 'ok']);
  });

  it('flags linkage risk for k-anonymity when outside data is likely', () => {
    const rec = recommend({ release: 'records', realValues: 'yes', risk: 'reid', outside: 'likely', trust: 'curator', identifiable: 'yes', euWork: 'yes', mandated: 'no' })!;
    expect(rec.leaf).toBe('kAnon');
    expect(rec.notes.some((n) => n.level === 'risk')).toBe(true);
  });

  it('warns about differencing for repeated exact releases', () => {
    const rec = recommend({ release: 'aggregate', accuracy: 'no', repeat: 'yes', trust: 'curator', outside: 'unlikely', healthLinked: 'yes', healthEntity: 'yes', mandated: 'public' })!;
    expect(rec.leaf).toBe('suppression');
    expect(rec.notes.some((n) => n.title === 'Repeated releases')).toBe(true);
  });

  it('produces a markdown summary', () => {
    const a = sets[0]!;
    const md = toMarkdown(a, recommend(a)!, new Date('2026-12-14'));
    expect(md).toContain('# Privacy technology recommendation');
    expect(md).toContain('2026-12-14');
  });
});
