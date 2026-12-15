import { useEffect, useState } from 'react';
import { writeClipboard } from '@/core/input';
import { errorMessage } from '@/core/ipc';

/** Copies a name; `copied` holds the key of the last copy for a moment, `error` a failure. */
export function useCopy(): {
  copy: (text: string, key: number) => Promise<boolean>;
  copied: number | null;
  error: string | null;
} {
  const [copied, setCopied] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (copied === null) return;
    const t = setTimeout(() => setCopied(null), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (text: string, key: number) => {
    setError(null);
    return writeClipboard(text)
      .then(() => {
        setCopied(key);
        return true;
      })
      .catch((e: unknown) => {
        console.error('copy failed', e);
        setError(errorMessage(e));
        return false;
      });
  };
  return { copy, copied, error };
}
