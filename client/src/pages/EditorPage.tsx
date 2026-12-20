import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { ArrowLeft, CircleAlert, Eye, FileText, History, RefreshCw, RotateCcw, Share2, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, errorMessage } from '../api/client';
import type { DocumentDetail, DocumentVersion, ShareList } from '../api/types';
import { Avatar, AvatarStack } from '../components/Avatar';
import { RolePill } from '../components/DocCard';
import { EmptyState } from '../components/EmptyState';
import { ExportMenu } from '../components/ExportMenu';
import { ConfirmDialog } from '../components/Modal';
import { SaveIndicator } from '../components/SaveIndicator';
import { ShareModal } from '../components/ShareModal';
import { Skeleton } from '../components/Skeleton';
import { TitleInput } from '../components/TitleInput';
import { useToast } from '../components/Toast';
import { Toolbar } from '../components/Toolbar';
import { VersionHistoryPanel } from '../components/VersionHistoryPanel';
import { type PreviewState, VersionPreview } from '../components/VersionPreview';
import { useAuth } from '../context/AuthContext';
import { useAutosave } from '../hooks/useAutosave';
import { createEditorExtensions } from '../lib/editorExtensions';
import { firstName, fullDateTime, relativeTime } from '../lib/format';
import { NotFoundPage } from './NotFoundPage';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; doc: DocumentDetail }
  | { status: 'missing' }
  | { status: 'error'; message: string };

/** Route /d/:id — loads the document, then mounts a fresh workspace per document id. */
export function EditorPage() {
  const { id = '' } = useParams();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    api
      .getDocument(id)
      .then((doc) => !cancelled && setState({ status: 'ready', doc }))
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 403)) setState({ status: 'missing' });
        else setState({ status: 'error', message: errorMessage(err, 'Could not open this document') });
      });
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  if (state.status === 'missing') {
    return (
      <NotFoundPage
        title="Document not found"
        message="This document doesn’t exist, was deleted, or hasn’t been shared with you. Ask the owner to share it."
      />
    );
  }
  if (state.status === 'error') {
    return (
      <div className="center-screen">
        <EmptyState
          icon={<CircleAlert size={26} />}
          title="Something went wrong"
          description={state.message}
          action={
            <div className="hero__buttons">
              <Link to="/" className="btn btn--secondary">
                <ArrowLeft size={16} /> All documents
              </Link>
              <button type="button" className="btn btn--primary" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw size={16} /> Try again
              </button>
            </div>
          }
        />
      </div>
    );
  }
  if (state.status === 'loading') return <EditorSkeleton />;
  return <DocumentWorkspace key={state.doc.id} initialDoc={state.doc} />;
}

function DocumentWorkspace({ initialDoc }: { initialDoc: DocumentDetail }) {
  const { user } = useAuth();
  const toast = useToast();
  const [doc, setDoc] = useState(initialDoc);
  const [access, setAccess] = useState<ShareList | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const previewSeq = useRef(0);

  const canEdit = doc.role !== 'viewer';
  const isOwner = doc.role === 'owner';
  const docId = doc.id;

  useEffect(() => {
    document.title = `${doc.title} – Ajaia Docs`;
  }, [doc.title]);

  // Everyone with access may read the access list; used for the avatar stack.
  useEffect(() => {
    api.getShares(docId).then(setAccess).catch(() => setAccess(null));
  }, [docId]);

  const saveContent = useCallback(
    async (html: string) => {
      const updated = await api.updateDocument(docId, { content_html: html });
      setDoc((d) => ({ ...d, updated_at: updated.updated_at }));
    },
    [docId],
  );
  const autosave = useAutosave(saveContent, 800);
  const { schedule, flush: flushAutosave } = autosave;

  const extensions = useMemo(() => createEditorExtensions(), []);

  const editor = useEditor(
    {
      extensions,
      content: initialDoc.content_html,
      editable: canEdit,
      editorProps: {
        attributes: { class: 'doc-content', 'aria-label': 'Document content', spellcheck: 'true' },
      },
      onUpdate: ({ editor: e }) => schedule(e.getHTML()),
    },
    [],
  );

  // Keep editability in sync with the user's role.
  useEffect(() => {
    if (editor && editor.isEditable !== canEdit) editor.setEditable(canEdit);
  }, [editor, canEdit]);

  const counts = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const text = e?.getText() ?? '';
      return { words: text.trim() ? text.trim().split(/\s+/).length : 0, chars: text.length };
    },
  });

  const saveTitle = async (title: string) => {
    try {
      const updated = await api.updateDocument(docId, { title });
      setDoc((d) => ({ ...d, title: updated.title, updated_at: updated.updated_at }));
      toast.success('Renamed document');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not rename the document'));
      throw err;
    }
  };

  // ── Version history ──────────────────────────────────────────────
  const openVersion = useCallback(
    (version: DocumentVersion, isCurrent: boolean) => {
      const seq = ++previewSeq.current;
      setPreview({ status: 'loading', version, isCurrent });
      // On phones the panel covers the page — get it out of the way to show the preview.
      if (window.matchMedia('(max-width: 640px)').matches) setHistoryOpen(false);
      api
        .getVersion(docId, version.id)
        .then((detail) => seq === previewSeq.current && setPreview({ status: 'ready', version, isCurrent, detail }))
        .catch(
          (err) =>
            seq === previewSeq.current &&
            setPreview({ status: 'error', version, isCurrent, message: errorMessage(err, 'Could not load this version') }),
        );
    },
    [docId],
  );

  const exitPreview = () => {
    previewSeq.current++;
    setPreview(null);
  };

  const restore = async () => {
    if (preview?.status !== 'ready' || !editor) return;
    const { detail } = preview;
    setRestoring(true);
    try {
      // Never lose typing: everything queued must reach the server (and history) first.
      await flushAutosave();
      if (autosave.hasUnsaved()) throw new Error('Your latest changes could not be saved, so nothing was restored. Retry saving first.');
      const updated = await api.restoreVersion(docId, detail.id);
      // emitUpdate: false → loading restored content does not schedule a duplicate autosave.
      editor.commands.setContent(updated.content_html, { emitUpdate: false });
      setDoc((d) => ({ ...d, title: updated.title, content_html: updated.content_html, updated_at: updated.updated_at }));
      setConfirmRestore(false);
      exitPreview();
      setHistoryKey((k) => k + 1);
      toast.success(`Restored the version from ${fullDateTime(detail.created_at)}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not restore this version'));
    } finally {
      setRestoring(false);
    }
  };

  const people = access ? [access.owner, ...access.shares] : [];
  const ownerName = doc.owner.id === user?.id ? 'you' : doc.owner.name;

  return (
    <div className={`editor-shell${historyOpen ? ' has-history' : ''}`}>
      <header className="editor-header no-print">
        <div className="editor-header__main">
          <Link to="/" className="icon-btn" aria-label="Back to documents" data-tooltip="All documents">
            <ArrowLeft size={20} />
          </Link>
          <span className="editor-header__doc-icon" aria-hidden="true">
            <FileText size={20} />
          </span>
          <div className="editor-header__title">
            <TitleInput title={doc.title} disabled={!canEdit} onSave={saveTitle} />
            <div className="editor-header__meta">
              <SaveIndicator status={autosave.status} canEdit={canEdit} onRetry={() => void autosave.retry()} />
              <span className="dot" aria-hidden="true" />
              <span className="hide-sm" title={fullDateTime(doc.updated_at)}>
                Edited {relativeTime(doc.updated_at)}
              </span>
              {!isOwner && <RolePill role={doc.role} />}
            </div>
          </div>

          <div className="editor-header__actions">
            {people.length > 1 && (
              <button
                type="button"
                className="avatar-stack-btn hide-sm"
                onClick={() => isOwner && setShareOpen(true)}
                data-tooltip={`${people.length} people with access`}
                disabled={!isOwner}
              >
                <AvatarStack people={people} />
              </button>
            )}
            <button
              type="button"
              className={`icon-btn${historyOpen ? ' is-active' : ''}`}
              onClick={() => setHistoryOpen((o) => !o)}
              aria-label="Version history"
              aria-pressed={historyOpen}
              data-tooltip="Version history"
              data-history-keep
            >
              <History size={19} />
            </button>
            <ExportMenu title={doc.title} getHtml={() => editor?.getHTML() ?? doc.content_html} />
            {isOwner ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setShareOpen(true)} aria-label="Share document">
                <Share2 size={16} />
                <span className="hide-sm">Share</span>
              </button>
            ) : (
              <span className="shared-by" title={`Owned by ${doc.owner.name}`}>
                {access && <Avatar name={access.owner.name} color={access.owner.avatar_color} size="xs" />}
                <span className="hide-sm">Shared by</span> {doc.owner.name}
              </span>
            )}
            {user && (
              <span className="editor-header__me">
                <Avatar name={user.name} color={user.avatar_color} size="sm" title={`Signed in as ${user.name}`} />
              </span>
            )}
          </div>
        </div>
        {editor && (
          <div className="editor-header__toolbar">
            <Toolbar editor={editor} disabled={!canEdit || preview !== null} />
          </div>
        )}
      </header>

      {!canEdit && (
        <div className="view-banner no-print" role="note">
          <span className="view-banner__icon" aria-hidden="true">
            <Eye size={15} />
          </span>
          <span>
            You have view-only access to this document.{' '}
            <span className="muted">Ask {firstName(doc.owner.name)} for edit access.</span>
          </span>
        </div>
      )}

      <main className="canvas">
        {preview && (
          <VersionPreview
            preview={preview}
            currentTitle={doc.title}
            canRestore={canEdit}
            onBack={exitPreview}
            onRestore={() => setConfirmRestore(true)}
            onRetry={() => openVersion(preview.version, preview.isCurrent)}
          />
        )}
        <article
          hidden={preview !== null}
          className={`page${canEdit ? '' : ' page--readonly'}`}
          onMouseDown={(e) => {
            // Clicking the page margin focuses the end of the document, like a word processor.
            if (canEdit && e.target === e.currentTarget && editor) {
              e.preventDefault();
              editor.commands.focus('end');
            }
          }}
        >
          <h1 className="print-title">{doc.title}</h1>
          <EditorContent editor={editor} />
        </article>
        <footer className="page-footer no-print" hidden={preview !== null}>
          <span className="page-footer__item">
            <strong>{counts?.words ?? 0}</strong> words
          </span>
          <span className="page-footer__sep" aria-hidden="true" />
          <span className="page-footer__item">
            <strong>{counts?.chars ?? 0}</strong> characters
          </span>
          <span className="page-footer__sep" aria-hidden="true" />
          <span className="page-footer__item">
            <Users size={13} aria-hidden="true" /> Owned by {ownerName}
          </span>
          {people.length > 0 && (
            <>
              <span className="page-footer__sep hide-sm" aria-hidden="true" />
              <span className="page-footer__item hide-sm">
                {people.length} {people.length === 1 ? 'person' : 'people'} with access
              </span>
            </>
          )}
        </footer>
      </main>

      <VersionHistoryPanel
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        docId={docId}
        selectedId={preview?.version.id ?? null}
        onSelect={openVersion}
        refreshKey={historyKey}
        beforeLoad={canEdit ? flushAutosave : undefined}
        suspended={confirmRestore}
      />

      {canEdit && (
        <ConfirmDialog
          open={confirmRestore}
          title="Restore this version?"
          tone="primary"
          icon={<RotateCcw size={20} />}
          confirmLabel="Restore version"
          busy={restoring}
          message={
            preview ? (
              <>
                The document will be replaced with the version from <strong>{fullDateTime(preview.version.created_at)}</strong>{' '}
                by {preview.version.author.name}. Your current content stays in history, so you can switch back at any time.
              </>
            ) : null
          }
          onConfirm={() => void restore()}
          onCancel={() => setConfirmRestore(false)}
        />
      )}

      {isOwner && (
        <ShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          docId={docId}
          docTitle={doc.title}
          onChange={setAccess}
        />
      )}
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="editor-shell" aria-busy="true" aria-label="Loading document">
      <header className="editor-header">
        <div className="editor-header__main">
          <Skeleton width={36} height={36} radius={10} />
          <div className="editor-header__title">
            <Skeleton width={240} height={20} />
            <Skeleton width={140} height={12} style={{ marginTop: 8 }} />
          </div>
        </div>
        <div className="editor-header__toolbar">
          <Skeleton width="min(640px, 100%)" height={34} radius={10} />
        </div>
      </header>
      <main className="canvas">
        <div className="page">
          <Skeleton width="55%" height={30} />
          {[92, 100, 86, 95, 60].map((w, i) => (
            <Skeleton key={i} width={`${w}%`} height={14} style={{ marginTop: i === 0 ? 28 : 14 }} />
          ))}
        </div>
      </main>
    </div>
  );
}
