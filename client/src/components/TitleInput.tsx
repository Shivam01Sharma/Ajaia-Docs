import { useEffect, useRef, useState } from 'react';
import { useToast } from './Toast';

interface TitleInputProps {
  title: string;
  disabled: boolean;
  onSave: (title: string) => Promise<void>;
}

/** Inline document title: saves on blur/Enter, Escape reverts, rejects empty titles. */
export function TitleInput({ title, disabled, onSave }: TitleInputProps) {
  const [value, setValue] = useState(title);
  const skipCommit = useRef(false);
  const toast = useToast();

  // Follow external changes (e.g. after a successful save).
  useEffect(() => setValue(title), [title]);

  const commit = async () => {
    if (skipCommit.current) {
      skipCommit.current = false;
      return;
    }
    const next = value.trim();
    if (!next) {
      toast.error('Title cannot be empty');
      setValue(title);
      return;
    }
    if (next === title) {
      setValue(title);
      return;
    }
    try {
      await onSave(next);
    } catch {
      setValue(title); // onSave reports the error
    }
  };

  return (
    <input
      className="title-input"
      value={value}
      maxLength={200}
      disabled={disabled}
      aria-label="Document title"
      spellCheck={false}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          skipCommit.current = true;
          setValue(title);
          e.currentTarget.blur();
        }
      }}
      title={disabled ? title : 'Rename document'}
    />
  );
}
