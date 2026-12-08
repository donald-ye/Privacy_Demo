// Laplace mechanism for releasing a table of counts, plus budget splitting.
//
// Each count is "participants in this arm with at least one event of type X".
// A participant belongs to one arm and, after clipping, counts toward at most
// `bound` event types, so adding or removing one participant changes the
// table by at most `bound` in L1 norm. That is the sensitivity.

export interface Rng {
  /** Uniform on [0, 1). */
  next(): number;
}

/** Small seeded PRNG so the demo is reproducible. Not for real releases. */
export function seeded(seed: number): Rng {
  let t = seed >>> 0;
  return {
    next() {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** Cryptographically secure randomness, which is what a real release should use. */
export function secure(): Rng {
  const buf = new Uint32Array(1);
  return {
    next() {
      crypto.getRandomValues(buf);
      return buf[0]! / 4294967296;
    },
  };
}

/** One draw from Laplace(0, 1) by inverse CDF. Scale it by b for Laplace(0, b). */
export function unitLaplace(rng: Rng): number {
  for (;;) {
    const u = rng.next() - 0.5; // [-0.5, 0.5)
    const tail = 1 - 2 * Math.abs(u);
    if (tail > 0) return -Math.sign(u) * Math.log(tail);
  }
}

function assertPositive(name: string, x: number): void {
  if (!Number.isFinite(x) || x <= 0) throw new RangeError(`${name} must be a positive finite number, got ${x}`);
}

export function laplaceScale(sensitivity: number, epsilon: number): number {
  assertPositive('sensitivity', sensitivity);
  assertPositive('epsilon', epsilon);
  return sensitivity / epsilon;
}

/** Half-width of the interval that contains 95% of Laplace(0, b) draws: b ln 20. */
export function halfWidth95(scale: number): number {
  return scale * Math.log(20);
}

/**
 * Split a total epsilon across releases in proportion to `weights`.
 * Zero weight means that release gets no budget and publishes nothing.
 * By sequential composition the parts add back up to `total`.
 */
export function splitBudget(total: number, weights: number[]): number[] {
  assertPositive('total epsilon', total);
  if (weights.length === 0) throw new RangeError('need at least one release');
  if (weights.some((w) => !Number.isFinite(w) || w < 0)) throw new RangeError('weights must be non-negative');
  const sum = weights.reduce((s, w) => s + w, 0);
  if (sum <= 0) throw new RangeError('at least one weight must be positive');
  return weights.map((w) => (total * w) / sum);
}

export interface CellResult {
  trueCount: number;
  /** Rounded and clamped noisy count, before suppression. */
  noisy: number;
  /** What gets published. null means suppressed. */
  published: number | null;
}

export interface ReleaseOptions {
  epsilon: number;
  sensitivity: number;
  /** Suppress published counts strictly below this. 0 turns suppression off. */
  threshold: number;
}

/**
 * Apply the mechanism to a table using pre-drawn unit Laplace noise. Keeping
 * the noise separate means moving a slider rescales the same draws instead of
 * re-rolling them, which makes the effect of epsilon visible.
 */
export function releaseTable(counts: number[][], noise: number[][], opts: ReleaseOptions): CellResult[][] {
  const b = laplaceScale(opts.sensitivity, opts.epsilon);
  if (!Number.isFinite(opts.threshold) || opts.threshold < 0) throw new RangeError('threshold must be >= 0');
  return counts.map((row, i) =>
    row.map((trueCount, j) => {
      if (!Number.isInteger(trueCount) || trueCount < 0) throw new RangeError(`bad count at [${i}][${j}]: ${trueCount}`);
      const z = noise[i]?.[j];
      if (z === undefined || !Number.isFinite(z)) throw new RangeError(`missing noise at [${i}][${j}]`);
      const noisy = Math.max(0, Math.round(trueCount + b * z));
      return { trueCount, noisy, published: noisy < opts.threshold ? null : noisy };
    }),
  );
}

export function drawNoise(shape: number[][], rng: Rng): number[][] {
  return shape.map((row) => row.map(() => unitLaplace(rng)));
}
