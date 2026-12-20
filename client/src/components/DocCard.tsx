import { Clock, Crown, Eye, FileText, PencilLine, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DocumentSummary, Role } from '../api/types';
import { DEMO_USERS } from '../lib/demoUsers';
import { fullDateTime, relativeTime, roleLabel } from '../lib/format';
import { Avatar } from './Avatar';

const ROLE_ICONS = { owner: Crown, editor: PencilLine, viewer: Eye } as const;

export function RolePill({ role }: { role: Role }) {
  const Icon = ROLE_ICONS[role];
  return (
    <span className={`role-pill role-pill--${role}`}>
      <Icon size={12} aria-hidden="true" />
      {roleLabel(role)}
    </span>
  );
}

/** Summaries carry only the owner's name; seeded users have a known colour. */
const FALLBACK_COLOR = 'var(--slate-500)';
function ownerColor(name: string): string {
  return DEMO_USERS.find((u) => u.name === name)?.avatar_color ?? FALLBACK_COLOR;
}

interface DocCardProps {
  doc: DocumentSummary;
  onDelete?: (doc: DocumentSummary) => void;
}

/** Dashboard tile (grid) or row (list). The whole card is clickable via a stretched link. */
export function DocCard({ doc, onDelete }: DocCardProps) {
  const shared = doc.role !== 'owner';
  return (
    <article className="doc-card">
      <div className="doc-card__preview" aria-hidden="true">
        <div className="doc-card__sheet">
          <span className="doc-card__line doc-card__line--title" />
          <span className="doc-card__line" />
          <span className="doc-card__line" />
          <span className="doc-card__line doc-card__line--mid" />
          <span className="doc-card__line" />
          <span className="doc-card__line doc-card__line--short" />
        </div>
        <span className="doc-card__type">
          <FileText size={14} />
        </span>
      </div>
      <div className="doc-card__body">
        <h3 className="doc-card__title">
          <Link to={`/d/${doc.id}`} className="doc-card__link" title={doc.title}>
            {doc.title}
          </Link>
        </h3>
        <p className="doc-card__meta" title={`Last edited ${fullDateTime(doc.updated_at)}`}>
          <Clock size={13} aria-hidden="true" />
          Edited {relativeTime(doc.updated_at)}
        </p>
        <div className="doc-card__footer">
          <span className="doc-card__owner" title={`Owned by ${doc.owner.name}`}>
            <Avatar name={doc.owner.name} color={ownerColor(doc.owner.name)} size="xs" />
            <span className="doc-card__owner-name">{shared ? `Shared by ${doc.owner.name}` : 'You'}</span>
          </span>
          <RolePill role={doc.role} />
        </div>
      </div>
      {onDelete && (
        <button
          type="button"
          className="icon-btn icon-btn--danger doc-card__delete"
          aria-label={`Delete “${doc.title}”`}
          data-tooltip="Delete"
          onClick={() => onDelete(doc)}
        >
          <Trash2 size={16} />
        </button>
      )}
    </article>
  );
}
