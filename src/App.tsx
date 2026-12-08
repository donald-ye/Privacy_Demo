import { Component, useEffect, useState, type ReactNode } from 'react';
import { AssessmentPage } from './components/AssessmentPage';
import { DpLab } from './components/DpLab';
import { Icon, Logo } from './components/Icon';
import { KAnonLab } from './components/KAnonLab';
import { PlanPage } from './components/PlanPage';
import { ReportPage } from './components/ReportPage';
import { progress } from './core/questions';
import { TECHNOLOGIES } from './core/technologies';
import { PRODUCT } from './product';
import { useAssessment } from './state';

const PAGES = [
  { id: 'assess', label: 'Assessment', icon: 'clipboard', group: 'Workflow' },
  { id: 'plan', label: 'Implementation plan', icon: 'sliders', group: 'Workflow' },
  { id: 'report', label: 'Report', icon: 'file', group: 'Workflow' },
  { id: 'dp', label: 'Differential privacy', icon: 'wave', group: 'Labs' },
  { id: 'kanon', label: 'k-anonymity', icon: 'users', group: 'Labs' },
] as const;
export type PageId = (typeof PAGES)[number]['id'];

const TITLES: Record<PageId, { title: string; sub: string }> = {
  assess: { title: 'Assessment', sub: 'Describe any data release in a few questions. The recommendation updates as you go.' },
  plan: { title: 'Implementation plan', sub: 'Settle the parameters for the recommended technology and the legal steps.' },
  report: { title: 'Report', sub: 'A summary you can export, print, or share with your team.' },
  dp: { title: 'Differential privacy lab', sub: 'Worked example from our case study: adverse event counts from a clinical trial, released with the Laplace mechanism.' },
  kanon: { title: 'k-anonymity lab', sub: 'Worked example from our case study: trial participant records generalized until each person hides in a group.' },
};

function pageFromHash(): PageId {
  const h = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (h === 'tool') return 'assess';
  return PAGES.some((p) => p.id === h) ? (h as PageId) : 'assess';
}

export function App() {
  const [page, setPage] = useState<PageId>(pageFromHash);
  const [copied, setCopied] = useState(false);
  const a = useAssessment();
  const { answered, total } = progress(a.answers);

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: PageId, dpParams?: string) => {
    const params = new URLSearchParams(window.location.search);
    if (dpParams) params.set('dp', dpParams);
    const qs = params.toString();
    window.history.pushState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}#/${id}`);
    setPage(id);
    window.scrollTo(0, 0);
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt('Copy this link', window.location.href);
    }
  };

  const status = a.rec ? (answered === total ? 'Complete' : 'In progress') : answered ? 'In progress' : 'Not started';

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <Logo />
          <div>
            <div className="brand-name">{PRODUCT.name}</div>
            <div className="brand-tag">{PRODUCT.tagline}</div>
          </div>
        </div>

        <div className="workspace">
          <div className="workspace-label">Assessment</div>
          <div className="workspace-name">{a.name}</div>
          <div className="workspace-meta">
            <span className={`dot ${status === 'Complete' ? 'ok' : status === 'In progress' ? 'warn' : ''}`} />
            {status}
          </div>
          {a.rec && <div className="workspace-tech">{TECHNOLOGIES[a.rec.leaf].name}</div>}
        </div>

        {(['Workflow', 'Labs'] as const).map((group) => (
          <nav key={group} className="nav" aria-label={group}>
            <div className="nav-group">{group}</div>
            {PAGES.filter((p) => p.group === group).map((p, i) => (
              <a
                key={p.id}
                href={`#/${p.id}`}
                aria-current={page === p.id ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(p.id);
                }}
              >
                <Icon name={p.icon} />
                <span>{p.label}</span>
                {group === 'Workflow' && <span className="nav-step">{i + 1}</span>}
              </a>
            ))}
          </nav>
        ))}

        <div className="sidebar-foot">
          <div>{PRODUCT.course}</div>
          <div className="muted">{PRODUCT.team}</div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <div className="crumbs">
              {page === 'dp' || page === 'kanon' ? 'Labs' : a.name} <span>/</span> {TITLES[page].title}
            </div>
            <h1>{TITLES[page].title}</h1>
            <p className="subtitle">{TITLES[page].sub}</p>
          </div>
          <div className="topbar-actions">
            <button className="btn ghost" onClick={share}>
              <Icon name={copied ? 'check' : 'link'} />
              {copied ? 'Link copied' : 'Share'}
            </button>
            {page !== 'report' && a.rec && (
              <button className="btn primary" onClick={() => go('report')}>
                View report <Icon name="arrow" />
              </button>
            )}
          </div>
        </header>

        <main className="content">
          <ErrorBoundary key={page}>
            {page === 'assess' && <AssessmentPage a={a} go={go} />}
            {page === 'plan' && <PlanPage a={a} go={go} />}
            {page === 'report' && <ReportPage a={a} go={go} />}
            {page === 'dp' && <DpLab />}
            {page === 'kanon' && <KAnonLab />}
          </ErrorBoundary>
        </main>
        <footer className="footer">
          Lab data is a synthetic example (clinical trial registry). {PRODUCT.name} gives decision support, not legal advice.
        </footer>
      </div>
    </div>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="banner risk" role="alert">
          <Icon name="alert" />
          <div>
            <strong>This page hit an error.</strong> {this.state.error.message}{' '}
            <button className="link" onClick={() => this.setState({ error: null })}>
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
