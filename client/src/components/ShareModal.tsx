import { Check, Link2, Lock, Trash2, UserPlus, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../api/client';
import type { ShareList, ShareRole, User } from '../api/types';
import { useAuth } from '../context/AuthContext';
import { EMAIL_RE, firstName } from '../lib/format';
import { Avatar } from './Avatar';
import { Modal } from './Modal';
import { Skeleton, Spinner } from './Skeleton';
import { useToast } from './Toast';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  docId: string;
  docTitle: string;
  /** Called with the fresh access list after every successful change. */
  onChange: (list: ShareList) => void;
}

export function ShareModal({ open, onClose, docId, docTitle, onChange }: ShareModalProps) {
  const { user: me } = useAuth();
  const toast = useToast();
  const emailRef = useRef<HTMLInputElement>(null);

  const [list, setList] = useState<ShareList | null>(null);
  const [directory, setDirectory] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ShareRole>('editor');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // (Re)load access + directory every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setFormError(null);
    setEmail('');
    setCopied(false);
    Promise.all([api.getShares(docId), api.listUsers()])
      .then(([shares, { users }]) => {
        if (cancelled) return;
        setList(shares);
        setDirectory(users);
      })
      .catch((err) => !cancelled && setLoadError(errorMessage(err, 'Could not load sharing settings')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, docId]);

  const apply = (next: ShareList) => {
    setList(next);
    onChange(next);
  };

  /** Teammates who don't have access yet. */
  const suggestions = useMemo(() => {
    if (!list) return [];
    const taken = new Set([list.owner.id, ...list.shares.map((s) => s.id)]);
    return directory.filter((u) => !taken.has(u.id));
  }, [directory, list]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!value) return setFormError('Enter an email address to share with.');
    if (!EMAIL_RE.test(value)) return setFormError('That doesn’t look like a valid email address.');
    if (list?.owner.email.toLowerCase() === value) return setFormError(`${list.owner.name} already owns this document.`);
    if (list?.shares.some((s) => s.email.toLowerCase() === value)) {
      return setFormError('That person already has access — change their role below.');
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const next = await api.addShare(docId, value, role);
      apply(next);
      const added = next.shares.find((s) => s.email.toLowerCase() === value);
      toast.success(`Shared with ${added?.name ?? value} as ${role}`);
      setEmail('');
      emailRef.current?.focus();
    } catch (err) {
      setFormError(errorMessage(err, 'Could not share the document'));
    } finally {
      setSubmitting(false);
    }
  };

  const changeRole = async (userId: string, name: string, nextRole: ShareRole) => {
    setBusyUserId(userId);
    try {
      apply(await api.updateShare(docId, userId, nextRole));
      toast.success(`${firstName(name)} is now ${nextRole === 'editor' ? 'an editor' : 'a viewer'}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not change the role'));
    } finally {
      setBusyUserId(null);
    }
  };

  const removeAccess = async (userId: string, name: string) => {
    if (!list) return;
    setBusyUserId(userId);
    try {
      await api.removeShare(docId, userId);
      apply({ ...list, shares: list.shares.filter((s) => s.id !== userId) });
      toast.success(`Removed ${name}’s access`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not remove access'));
    } finally {
      setBusyUserId(null);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/d/${docId}`);
      setCopied(true);
      toast.success('Link copied — only people with access can open it');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy the link');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share “${docTitle}”`}
      description="Invite teammates by email. Editors can make changes; viewers can only read."
      icon={<UserPlus size={20} />}
      width={560}
      footer={
        <div className="modal__actions modal__actions--split">
          <button type="button" className="btn btn--ghost" onClick={copyLink}>
            {copied ? <Check size={16} /> : <Link2 size={16} />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Done
          </button>
        </div>
      }
    >
      <form className="share-form" onSubmit={onSubmit} noValidate>
        <div className="share-form__row">
          <label className="visually-hidden" htmlFor="share-email">
            Email address
          </label>
          <input
            ref={emailRef}
            id="share-email"
            data-autofocus
            className={`input${formError ? ' input--invalid' : ''}`}
            type="email"
            list="share-directory"
            placeholder="Add people by email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (formError) setFormError(null);
            }}
            aria-invalid={!!formError}
            aria-describedby={formError ? 'share-error' : undefined}
            disabled={submitting || !!loadError}
          />
          <datalist id="share-directory">
            {suggestions.map((u) => (
              <option key={u.id} value={u.email}>
                {u.name}
              </option>
            ))}
          </datalist>
          <label className="visually-hidden" htmlFor="share-role">
            Role
          </label>
          <select
            id="share-role"
            className="select"
            value={role}
            onChange={(e) => setRole(e.target.value as ShareRole)}
            disabled={submitting}
          >
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" className="btn btn--primary" disabled={submitting || !!loadError}>
            {submitting && <Spinner size={14} />}
            Share
          </button>
        </div>
        {formError && (
          <p id="share-error" className="field-error" role="alert">
            {formError}
          </p>
        )}
        {suggestions.length > 0 && (
          <div className="share-suggestions">
            <span className="share-suggestions__label">Teammates</span>
            {suggestions.map((u) => (
              <button
                key={u.id}
                type="button"
                className={`chip${email.trim().toLowerCase() === u.email.toLowerCase() ? ' is-selected' : ''}`}
                onClick={() => {
                  setEmail(u.email);
                  setFormError(null);
                  emailRef.current?.focus();
                }}
              >
                <Avatar name={u.name} color={u.avatar_color} size="xs" />
                {u.name}
              </button>
            ))}
          </div>
        )}
      </form>

      <section className="access-list" aria-labelledby="access-heading">
        <h3 id="access-heading" className="access-list__heading">
          <Users size={15} aria-hidden="true" />
          People with access
          {list && <span className="count">{list.shares.length + 1}</span>}
        </h3>

        {loading && !list && (
          <div className="access-list__rows">
            {[0, 1].map((i) => (
              <div key={i} className="person-row">
                <Skeleton width={36} height={36} radius={18} />
                <div className="person-row__text">
                  <Skeleton width={120} height={13} />
                  <Skeleton width={170} height={11} style={{ marginTop: 6 }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {loadError && <p className="field-error" role="alert">{loadError}</p>}

        {list && (
          <ul className="access-list__rows">
            <li className="person-row">
              <Avatar name={list.owner.name} color={list.owner.avatar_color} />
              <div className="person-row__text">
                <span className="person-row__name">
                  {list.owner.name}
                  {me?.id === list.owner.id && <span className="muted"> (you)</span>}
                </span>
                <span className="person-row__email">{list.owner.email}</span>
              </div>
              <span className="person-row__owner">Owner</span>
            </li>
            {list.shares.map((s) => {
              const busy = busyUserId === s.id;
              return (
                <li key={s.id} className={`person-row${busy ? ' is-busy' : ''}`}>
                  <Avatar name={s.name} color={s.avatar_color} />
                  <div className="person-row__text">
                    <span className="person-row__name">{s.name}</span>
                    <span className="person-row__email">{s.email}</span>
                  </div>
                  <div className="person-row__actions">
                    {busy && <Spinner size={14} />}
                    <label className="visually-hidden" htmlFor={`role-${s.id}`}>
                      Role for {s.name}
                    </label>
                    <select
                      id={`role-${s.id}`}
                      className="select select--sm"
                      value={s.role}
                      disabled={busy}
                      onChange={(e) => void changeRole(s.id, s.name, e.target.value as ShareRole)}
                    >
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      aria-label={`Remove ${s.name}`}
                      data-tooltip="Remove access"
                      disabled={busy}
                      onClick={() => void removeAccess(s.id, s.name)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </li>
              );
            })}
            {list.shares.length === 0 && (
              <li className="access-list__empty">Only you can see this document right now.</li>
            )}
          </ul>
        )}
      </section>

      <section className="general-access" aria-labelledby="general-access-heading">
        <h3 id="general-access-heading" className="access-list__heading">
          General access
        </h3>
        <div className="general-access__row">
          <span className="general-access__icon" aria-hidden="true">
            <Lock size={16} />
          </span>
          <span className="general-access__text">
            <strong>Restricted</strong>
            <span>Only people added above can open this document, even with the link.</span>
          </span>
        </div>
      </section>
    </Modal>
  );
}
