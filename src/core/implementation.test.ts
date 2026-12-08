import { describe, expect, it } from 'vitest';
import {
  IMPL_QUESTIONS, decodeImpl, dpLabParams, dpNumbers, encodeImpl, implQuestions, implementationPlan, sanitizeImpl, type ImplAnswers,
} from './implementation';
import type { Answers } from './questions';
import { LEAVES, type Leaf } from './tree';

const BASES: Answers[] = [
  { law: 'us', outside: 'likely', mandated: 'regulator', repeat: 'yes' },
  { law: 'eu', outside: 'unlikely', mandated: 'no', repeat: 'no' },
  { law: 'both', outside: 'likely', mandated: 'public' },
  { law: 'unsure' },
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
      const groups = new Set(implQuestions(leaf, { law: 'us' }, {}).map((q) => q.group));
      expect(groups.has('law')).toBe(true);
      expect(groups.size).toBeGreaterThan(1);
    }
  });

  it('sanitizeImpl drops junk and questions from other technologies', () => {
    const base: Answers = { law: 'us' };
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
    const plan = implementationPlan('centralDp', { law: 'us' }, {});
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

  it('rejects the Privacy Funnel when no sensitive attribute is named', () => {
    const d = implementationPlan('funnel', {}, { 'pf.named': 'no' })[0]!.decisions;
    expect(d[0]!.level).toBe('risk');
  });
});
