import { describe, expect, it } from 'vitest';
import { LAWS, legalLayer } from './laws';
import { answer, QUESTIONS, sanitize, visibleQuestions, type Answers, type QuestionId } from './questions';

/** Every complete set of answers to the legal screener (L1-L14), following the conditional display. */
function allScreenerAnswers(): Answers[] {
  const out: Answers[] = [];
  const go = (a: Answers) => {
    const next = visibleQuestions(a).find((q) => q.tag && a[q.id] === undefined);
    if (!next) return void out.push(a);
    for (const o of next.options) go(answer(a, next.id, o.value));
  };
  go({});
  return out;
}

const Y = (a: Answers, id: QuestionId) => a[id] === 'yes';

// The rules exactly as written in the group's spec, used as the oracle.
const SPEC: Record<string, (a: Answers) => boolean> = {
  GDPR: (a) => Y(a, 'identifiable') && (Y(a, 'euWork') || Y(a, 'euOffer') || Y(a, 'euTrack')),
  CCPA: (a) => Y(a, 'caResidents') && Y(a, 'caBusiness'),
  HIPAA: (a) => Y(a, 'healthLinked') && Y(a, 'healthEntity'),
  FERPA: (a) => Y(a, 'studentRecords') && Y(a, 'schoolKept') && Y(a, 'schoolFunded'),
  COPPA: (a) => Y(a, 'kidsOnline') || Y(a, 'kidsSite'),
  FOIA: (a) => Y(a, 'foiaRequest'),
};

describe('legal screener', () => {
  it('has fourteen questions tagged L1-L14 in order', () => {
    const tags = QUESTIONS.filter((q) => q.tag).map((q) => q.tag);
    expect(tags).toEqual(Array.from({ length: 14 }, (_, i) => `L${i + 1}`));
  });

  it('covers exactly the six laws from class', () => {
    expect(LAWS.map((l) => l.short).sort()).toEqual(['CCPA', 'COPPA', 'FERPA', 'FOIA', 'GDPR', 'HIPAA']);
  });

  it('matches the spec for every possible combination of answers', () => {
    const sets = allScreenerAnswers();
    expect(sets.length).toBeGreaterThan(100);
    for (const a of sets) {
      const fired = legalLayer(a).applicable.map((l) => l.short).sort();
      const expected = Object.keys(SPEC).filter((k) => SPEC[k]!(a)).sort();
      expect(fired, JSON.stringify(a)).toEqual(expected);
    }
  });

  it('every law can fire, and every law can stay quiet', () => {
    const sets = allScreenerAnswers();
    for (const l of LAWS) {
      expect(sets.some((a) => l.applies(a))).toBe(true);
      expect(sets.some((a) => !l.applies(a))).toBe(true);
    }
  });

  it('only asks follow-ups when they can change the result', () => {
    const vis = (a: Answers) => visibleQuestions(a).map((q) => q.tag).filter(Boolean);
    // Nothing answered: only the gateway questions.
    expect(vis({})).toEqual(['L1', 'L5', 'L7', 'L9', 'L12', 'L14']);
    expect(vis({ kidsOnline: 'no' })).toContain('L13');
    // GDPR stops asking once one of L2-L4 is yes.
    expect(vis({ identifiable: 'yes', euWork: 'yes' })).not.toContain('L3');
    expect(vis({ identifiable: 'yes', euWork: 'no' })).toContain('L3');
    // COPPA: L13 only matters if L12 is no.
    expect(vis({ kidsOnline: 'yes' })).not.toContain('L13');
    // FERPA chain.
    expect(vis({ studentRecords: 'yes', schoolKept: 'no' })).not.toContain('L11');
  });

  it('clears follow-ups when a gateway answer changes', () => {
    let a = answer({}, 'healthLinked', 'yes');
    a = answer(a, 'healthEntity', 'yes');
    expect(legalLayer(a).applicable.map((l) => l.short)).toEqual(['HIPAA']);
    a = answer(a, 'healthLinked', 'no');
    expect(a.healthEntity).toBeUndefined();
    expect(legalLayer(a).applicable).toHaveLength(0);
  });

  it('recommends legal consultation when nothing fires', () => {
    const none = sanitize({ identifiable: 'no', caResidents: 'no', healthLinked: 'no', studentRecords: 'no', kidsOnline: 'no', kidsSite: 'no', foiaRequest: 'no' });
    expect(legalLayer(none).consult).toBe(true);
    expect(legalLayer({}).consult).toBe(true);
  });

  it('notes interactions between laws', () => {
    const caHealth = { caResidents: 'yes', caBusiness: 'yes', healthLinked: 'yes', healthEntity: 'yes' };
    expect(legalLayer(caHealth).notes.join(' ')).toMatch(/CCPA exempts/);
    expect(legalLayer({ healthLinked: 'yes', healthEntity: 'yes', foiaRequest: 'yes' }).notes.join(' ')).toMatch(/FOIA/);
    expect(legalLayer({ foiaRequest: 'yes' }).notes).toHaveLength(0);
  });
});
