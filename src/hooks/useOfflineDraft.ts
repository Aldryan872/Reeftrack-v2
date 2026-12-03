'use client';

import { useCallback, useEffect, useState } from 'react';

interface StoredDraft<T> {
  savedAt: string;
  data: T;
}

/**
 * Persists field form drafts (e.g. GPS deployment & dive monitoring logs) in localStorage
 * so poor coastal LTE connectivity on Pujada Bay never causes data loss.
 */
export function useOfflineDraft<T extends Record<string, unknown>>(
  storageKey: string,
  initialValue: T
) {
  const [value, setValue] = useState<T>(initialValue);
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredDraft<T>;
        if (parsed && parsed.data) {
          setValue({ ...initialValue, ...parsed.data });
          setRestoredAt(parsed.savedAt);
        }
      }
    } catch {
      // ignore corrupted draft
    } finally {
      setHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const updateDraft = useCallback(
    (updater: Partial<T> | ((prev: T) => T)) => {
      setValue((prev) => {
        const next =
          typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        try {
          const payload: StoredDraft<T> = {
            savedAt: new Date().toISOString(),
            data: next,
          };
          window.localStorage.setItem(storageKey, JSON.stringify(payload));
        } catch {
          // ignore quota errors
        }
        return next;
      });
    },
    [storageKey]
  );

  const clearDraft = useCallback(() => {
    setValue(initialValue);
    setRestoredAt(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  return {
    draft: value,
    updateDraft,
    clearDraft,
    restoredAt,
    hydrated,
  };
}
