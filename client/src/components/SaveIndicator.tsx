import { CircleAlert, CloudCheck, Eye, RefreshCw } from 'lucide-react';
import type { SaveStatus } from '../hooks/useAutosave';
import { Spinner } from './Skeleton';

interface SaveIndicatorProps {
  status: SaveStatus;
  canEdit: boolean;
  onRetry: () => void;
}

export function SaveIndicator({ status, canEdit, onRetry }: SaveIndicatorProps) {
  if (!canEdit) {
    return (
      <span className="save-status save-status--muted">
        <Eye size={14} aria-hidden="true" /> View only
      </span>
    );
  }
  if (status === 'saving') {
    return (
      <span className="save-status" role="status">
        <Spinner size={12} /> Saving…
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="save-status save-status--error" role="alert">
        <CircleAlert size={14} aria-hidden="true" /> Save failed —
        <button type="button" className="link-btn" onClick={onRetry}>
          <RefreshCw size={12} aria-hidden="true" /> Retry
        </button>
      </span>
    );
  }
  return (
    <span className="save-status save-status--ok" role="status">
      <CloudCheck size={14} aria-hidden="true" /> All changes saved
    </span>
  );
}
