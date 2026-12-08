import type { PageId } from '../App';
import type { Decision } from '../core/implementation';
import { Icon } from './Icon';

export function DecisionTable({ decisions }: { decisions: Decision[] }) {
  return (
    <dl className="decisions">
      {decisions.map((d, i) => (
        <div key={`${d.topic}-${i}`} className={`decision${d.pending ? ' pending' : ''}${d.level ? ` ${d.level}` : ''}`}>
          <dt>{d.topic}</dt>
          <dd>
            {d.pending ? (
              <span className="pending-text">{d.why}</span>
            ) : (
              <>
                <div className="decision-choice">
                  {d.level && <Icon name="alert" size={13} />}
                  {d.choice}
                </div>
                <div className="decision-why">{d.why}</div>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function NeedsAssessment({ go }: { go: (p: PageId) => void }) {
  return (
    <div className="card empty-state">
      <Icon name="clipboard" size={28} />
      <h2>Finish the assessment first</h2>
      <p>This page fills in once the assessment reaches a recommended technology.</p>
      <button className="btn primary" onClick={() => go('assess')}>
        Go to assessment <Icon name="arrow" />
      </button>
    </div>
  );
}
