import { useId } from 'react';

/** Our own mark: a folded page with text lines and a "collaboration" dot, on an indigo→violet tile. */
export function LogoMark({ size = 32 }: { size?: number }) {
  const id = useId();
  return (
    <svg className="logo__mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id={`${id}-s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${id}-g)`} />
      <rect width="32" height="16" rx="9" fill={`url(#${id}-s)`} />
      <path d="M10.5 7.5h7.2l4.8 4.8v11.2a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z" fill="#fff" />
      <path d="M17.7 7.5v3.8a1 1 0 0 0 1 1h3.8" fill="#ddd6fe" />
      <rect x="12.5" y="15" width="8" height="1.7" rx=".85" fill="#4f46e5" />
      <rect x="12.5" y="18.4" width="6" height="1.7" rx=".85" fill="#a5b4fc" />
      <circle cx="22.5" cy="22.5" r="3.6" fill="#7c3aed" stroke="#fff" strokeWidth="1.4" />
    </svg>
  );
}

export function Logo({ size = 'md', showText = true }: { size?: 'md' | 'lg'; showText?: boolean }) {
  return (
    <span className={`logo logo--${size}`}>
      <LogoMark size={size === 'lg' ? 44 : 32} />
      {showText && (
        <span className="logo__text">
          Ajaia <span className="logo__accent">Docs</span>
        </span>
      )}
    </span>
  );
}
