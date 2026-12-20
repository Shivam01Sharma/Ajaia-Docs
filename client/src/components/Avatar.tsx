import { initials } from '../lib/format';

interface AvatarProps {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Adds a ring so stacked avatars separate cleanly. */
  ring?: boolean;
  title?: string;
}

export function Avatar({ name, color, size = 'md', ring = false, title }: AvatarProps) {
  return (
    <span
      className={`avatar avatar--${size}${ring ? ' avatar--ring' : ''}`}
      style={{ backgroundColor: color }}
      title={title ?? name}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

interface StackPerson {
  id: string;
  name: string;
  avatar_color: string;
}

/** Overlapping avatars with a "+N" overflow chip. */
export function AvatarStack({ people, max = 4 }: { people: StackPerson[]; max?: number }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="avatar-stack" aria-label={`${people.length} people with access`}>
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} color={p.avatar_color} size="sm" ring />
      ))}
      {extra > 0 && <span className="avatar avatar--sm avatar--ring avatar--more">+{extra}</span>}
    </div>
  );
}
