import { ChevronDown, LogOut } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { Logo } from './Logo';

/** App top bar: logo, an optional centre slot (the dashboard search), and the user menu. */
export function TopBar({ center }: { center?: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="topbar">
      <div className="topbar__inner">
        <Link to="/" className="topbar__brand" aria-label="Ajaia Docs home">
          <Logo />
        </Link>
        <div className="topbar__center">{center}</div>
        {user && (
          <div className="menu topbar__user" ref={menuRef}>
            <button
              type="button"
              className="user-menu-btn"
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label={`Account menu for ${user.name}`}
              onClick={() => setOpen((o) => !o)}
            >
              <Avatar name={user.name} color={user.avatar_color} size="sm" />
              <span className="user-menu-btn__name hide-md">{user.name}</span>
              <ChevronDown size={14} className={`menu__chevron hide-sm${open ? ' is-open' : ''}`} aria-hidden="true" />
            </button>
            {open && (
              <div className="menu__panel user-menu" role="menu">
                <div className="user-menu__head">
                  <Avatar name={user.name} color={user.avatar_color} size="md" />
                  <span className="user-menu__text">
                    <span className="topbar__user-name">{user.name}</span>
                    <span className="topbar__user-email">{user.email}</span>
                  </span>
                </div>
                <div className="menu__sep" aria-hidden="true" />
                <button type="button" role="menuitem" className="menu__item menu__item--compact" onClick={onLogout}>
                  <LogOut size={16} />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
