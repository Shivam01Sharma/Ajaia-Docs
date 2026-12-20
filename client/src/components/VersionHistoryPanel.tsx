import { CircleAlert, FilePlus, History, Pencil, RefreshCw, RotateCcw, Upload, X, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '../api/client';
import type { DocumentVersion, VersionReason } from '../api/types';
import { dayKey, dayLabel, fullDateTime, relativeTime, timeOfDay } from '../lib/format';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';

export const REASON_META: Record<VersionReason, { label: string; icon: LucideIcon }> = {
  autosave: { label: 'Edited', icon: Pencil },
  restore: { label: 'Restored', icon: RotateCcw },
  import: { label: 'Imported', icon: Upload },
  created: { label: 'Created', icon: FilePlus },
};

/** Clicks inside these never count as "outside" (preview, the toggle, dialogs, toasts). */
const KEEP_OPEN = '[data-history-keep], .modal-backdrop, .toast-region';

type ListState =
  | { status: 'loading' }
  | { status: 'ready'; versions: DocumentVersion[] }
  | { status: 'error'; message: string };

interface VersionHistoryPanelProps {
  open: boolean;
  onClose: () => void;
  docId: string;
  selectedId: string | null;
  onSelect: (version: DocumentVersion, isCurrent: boolean) => void;
  /** Bump to reload the list (e.g. after a restore). */
  refreshKey: number;
  /** Runs before every fetch — used to flush pending autosave so the newest edit is listed. */
  beforeLoad?: () => Promise<void>;
  /** While true (e.g. a confirm dialog is open) Esc / outside clicks are ignored. */
  suspended?: boolean;
}

/** Right-side slide-in timeline of a document's versions, grouped by day. */
export function VersionHistoryPanel({
  open,
  onClose,
  docId,
  selectedId,
  onSelect,
  refreshKey,
  beforeLoad,
  suspended = false,
}: VersionHistoryPanelProps) {
  const [state, setState] = useState<ListState>({ status: 'loading' });
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const beforeLoadRef = useRef(beforeLoad);
  beforeLoadRef.current = beforeLoad;
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' })); // keep old list while refreshing
    try {
      await beforeLoadRef.current?.();
      const { versions } = await api.listVersions(docId);
      if (seq === loadSeq.current) setState({ status: 'ready', versions });
    } catch (err) {
      if (seq === loadSeq.current) setState({ status: 'error', message: errorMessage(err, 'Could not load version history') });
    }
  }, [docId]);

  useEffect(() => {
    if (open) void load();
  }, [open, refreshKey, load]);

  // Focus the panel on open; Esc and outside clicks close it.
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => closeRef.current?.focus());
    if (suspended) return () => cancelAnimationFrame(raf);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    const onPointer = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target || panelRef.current?.contains(target) || target.closest(KEEP_OPEN)) return;
      onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open, suspended]);

  const versions = state.status === 'ready' ? state.versions : [];
  const groups = groupByDay(versions);

  return (
    <aside
      ref={panelRef}
      className={`history-panel no-print${open ? ' is-open' : ''}`}
      aria-label="Version history"
      aria-hidden={!open}
    >
      <header className="history-panel__header">
        <span className="history-panel__icon" aria-hidden="true">
          <History size={18} />
        </span>
        <div className="history-panel__heading">
          <h2 className="history-panel__title">Version history</h2>
          <p className="history-panel__subtitle">
            {state.status === 'ready'
              ? `${versions.length} ${versions.length === 1 ? 'version' : 'versions'} · newest first`
              : 'Browse, preview and restore'}
          </p>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void load()}
          aria-label="Refresh version history"
          data-tooltip="Refresh"
          disabled={state.status === 'loading'}
        >
          <RefreshCw size={16} />
        </button>
        <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close version history">
          <X size={18} />
        </button>
      </header>

      <div className="history-panel__body">
        {state.status === 'loading' && <TimelineSkeleton />}

        {state.status === 'error' && (
          <EmptyState
            compact
            icon={<CircleAlert size={22} />}
            title="Couldn’t load history"
            description={state.message}
            action={
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => void load()}>
                <RefreshCw size={14} /> Try again
              </button>
            }
          />
        )}

        {state.status === 'ready' && versions.length === 0 && (
          <EmptyState
            compact
            icon={<History size={22} />}
            title="No versions yet"
            description="Versions are saved automatically as you edit. Make a change and it will show up here."
          />
        )}

        {groups.map((group) => (
          <section key={group.key} className="history-group" aria-label={group.label}>
            <h3 className="history-group__label">{group.label}</h3>
            <ol className="timeline">
              {group.items.map((v) => {
                const isCurrent = v.id === versions[0]?.id;
                const { label, icon: Icon } = REASON_META[v.reason];
                const selected = v.id === selectedId;
                return (
                  <li key={v.id} className="timeline__item">
                    <button
                      type="button"
                      className={`version-item${selected ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}`}
                      onClick={() => onSelect(v, isCurrent)}
                      aria-current={selected ? 'true' : undefined}
                    >
                      <span className={`timeline__dot timeline__dot--${v.reason}`} aria-hidden="true" />
                      <span className="version-item__top">
                        <time dateTime={v.created_at} title={fullDateTime(v.created_at)} className="version-item__time">
                          {timeOfDay(v.created_at)}
                        </time>
                        <span className="version-item__relative">{relativeTime(v.created_at)}</span>
                        {isCurrent && <span className="version-tag">Current version</span>}
                      </span>
                      <span className="version-item__title" title={v.title}>
                        {v.title}
                      </span>
                      <span className="version-item__meta">
                        <span className="version-item__author">
                          <Avatar name={v.author.name} color={v.author.avatar_color} size="xs" />
                          {v.author.name}
                        </span>
                        <span className={`reason-chip reason-chip--${v.reason}`}>
                          <Icon size={12} aria-hidden="true" />
                          {label}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>

      <footer className="history-panel__footer">
        Edits by the same person within 2 minutes are grouped into one version. The latest 50 versions are kept.
      </footer>
    </aside>
  );
}

function groupByDay(versions: DocumentVersion[]) {
  const groups: { key: string; label: string; items: DocumentVersion[] }[] = [];
  for (const v of versions) {
    const key = dayKey(v.created_at);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(v);
    else groups.push({ key, label: dayLabel(v.created_at), items: [v] });
  }
  return groups;
}

function TimelineSkeleton() {
  return (
    <div className="history-group" aria-busy="true" aria-label="Loading versions">
      <Skeleton width={70} height={11} style={{ margin: '4px 0 14px 4px' }} />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="version-item version-item--skeleton" aria-hidden="true">
          <Skeleton width={110} height={13} />
          <Skeleton width="70%" height={11} style={{ marginTop: 8 }} />
          <Skeleton width={150} height={18} radius={999} style={{ marginTop: 10 }} />
        </div>
      ))}
    </div>
  );
}
