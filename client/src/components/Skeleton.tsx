import type { CSSProperties } from 'react';

export function Spinner({ size = 16, label }: { size?: number; label?: string }) {
  return (
    <span
      className="spinner"
      style={{ width: size, height: size }}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export function Skeleton({ width, height = 14, radius, style }: { width?: number | string; height?: number | string; radius?: number; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width, height, borderRadius: radius, ...style }} aria-hidden="true" />;
}

export function DocCardSkeleton() {
  return (
    <div className="doc-card doc-card--skeleton" aria-hidden="true">
      <div className="doc-card__preview">
        <Skeleton width="70%" height={10} />
        <Skeleton width="85%" height={8} />
        <Skeleton width="60%" height={8} />
      </div>
      <div className="doc-card__body">
        <Skeleton width="75%" height={16} />
        <Skeleton width="45%" height={12} style={{ marginTop: 10 }} />
      </div>
    </div>
  );
}

/** Full-screen centred loader used while the session or a document loads. */
export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="page-loader">
      <Spinner size={28} label={label} />
      <span>{label}</span>
    </div>
  );
}
