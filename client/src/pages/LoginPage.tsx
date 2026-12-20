import { ArrowRight, CircleCheck, FileUp, Info, Lock, Mail, PenLine, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';
import { Spinner } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { DEMO_USERS } from '../lib/demoUsers';
import { EMAIL_RE } from '../lib/format';

const FEATURES = [
  { icon: PenLine, label: 'Rich editing', detail: 'Headings, lists, quotes and alignment — saved as you type.' },
  { icon: FileUp, label: 'Import .txt, .md, .docx', detail: 'Bring existing files in and keep working on them here.' },
  { icon: Users, label: 'Share with roles', detail: 'Invite teammates as editors or viewers, with full version history.' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null); // email being signed in

  const signIn = async (address: string) => {
    setPending(address);
    setError(null);
    try {
      await login(address);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not sign in'));
      setPending(null);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return setError('Enter your email address.');
    if (!EMAIL_RE.test(value)) return setError('That doesn’t look like a valid email address.');
    void signIn(value);
  };

  return (
    <div className="login">
      <aside className="login__brand-panel" aria-label="About Ajaia Docs">
        <span className="login__brand-logo">
          <Logo />
        </span>

        <div className="login__pitch">
          <p className="login__eyebrow">Documents for focused teams</p>
          <p className="login__headline">Write, share and collaborate — beautifully simple.</p>
          <ul className="login__features" aria-label="Features">
            {FEATURES.map(({ icon: Icon, label, detail }) => (
              <li key={label}>
                <span className="login__feature-icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="login__feature-text">
                  <strong>{label}</strong>
                  <small>{detail}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="login__art" aria-hidden="true">
          <div className="art-doc art-doc--back">
            <span className="art-line art-line--title" />
            <span className="art-line" />
            <span className="art-line art-line--short" />
          </div>
          <div className="art-doc art-doc--front">
            <div className="art-doc__bar">
              <span />
              <span />
              <span />
            </div>
            <span className="art-line art-line--title" />
            <span className="art-line" />
            <span className="art-line" />
            <span className="art-line art-line--accent" />
            <span className="art-line art-line--short" />
            <div className="art-doc__people">
              <span className="avatar-stack">
                {DEMO_USERS.map((u) => (
                  <Avatar key={u.email} name={u.name} color={u.avatar_color} size="xs" ring />
                ))}
              </span>
              <span className="art-doc__saved">
                <CircleCheck size={12} /> All changes saved
              </span>
            </div>
          </div>
        </div>

        <p className="login__brand-foot">
          <Lock size={13} aria-hidden="true" /> Private by default — only people you invite can open a document.
        </p>
      </aside>

      <main className="login__main">
        <div className="login__card">
          <div className="login__brand">
            <span className="login__mobile-logo">
              <Logo />
            </span>
            <h1 className="login__title">Sign in to your workspace</h1>
            <p className="login__tagline">Pick a demo teammate to jump straight in, or continue with your email.</p>
          </div>

          <section aria-labelledby="demo-heading">
            <h2 id="demo-heading" className="login__section-label">
              Continue as a demo user
            </h2>
            <ul className="login__users">
              {DEMO_USERS.map((u) => {
                const busy = pending === u.email;
                return (
                  <li key={u.email}>
                    <button
                      type="button"
                      className="user-card"
                      onClick={() => void signIn(u.email)}
                      disabled={pending !== null}
                      aria-busy={busy}
                    >
                      <Avatar name={u.name} color={u.avatar_color} size="lg" />
                      <span className="user-card__text">
                        <span className="user-card__name">{u.name}</span>
                        <span className="user-card__email">{u.email}</span>
                      </span>
                      <span className="user-card__role">{u.title}</span>
                      <span className="user-card__go" aria-hidden="true">
                        {busy ? <Spinner size={16} /> : <ArrowRight size={16} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="login__divider">
            <span>or sign in with email</span>
          </div>

          <form className="login__form" onSubmit={onSubmit} noValidate>
            <label htmlFor="login-email" className="field-label">
              Email address
            </label>
            <div className="input-with-icon">
              <Mail size={16} className="input-with-icon__icon" aria-hidden="true" />
              <input
                id="login-email"
                className={`input${error ? ' input--invalid' : ''}`}
                type="email"
                placeholder="you@ajaia.dev"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                aria-invalid={!!error}
                aria-describedby={error ? 'login-error' : undefined}
                disabled={pending !== null}
              />
            </div>
            {error && (
              <p id="login-error" className="field-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn--primary btn--block" disabled={pending !== null}>
              {pending && !DEMO_USERS.some((u) => u.email === pending) && <Spinner size={16} />}
              Continue
            </button>
          </form>

          <p className="login__note">
            <Info size={14} aria-hidden="true" />
            Demo app — mocked authentication with seeded users.
          </p>
        </div>
      </main>
    </div>
  );
}
