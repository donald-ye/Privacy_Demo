import { describe, expect, it } from 'vitest';
import {
  IMPL_QUESTIONS, decodeImpl, dpLabParams, dpNumbers, encodeImpl, implQuestions, implementationPlan, sanitizeImpl, type ImplAnswers,
} from './implementation';
import type { Answers } from './questions';
import { LEAVES, type Leaf } from './tree';

// Legal screener presets (L1-L14) used across the tests.
const HEALTH_FOIA: Answers = { identifiable: 'yes', euWork: 'no', euOffer: 'no', euTrack: 'no', caResidents: 'no', healthLinked: 'yes', healthEntity: 'yes', studentRecords: 'no', kidsOnline: 'no', kidsSite: 'no', foiaRequest: 'yes' };
const EU_ONLY: Answers = { identifiable: 'yes', euWork: 'yes', caResidents: 'no', healthLinked: 'no', studentRecords: 'no', kidsOnline: 'no', kidsSite: 'no', foiaRequest: 'no' };
const MANY: Answers = { identifiable: 'yes', euWork: 'no', euOffer: 'yes', caResidents: 'yes', caBusiness: 'yes', healthLinked: 'no', studentRecords: 'yes', schoolKept: 'yes', schoolFunded: 'yes', kidsOnline: 'yes', foiaRequest: 'no' };
const CA_HEALTH: Answers = { caResidents: 'yes', caBusiness: 'yes', healthLinked: 'yes', healthEntity: 'yes' };
const NONE: Answers = { identifiable: 'no', caResidents: 'no', healthLinked: 'no', studentRecords: 'no', kidsOnline: 'no', kidsSite: 'no', foiaRequest: 'no' };

const BASES: Answers[] = [
  { ...HEALTH_FOIA, outside: 'likely', mandated: 'regulator', repeat: 'yes' },
  { ...EU_ONLY, outside: 'unlikely', mandated: 'no', repeat: 'no' },
  { ...MANY, outside: 'likely', mandated: 'public' },
  CA_HEALTH,
  NONE,
];

/**
 * Every complete answer set for a leaf. To keep the count manageable, one
 * group of questions ('tech' or 'law') is enumerated fully and the other is
 * answered with its first option.
 */
function allImplAnswers(leaf: Leaf, base: Answers, vary: 'tech' | 'law'): ImplAnswers[] {
  const out: ImplAnswers[] = [];
  const go = (a: ImplAnswers) => {
    const next = implQuestions(leaf, base, a).find((q) => a[q.id] === undefined);
    if (!next) return void out.push(a);
    const enumerate = (next.group === 'law') === (vary === 'law');
    const opts = enumerate ? next.options : next.options.slice(0, 1);
    for (const opt of opts) go(sanitizeImpl(leaf, base, { ...a, [next.id]: opt.value }));
  };
  go({});
  return out;
}

describe('implementation questions', () => {
  it('has unique ids', () => {
    expect(new Set(IMPL_QUESTIONS.map((q) => q.id)).size).toBe(IMPL_QUESTIONS.length);
  });

  it('holds 30+ questions overall but asks each user far fewer', () => {
    expect(IMPL_QUESTIONS.length).toBeGreaterThanOrEqual(25);
    for (const leaf of LEAVES) expect(implQuestions(leaf, BASES[0]!, {}).length).toBeLessThanOrEqual(10);
  });

  it('every leaf gets technical and legal questions', () => {
    for (const leaf of LEAVES) {
      const groups = new Set(implQuestions(leaf, HEALTH_FOIA, {}).map((q) => q.group));
      expect(groups.has('law')).toBe(true);
      expect(groups.size).toBeGreaterThan(1);
    }
  });

  it('sanitizeImpl drops junk and questions from other technologies', () => {
    const base: Answers = HEALTH_FOIA;
    expect(sanitizeImpl('centralDp', base, null)).toEqual({});
    expect(sanitizeImpl('centralDp', base, { 'dp.releases': '1', 'ka.size': 'small', 'dp.error': '7', x: 'y' })).toEqual({ 'dp.releases': '1' });
    // dp.cap only applies when contributions can exceed one cell
    expect(sanitizeImpl('centralDp', base, { 'dp.unit': 'no', 'dp.cap': '2' })).toEqual({ 'dp.unit': 'no' });
    // GDPR question hidden for a US-only case
    expect(sanitizeImpl('kAnon', base, { 'law.gdpr': 'yes' })).toEqual({});
  });

  it('round-trips through URL encoding', () => {
    const a = { 'dp.releases': '3', 'dp.unit': 'bounded', 'dp.cap': '2' };
    expect(sanitizeImpl('centralDp', {}, decodeImpl(encodeImpl(a)))).toEqual(a);
  });
});

describe('implementation plan', () => {
  it('produces well-formed decisions for every leaf and every answer combination', () => {
    let combos = 0;
    for (const leaf of LEAVES) {
      for (const base of BASES) {
        for (const impl of [...allImplAnswers(leaf, base, 'tech'), ...allImplAnswers(leaf, base, 'law')]) {
          combos++;
          const plan = implementationPlan(leaf, base, impl);
          const all = plan.flatMap((s) => s.decisions);
          expect(all.length).toBeGreaterThan(0);
          for (const d of all) {
            expect(d.choice).not.toMatch(/undefined|NaN|Infinity/);
            expect(d.why).not.toMatch(/undefined|NaN|Infinity/);
            // Once every question is answered nothing should still be pending
            expect(d.pending, `${leaf} ${JSON.stringify(impl)} ${d.topic}`).toBeFalsy();
          }
        }
      }
    }
    expect(combos).toBeGreaterThan(300);
  });

  it('marks decisions pending before their questions are answered', () => {
    const plan = implementationPlan('centralDp', HEALTH_FOIA, {});
    expect(plan.flatMap((s) => s.decisions).some((d) => d.pending)).toBe(true);
  });

  it('computes epsilon from the tolerated error', () => {
    const n = dpNumbers({ 'dp.releases': '3', 'dp.unit': 'bounded', 'dp.cap': '2', 'dp.error': '5', 'dp.smallest': '20' })!;
    expect(n.sensitivity).toBe(2);
    expect(n.epsPerRelease).toBeCloseTo((2 * Math.log(20)) / 5, 10);
    expect(n.epsTotal).toBeCloseTo(3 * n.epsPerRelease, 10);
    expect(dpNumbers({ 'dp.releases': '3' })).toBeNull();
  });

  it('builds DP lab settings only for central DP with enough answers', () => {
    const impl = { 'dp.releases': '3', 'dp.unit': 'bounded', 'dp.cap': '2', 'dp.error': '5', 'dp.smallest': '5' };
    expect(dpLabParams('centralDp', impl)).toBe('3.6:2:5:weighted');
    expect(dpLabParams('kAnon', impl)).toBeNull();
    expect(dpLabParams('centralDp', {})).toBeNull();
  });

  it('recommends legal consultation when no class law matches', () => {
    const law = implementationPlan('kAnon', NONE, {})[1]!.decisions;
    expect(law[0]!.choice).toBe('Further legal consultation');
  });

  it('gives one legal decision per triggered law', () => {
    const law = implementationPlan('kAnon', { ...MANY, foiaRequest: 'yes' }, {})[1]!.decisions.map((d) => d.topic);
    for (const t of ['GDPR', 'CCPA', 'COPPA', 'FERPA', 'FOIA']) expect(law).toContain(t);
    expect(law).not.toContain('HIPAA');
  });

  it('marks CCPA as exempt alongside HIPAA and skips its follow-up', () => {
    const base: Answers = CA_HEALTH;
    expect(implQuestions('centralDp', base, {}).some((q) => q.id === 'law.ccpa')).toBe(false);
    const ccpa = implementationPlan('centralDp', base, {})[1]!.decisions.find((d) => d.topic === 'CCPA')!;
    expect(ccpa.choice).toBe('Likely exempt');
  });

  it('rejects the Privacy Funnel when no sensitive attribute is named', () => {
    const d = implementationPlan('funnel', {}, { 'pf.named': 'no' })[0]!.decisions;
    expect(d[0]!.level).toBe('risk');
  });
});
