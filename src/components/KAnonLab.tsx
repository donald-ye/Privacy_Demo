import { useMemo, useState } from 'react';
import { PARTICIPANTS } from '../core/data/registry';
import { assess, generalize, type AgeLevel, type Generalization, type SexLevel, type ZipLevel } from '../core/kanon';

export function KAnonLab() {
  const [k, setK] = useState(3);
  const [g, setG] = useState<Generalization>({ age: 'band10', zip: 'prefix3', sex: 'shown' });
  const [suppress, setSuppress] = useState(false);

  const result = useMemo(() => assess(PARTICIPANTS, g, k, { suppressSmallGroups: suppress }), [g, k, suppress]);
  const set = <K extends keyof Generalization>(key: K, v: Generalization[K]) => setG((x) => ({ ...x, [key]: v }));

  return (
    <div className="lab-layout">
      <aside className="controls" aria-label="Generalization settings">
        <h2>Generalization</h2>
        <label className="field">
          <span>
            Target k <output>{k}</output>
          </span>
          <input type="range" min={2} max={6} value={k} onChange={(e) => setK(+e.target.value)} />
        </label>
        <label className="field">
          <span>Age</span>
          <select value={g.age} onChange={(e) => set('age', e.target.value as AgeLevel)}>
            <option value="exact">Exact</option>
            <option value="band5">5-year bands</option>
            <option value="band10">10-year bands</option>
            <option value="hidden">Removed</option>
          </select>
        </label>
        <label className="field">
          <span>ZIP code</span>
          <select value={g.zip} onChange={(e) => set('zip', e.target.value as ZipLevel)}>
            <option value="full">5 digits</option>
            <option value="prefix3">First 3 digits</option>
            <option value="hidden">Removed</option>
          </select>
        </label>
        <label className="field">
          <span>Sex</span>
          <select value={g.sex} onChange={(e) => set('sex', e.target.value as SexLevel)}>
            <option value="shown">Shown</option>
            <option value="hidden">Removed</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={suppress} onChange={(e) => setSuppress(e.target.checked)} /> Drop rows in
          groups smaller than k
        </label>

        <dl className="stats">
          <dt>Achieved k</dt>
          <dd className={result.k < k ? 'risk-text' : undefined}>{result.k}</dd>
          <dt>l (distinct events, worst group)</dt>
          <dd className={result.l < 2 ? 'risk-text' : undefined}>{result.l}</dd>
          <dt>Rows released</dt>
          <dd>
            {result.released} of {PARTICIPANTS.length}
          </dd>
          <dt>Groups</dt>
          <dd>{result.groups.length}</dd>
        </dl>
      </aside>

      <div>
        <h2 className="sr-only">Released records</h2>
        {result.belowK.length > 0 && (
          <div className="callout risk">
            <b>Not {k}-anonymous.</b> {result.belowK.length} group{result.belowK.length > 1 ? 's have' : ' has'} fewer
            than {k} rows (marked below). Generalize further or drop those rows. The youngest and oldest participants are
            usually the ones left alone, which is the small-groups problem from the slides.
          </div>
        )}
        {result.homogeneous.length > 0 && (
          <div className="callout check">
            <b>Homogeneity.</b> {result.homogeneous.length} group{result.homogeneous.length > 1 ? 's meet' : ' meets'} k
            but every row has the same event ({[...new Set(result.homogeneous.map((h) => h.members[0]!.event))].join(', ')}
            ). Knowing someone is in that group tells you their event. l-diversity catches this.
          </div>
        )}
        {result.belowK.length === 0 && result.homogeneous.length === 0 && result.released > 0 && (
          <div className="callout ok">
            <b>{k}-anonymous with l = {result.l}.</b> Every group has at least {k} rows and more than one event.
          </div>
        )}

        <table className="data">
          <caption>
            <b>Table 2.</b> Participant records after generalization. Age, ZIP and sex are quasi-identifiers; the adverse
            event is sensitive.
          </caption>
          <thead>
            <tr>
              <th scope="col">Group</th>
              <th scope="col">Age</th>
              <th scope="col">ZIP</th>
              <th scope="col">Sex</th>
              <th scope="col">Adverse event</th>
              <th scope="col" className="num">
                Group size
              </th>
            </tr>
          </thead>
          {result.groups.map((grp, gi) => {
            const small = grp.members.length < k;
            const homo = !small && grp.distinctEvents === 1;
            return (
              <tbody key={grp.key} className={small ? 'row-risk' : homo ? 'row-check' : undefined}>
                {grp.members.map((m, i) => {
                  const qi = generalize(m, g);
                  return (
                    <tr key={m.id}>
                      {i === 0 && (
                        <th scope="rowgroup" rowSpan={grp.members.length}>
                          {gi + 1}
                        </th>
                      )}
                      <td>{qi.age}</td>
                      <td>{qi.zip}</td>
                      <td>{qi.sex}</td>
                      <td>{m.event}</td>
                      {i === 0 && (
                        <td rowSpan={grp.members.length} className="num">
                          {grp.members.length}
                          {small && <span className="tag risk">below k</span>}
                          {homo && <span className="tag check">same event</span>}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
        {result.suppressed > 0 && (
          <p className="table-note">
            {result.suppressed} row{result.suppressed > 1 ? 's' : ''} dropped.
          </p>
        )}
      </div>
    </div>
  );
}
