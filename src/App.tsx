import { Component, useEffect, useState, type ReactNode } from 'react';
import { DpLab } from './components/DpLab';
import { KAnonLab } from './components/KAnonLab';
import { ToolPage } from './components/ToolPage';

const PAGES = [
  { id: 'tool', label: 'Decision tool' },
  { id: 'dp', label: 'Differential privacy' },
  { id: 'kanon', label: 'k-anonymity' },
] as const;
type PageId = (typeof PAGES)[number]['id'];

function pageFromHash(): PageId {
  const h = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return PAGES.some((p) => p.id === h) ? (h as PageId) : 'tool';
}

export function App() {
  const [page, setPage] = useState<PageId>(pageFromHash);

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

  return (
    <>
      <header className="masthead">
        <div className="wrap masthead-row">
          <div>
            <div className="eyebrow">Policy of Privacy Technologies &middot; Final project</div>
            <h1>Privacy Decision Tool</h1>
          </div>
          <p className="byline">
            Donald Ye, Ewan Huh, Kyle Deng, Chi En Peng
          </p>
        </div>
        <nav className="wrap tabs" aria-label="Sections">
          {PAGES.map((p) => (
            <a
              key={p.id}
              href={`#/${p.id}`}
              aria-current={page === p.id ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                go(p.id);
              }}
            >
              {p.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="wrap">
        <ErrorBoundary key={page}>
          {page === 'tool' && <ToolPage onOpenLab={go} />}
          {page === 'dp' && <DpLab />}
          {page === 'kanon' && <KAnonLab />}
        </ErrorBoundary>
      </main>
      <footer className="wrap">
        <p className="footer">
          All participant data in this tool is made up for demonstration. Nothing here is legal advice.
        </p>
      </footer>
    </>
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
        <div className="callout risk" role="alert">
          <strong>Something went wrong on this page.</strong> {this.state.error.message}{' '}
          <button className="link-button" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
