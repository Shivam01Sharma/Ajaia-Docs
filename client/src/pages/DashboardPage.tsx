import { CircleAlert, Clock, FilePlus2, FileText, Inbox, LayoutGrid, List, Plus, RefreshCw, Search, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { DocumentList, DocumentSummary } from '../api/types';
import { DocCard } from '../components/DocCard';
import { EmptyState } from '../components/EmptyState';
import { ImportButton } from '../components/ImportButton';
import { ConfirmDialog } from '../components/Modal';
import { DocCardSkeleton, Spinner } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import { TopBar } from '../components/TopBar';
import { useAuth } from '../context/AuthContext';
import { firstName, relativeTime } from '../lib/format';

type Tab = 'owned' | 'shared';
type View = 'grid' | 'list';

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [docs, setDocs] = useState<DocumentList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('owned');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('grid');
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<DocumentSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setDocs(await api.listDocuments());
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load your documents'));
    }
  }, []);

  useEffect(() => {
    document.title = 'Documents – Ajaia Docs';
    void load();
  }, [load]);

  const createDoc = async () => {
    setCreating(true);
    try {
      const doc = await api.createDocument();
      navigate(`/d/${doc.id}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not create a document'));
      setCreating(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteDocument(toDelete.id);
      setDocs((d) => d && { ...d, owned: d.owned.filter((x) => x.id !== toDelete.id) });
      toast.success(`Deleted “${toDelete.title}”`);
      setToDelete(null);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete the document'));
    } finally {
      setDeleting(false);
    }
  };

  const visible = useMemo(() => {
    const list = docs?.[tab] ?? [];
    const q = query.trim().toLowerCase();
    return q ? list.filter((d) => d.title.toLowerCase().includes(q) || d.owner.name.toLowerCase().includes(q)) : list;
  }, [docs, tab, query]);

  const lastEdited = useMemo(() => {
    const all = docs ? [...docs.owned, ...docs.shared] : [];
    return all.reduce<string | null>((max, d) => (!max || d.updated_at > max ? d.updated_at : max), null);
  }, [docs]);

  const newDocButton = (
    <button type="button" className="btn btn--primary" onClick={createDoc} disabled={creating}>
      {creating ? <Spinner size={16} /> : <Plus size={18} />}
      New document
    </button>
  );

  return (
    <div className="app-shell">
      <TopBar
        center={
          <div className="search">
            <Search size={16} className="search__icon" aria-hidden="true" />
            <input
              className="input input--search"
              type="search"
              placeholder="Search documents"
              aria-label="Search documents"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="search__clear" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>
        }
      />
      <main className="dashboard">
        <section className="hero">
          <div className="hero__text">
            <p className="hero__eyebrow">Your workspace</p>
            <h1 className="hero__title">{user ? `${greeting()}, ${firstName(user.name)}` : 'Your documents'}</h1>
            <p className="hero__subtitle">Pick up where you left off, start a blank page, or import an existing file.</p>
          </div>
          <div className="hero__actions">
            <div className="hero__buttons">
              {newDocButton}
              <ImportButton />
            </div>
            <p className="hero__hint">Import supports .txt, .md and .docx · up to 5 MB</p>
          </div>
        </section>

        <section className="stats" aria-label="Overview">
          <div className="stat">
            <span className="stat__icon stat__icon--indigo"><FileText size={18} /></span>
            <span className="stat__value">{docs ? docs.owned.length : '–'}</span>
            <span className="stat__label">Owned by me</span>
          </div>
          <div className="stat">
            <span className="stat__icon stat__icon--green"><Users size={18} /></span>
            <span className="stat__value">{docs ? docs.shared.length : '–'}</span>
            <span className="stat__label">Shared with me</span>
          </div>
          <div className="stat">
            <span className="stat__icon stat__icon--amber"><Clock size={18} /></span>
            <span className="stat__value stat__value--sm">{lastEdited ? relativeTime(lastEdited) : '–'}</span>
            <span className="stat__label">Last activity</span>
          </div>
        </section>

        <section className="library">
          <div className="library__header">
            <div className="tabs" role="tablist" aria-label="Document lists">
              {(['owned', 'shared'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls="library-panel"
                  className={`tab${tab === t ? ' is-active' : ''}`}
                  onClick={() => setTab(t)}
                >
                  {t === 'owned' ? <FileText size={15} aria-hidden="true" /> : <Users size={15} aria-hidden="true" />}
                  {t === 'owned' ? 'Owned by me' : 'Shared with me'}
                  <span className="count">{docs ? docs[t].length : '·'}</span>
                </button>
              ))}
            </div>
            <div className="view-toggle" role="group" aria-label="Layout">
              <button
                type="button"
                className={`view-toggle__btn${view === 'grid' ? ' is-active' : ''}`}
                aria-label="Grid view"
                aria-pressed={view === 'grid'}
                data-tooltip="Grid view"
                onClick={() => setView('grid')}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                className={`view-toggle__btn${view === 'list' ? ' is-active' : ''}`}
                aria-label="List view"
                aria-pressed={view === 'list'}
                data-tooltip="List view"
                onClick={() => setView('list')}
              >
                <List size={16} />
              </button>
            </div>
          </div>

          <div id="library-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {loadError ? (
              <EmptyState
                icon={<CircleAlert size={26} />}
                title="We couldn’t load your documents"
                description={loadError}
                action={
                  <button type="button" className="btn btn--secondary" onClick={() => void load()}>
                    <RefreshCw size={16} /> Try again
                  </button>
                }
              />
            ) : !docs ? (
              <div className={`doc-grid doc-grid--${view}`}>
                {Array.from({ length: 6 }, (_, i) => (
                  <DocCardSkeleton key={i} />
                ))}
              </div>
            ) : visible.length > 0 ? (
              <div className={`doc-grid doc-grid--${view}`}>
                {visible.map((d) => (
                  <DocCard key={d.id} doc={d} onDelete={tab === 'owned' ? setToDelete : undefined} />
                ))}
              </div>
            ) : query ? (
              <EmptyState
                compact
                icon={<Search size={26} />}
                title="No matching documents"
                description={<>Nothing in this list matches “{query.trim()}”.</>}
                action={
                  <button type="button" className="btn btn--ghost" onClick={() => setQuery('')}>
                    Clear search
                  </button>
                }
              />
            ) : tab === 'owned' ? (
              <EmptyState
                icon={<FilePlus2 size={26} />}
                title="No documents yet"
                description="Start from a blank page or import a .txt, .md or .docx file. Your documents will appear here."
                action={
                  <div className="hero__buttons">
                    {newDocButton}
                    <ImportButton />
                  </div>
                }
              />
            ) : (
              <EmptyState
                icon={<Inbox size={26} />}
                title="Nothing shared with you yet"
                description="When a teammate shares a document with you, it will show up here with your role."
              />
            )}
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete document?"
        message={
          <>
            “<strong>{toDelete?.title}</strong>” will be permanently deleted for you and everyone it’s shared with. This
            can’t be undone.
          </>
        }
        confirmLabel="Delete document"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
