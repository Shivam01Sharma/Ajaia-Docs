import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/**
 * Debounced, non-overlapping autosave.
 *
 * - `schedule(value)` records the latest value and (re)starts the debounce timer.
 * - Only one save runs at a time; edits made during a save are sent right after it.
 * - On failure the value is kept so `retry()` (or the next edit) re-sends it.
 * - Warns on tab close while anything is unsaved, and flushes on unmount.
 */
export function useAutosave<T>(save: (value: T) => Promise<void>, delay = 800) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const saveRef = useRef(save);
  const pending = useRef<{ value: T } | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  /** The save currently running (incl. any chained follow-up), so callers can await it. */
  const running = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  /**
   * Saves anything queued now. Resolves once every queued edit has been sent (or failed) —
   * if a save is already in flight it returns that run, which picks up newer edits itself.
   */
  const flush = useCallback(function run(): Promise<void> {
    window.clearTimeout(timer.current);
    if (inFlight.current) return running.current;
    if (!pending.current) return Promise.resolve();

    const { value } = pending.current;
    pending.current = null;
    inFlight.current = true;
    setStatus('saving');
    const job = (async () => {
      try {
        await saveRef.current(value);
        inFlight.current = false;
        if (pending.current) {
          await run(); // newer edits arrived while saving
        } else {
          setStatus('saved');
          setLastSavedAt(new Date());
        }
      } catch {
        inFlight.current = false;
        // Keep the newest value queued for retry.
        if (!pending.current) pending.current = { value };
        setStatus('error');
      }
    })();
    running.current = job;
    return job;
  }, []);

  const schedule = useCallback(
    (value: T) => {
      pending.current = { value };
      setStatus('saving');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), delay);
    },
    [delay, flush],
  );

  const hasUnsaved = useCallback(() => pending.current !== null || inFlight.current, []);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      void flush(); // save anything still queued when leaving the editor
    };
  }, [flush, hasUnsaved]);

  return { status, lastSavedAt, schedule, retry: flush, flush, hasUnsaved };
}
