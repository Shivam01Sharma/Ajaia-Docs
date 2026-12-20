import { EditorContent, useEditor } from '@tiptap/react';
import { ArrowLeft, CircleAlert, History, RefreshCw, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import type { DocumentVersion, DocumentVersionDetail } from '../api/types';
import { createEditorExtensions } from '../lib/editorExtensions';
import { fullDateTime, relativeTime } from '../lib/format';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';
import { REASON_META } from './VersionHistoryPanel';

export type PreviewState =
  | { status: 'loading'; version: DocumentVersion; isCurrent: boolean }
  | { status: 'ready'; version: DocumentVersion; isCurrent: boolean; detail: DocumentVersionDetail }
  | { status: 'error'; version: DocumentVersion; isCurrent: boolean; message: string };

interface VersionPreviewProps {
  preview: PreviewState;
  currentTitle: string;
  canRestore: boolean;
  onRestore: () => void;
  onBack: () => void;
  onRetry: () => void;
}

/** Read-only view of a historical version, in the same page + typography as the live editor. */
export function VersionPreview({ preview, currentTitle, canRestore, onRestore, onBack, onRetry }: VersionPreviewProps) {
  const { version, isCurrent } = preview;
  const { label, icon: ReasonIcon } = REASON_META[version.reason];

  return (
    <div className="version-preview" data-history-keep>
      <div className="version-bar no-print" role="region" aria-label="Version preview">
        <span className="version-bar__icon" aria-hidden="true">
          <History size={18} />
        </span>
        <div className="version-bar__text">
          <strong>
            Viewing version from{' '}
            <time dateTime={version.created_at} title={relativeTime(version.created_at)}>
              {fullDateTime(version.created_at)}
            </time>
          </strong>
          <span className="version-bar__meta">
            by <Avatar name={version.author.name} color={version.author.avatar_color} size="xs" /> {version.author.name}
            <span className={`reason-chip reason-chip--${version.reason}`}>
              <ReasonIcon size={12} aria-hidden="true" />
              {label}
            </span>
            {version.title !== currentTitle && (
              <span className="version-bar__title" title={version.title}>
                Title then: “{version.title}”
              </span>
            )}
          </span>
        </div>
        <div className="version-bar__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onBack}>
            <ArrowLeft size={15} /> Back to current
          </button>
          {isCurrent ? (
            <span className="version-tag version-tag--lg">Current version</span>
          ) : (
            canRestore && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={onRestore}
                disabled={preview.status !== 'ready'}
              >
                <RotateCcw size={15} /> Restore this version
              </button>
            )
          )}
        </div>
      </div>

      <article className="page page--readonly page--preview" aria-label="Version content (read-only)">
        {preview.status === 'loading' && <PreviewSkeleton />}
        {preview.status === 'error' && (
          <EmptyState
            compact
            icon={<CircleAlert size={22} />}
            title="Couldn’t load this version"
            description={preview.message}
            action={
              <button type="button" className="btn btn--secondary btn--sm" onClick={onRetry}>
                <RefreshCw size={14} /> Try again
              </button>
            }
          />
        )}
        {preview.status === 'ready' && <ReadOnlyDoc key={preview.detail.id} html={preview.detail.content_html} />}
      </article>
    </div>
  );
}

function ReadOnlyDoc({ html }: { html: string }) {
  const extensions = useMemo(() => createEditorExtensions({ placeholder: 'This version is empty.' }), []);
  const editor = useEditor(
    {
      extensions,
      content: html,
      editable: false,
      editorProps: { attributes: { class: 'doc-content doc-content--preview', 'aria-readonly': 'true' } },
    },
    [html],
  );
  return <EditorContent editor={editor} />;
}

function PreviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading version">
      <Skeleton width="50%" height={30} />
      {[94, 100, 82, 97, 64, 88].map((w, i) => (
        <Skeleton key={i} width={`${w}%`} height={14} style={{ marginTop: i === 0 ? 28 : 14 }} />
      ))}
    </div>
  );
}
