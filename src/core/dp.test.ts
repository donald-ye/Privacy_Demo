import { describe, expect, it } from 'vitest';
import { COUNTS } from './data/registry';
import { drawNoise, halfWidth95, laplaceScale, releaseTable, secure, seeded, splitBudget, unitLaplace } from './dp';

describe('laplace sampling', () => {
  it('has mean ~0 and variance ~2 for Laplace(0,1)', () => {
    const rng = seeded(1);
    const n = 200_000;
    let s = 0, s2 = 0;
    for (let i = 0; i < n; i++) {
      const x = unitLaplace(rng);
      s += x;
      s2 += x * x;
    }
    const mean = s / n;
    expect(Math.abs(mean)).toBeLessThan(0.02);
    expect(s2 / n - mean * mean).toBeCloseTo(2, 1);
  });

  it('puts ~95% of mass within b ln 20', () => {
    const rng = seeded(2);
    const n = 100_000;
    let inside = 0;
    for (let i = 0; i < n; i++) if (Math.abs(unitLaplace(rng)) <= halfWidth95(1)) inside++;
    expect(inside / n).toBeGreaterThan(0.945);
    expect(inside / n).toBeLessThan(0.955);
  });

  it('never returns a non-finite value, even from a degenerate rng', () => {
    let calls = 0;
    const edge = { next: () => (calls++ === 0 ? 0 : 0.25) }; // first draw hits u = -0.5
    expect(Number.isFinite(unitLaplace(edge))).toBe(true);
  });

  it('is reproducible with a seed', () => {
    expect(drawNoise([[0, 0, 0]], seeded(42))).toEqual(drawNoise([[0, 0, 0]], seeded(42)));
  });

  it('secure rng produces values in [0,1)', () => {
    const r = secure();
    for (let i = 0; i < 1000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('parameters', () => {
  it('scale = sensitivity / epsilon', () => {
    expect(laplaceScale(2, 0.5)).toBe(4);
  });

  it('rejects zero, negative and non-finite inputs', () => {
    for (const bad of [0, -1, NaN, Infinity]) {
      expect(() => laplaceScale(1, bad)).toThrow(RangeError);
      expect(() => laplaceScale(bad, 1)).toThrow(RangeError);
    }
  });

  it('splits a budget that composes back to the total', () => {
    const parts = splitBudget(3, [0.2, 0.5, 0.3]);
    expect(parts.reduce((s, x) => s + x, 0)).toBeCloseTo(3, 12);
    expect(parts[1]).toBeCloseTo(1.5, 12);
    expect(splitBudget(1, [1, 1])).toEqual([0.5, 0.5]);
    expect(splitBudget(2, [0, 1, 0])).toEqual([0, 2, 0]);
  });

  it('rejects bad splits', () => {
    expect(() => splitBudget(1, [])).toThrow();
    expect(() => splitBudget(1, [0, 0])).toThrow();
    expect(() => splitBudget(1, [-1, 2])).toThrow();
    expect(() => splitBudget(0, [1])).toThrow();
  });
});

describe('releaseTable', () => {
  const counts = COUNTS[1]!;
  const zero = counts.map((r) => r.map(() => 0));

  it('with zero noise and no threshold returns the true table', () => {
    const t = releaseTable(counts, zero, { epsilon: 1, sensitivity: 2, threshold: 0 });
    expect(t.map((r) => r.map((c) => c.published))).toEqual(counts);
  });

  it('clamps at zero, rounds, and suppresses below the threshold', () => {
    const t = releaseTable([[1, 10]], [[-5, 0.3]], { epsilon: 1, sensitivity: 1, threshold: 5 });
    expect(t[0]![0]).toEqual({ trueCount: 1, noisy: 0, published: null });
    expect(t[0]![1]).toEqual({ trueCount: 10, noisy: 10, published: 10 });
  });

  it('noise grows as epsilon shrinks', () => {
    const noise = [[1]];
    const at = (eps: number) => releaseTable([[50]], noise, { epsilon: eps, sensitivity: 1, threshold: 0 })[0]![0]!.noisy;
    expect(at(10)).toBe(50);
    expect(at(0.1)).toBe(60);
  });

  it('rejects malformed tables', () => {
    expect(() => releaseTable([[1.5]], [[0]], { epsilon: 1, sensitivity: 1, threshold: 0 })).toThrow();
    expect(() => releaseTable([[-1]], [[0]], { epsilon: 1, sensitivity: 1, threshold: 0 })).toThrow();
    expect(() => releaseTable([[1, 2]], [[0]], { epsilon: 1, sensitivity: 1, threshold: 0 })).toThrow();
    expect(() => releaseTable([[1]], [[0]], { epsilon: 1, sensitivity: 1, threshold: -1 })).toThrow();
  });
});
