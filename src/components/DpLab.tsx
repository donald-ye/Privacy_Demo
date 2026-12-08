import { useMemo, useState } from 'react';
import { ARMS, COUNTS, DIFFERENCING, EVENTS, RELEASES } from '../core/data/registry';
import { drawNoise, halfWidth95, laplaceScale, releaseTable, secure, seeded, splitBudget } from '../core/dp';

const SPLITS = [
  { id: 'weighted', label: 'Weighted 20 / 50 / 30', weights: [0.2, 0.5, 0.3] },
  { id: 'even', label: 'Even thirds', weights: [1, 1, 1] },
  { id: 'primary', label: 'Primary completion only', weights: [0, 1, 0] },
] as const;

interface LabSettings {
  epsilon: number;
  bound: number;
  threshold: number;
  split: (typeof SPLITS)[number]['id'];
}

const DEFAULTS: LabSettings = { epsilon: 3, bound: 2, threshold: 5, split: 'weighted' };

/** Read ?dp=eps:bound:threshold:split, falling back to defaults for anything out of range. */
function settingsFromUrl(): LabSettings {
  const raw = new URLSearchParams(window.location.search).get('dp');
  if (!raw) return DEFAULTS;
  const [e, b, t, sp] = raw.split(':');
  const num = (v: string | undefined, lo: number, hi: number, dflt: number) => {
    const x = Number(v);
    return Number.isFinite(x) && x >= lo && x <= hi ? x : dflt;
  };
  return {
    epsilon: num(e, 0.1, 8, DEFAULTS.epsilon),
    bound: Math.round(num(b, 1, 5, DEFAULTS.bound)),
    threshold: Math.round(num(t, 0, 11, DEFAULTS.threshold)),
    split: SPLITS.some((s) => s.id === sp) ? (sp as LabSettings['split']) : DEFAULTS.split,
  };
}

const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '–');

export function DpLab() {
  const [initial] = useState(settingsFromUrl);
  const [epsilon, setEpsilon] = useState(initial.epsilon);
  const [splitId, setSplitId] = useState(initial.split);
  const [bound, setBound] = useState(initial.bound);
  const [threshold, setThreshold] = useState(initial.threshold);
  const [release, setRelease] = useState(1);
  const [showTrue, setShowTrue] = useState(true);
  const [noise, setNoise] = useState(() => COUNTS.map((t) => drawNoise(t, seeded(4201))));

  const split = SPLITS.find((s) => s.id === splitId)!;
  const perRelease = useMemo(() => splitBudget(epsilon, [...split.weights]), [epsilon, split]);

  const tables = useMemo(
    () =>
      COUNTS.map((counts, r) => {
        const eps = perRelease[r]!;
        return eps > 0 ? releaseTable(counts, noise[r]!, { epsilon: eps, sensitivity: bound, threshold }) : null;
      }),
    [perRelease, noise, bound, threshold],
  );

  const eps = perRelease[release]!;
  const scale = eps > 0 ? laplaceScale(bound, eps) : Infinity;
  const table = tables[release];

  const { event, arm, from, to } = DIFFERENCING;
  const exactFrom = COUNTS[from]![event]![arm]!, exactTo = COUNTS[to]![event]![arm]!;
  const dpFrom = tables[from]?.[event]?.[arm]?.noisy, dpTo = tables[to]?.[event]?.[arm]?.noisy;

  return (
    <div className="lab-layout">
      <aside className="controls" aria-label="Release settings">
        <h2>Release settings</h2>
        <label className="field">
          <span>
            Total &epsilon; <output>{epsilon.toFixed(1)}</output>
          </span>
          <input type="range" min={0.1} max={8} step={0.1} value={epsilon} onChange={(e) => setEpsilon(+e.target.value)} />
          <small>Covers all three releases together.</small>
        </label>
        <label className="field">
          <span>Split across releases</span>
          <select value={splitId} onChange={(e) => setSplitId(e.target.value as typeof splitId)}>
            {SPLITS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>
            Contribution bound <output>{bound}</output>
          </span>
          <input type="range" min={1} max={5} step={1} value={bound} onChange={(e) => setBound(+e.target.value)} />
          <small>Most event types one participant can count toward. This is the sensitivity.</small>
        </label>
        <label className="field">
          <span>
            Suppress below <output>{threshold === 0 ? 'off' : threshold}</output>
          </span>
          <input type="range" min={0} max={11} step={1} value={threshold} onChange={(e) => setThreshold(+e.target.value)} />
          <small>Applied after noise, so it costs no budget.</small>
        </label>
        <label className="check">
          <input type="checkbox" checked={showTrue} onChange={(e) => setShowTrue(e.target.checked)} /> Show true counts
        </label>
        <button className="button" onClick={() => setNoise(COUNTS.map((t) => drawNoise(t, secure())))}>
          Draw new noise
        </button>

        <dl className="stats">
          <dt>&epsilon; for this release</dt>
          <dd>{fmt(eps)}</dd>
          <dt>Laplace scale b</dt>
          <dd>{fmt(scale)}</dd>
          <dt>95% of counts within</dt>
          <dd>&plusmn;{fmt(halfWidth95(scale), 1)}</dd>
          <dt>Total &epsilon; across releases</dt>
          <dd>{fmt(perRelease.reduce((s, x) => s + x, 0), 1)}</dd>
        </dl>
      </aside>

      <div>
        <div className="segmented" role="tablist" aria-label="Release">
          {RELEASES.map((r, i) => (
            <button key={r.name} role="tab" aria-selected={release === i} onClick={() => setRelease(i)}>
              {r.name}
              <small>
                {r.when} &middot; &epsilon; {fmt(perRelease[i]!)}
              </small>
            </button>
          ))}
        </div>

        <table className="data">
          <caption>
            <b>Table 1.</b> Participants with at least one adverse event, by arm. {RELEASES[release]!.name} release.
          </caption>
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Organ class</th>
              {ARMS.map((a) => (
                <th key={a.name} scope="col" className="num">
                  {a.name}
                  <br />
                  <span className="muted">n = {a.n}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!table && (
              <tr>
                <td colSpan={2 + ARMS.length} className="muted">
                  No budget assigned to this release, so nothing is published.
                </td>
              </tr>
            )}
            {table?.map((row, ei) => (
              <tr key={EVENTS[ei]!.term}>
                <th scope="row">
                  {EVENTS[ei]!.term}
                  {EVENTS[ei]!.serious && <sup title="Serious adverse event">SAE</sup>}
                </th>
                <td className="muted">{EVENTS[ei]!.soc}</td>
                {row.map((c, ai) => (
                  <td key={ai} className="num">
                    {c.published === null ? <span className="suppressed">&lt;{threshold}</span> : c.published}
                    {showTrue && <span className="true-count"> ({c.trueCount})</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="table-note">
          Laplace mechanism, participant-level, sensitivity {bound}, &epsilon; = {fmt(eps)}. Counts rounded and clamped
          at 0; counts under {threshold} shown as &lt;{threshold}.{showTrue && ' True values in parentheses.'}
        </p>

        <h3>Differencing check</h3>
        <p>
          Between the primary completion and updated releases, one more participant in the 20 mg arm (n = 12) had a
          hepatic enzyme increase. If both tables are exact, subtracting them points to that person. With DP, the
          difference is mostly noise, and the total &epsilon; limits what all three releases reveal together.
        </p>
        <table className="data compact">
          <thead>
            <tr>
              <th scope="col">Hepatic enzyme increased, 20 mg</th>
              <th scope="col" className="num">Primary</th>
              <th scope="col" className="num">Updated</th>
              <th scope="col" className="num">Difference</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Exact</th>
              <td className="num">{exactFrom}</td>
              <td className="num">{exactTo}</td>
              <td className="num risk-text">+{exactTo - exactFrom}</td>
            </tr>
            <tr>
              <th scope="row">With DP (before suppression)</th>
              <td className="num">{dpFrom ?? '–'}</td>
              <td className="num">{dpTo ?? '–'}</td>
              <td className="num">
                {dpFrom !== undefined && dpTo !== undefined ? `${dpTo - dpFrom >= 0 ? '+' : ''}${dpTo - dpFrom}` : '–'}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="table-note">Press &ldquo;Draw new noise&rdquo; a few times and watch the DP difference move.</p>
      </div>
    </div>
  );
}
