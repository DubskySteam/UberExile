import { useEffect, useState } from 'react';
import { writeClipboard } from '@/core/input';
import { errorMessage } from '@/core/ipc';

/** Copies `text` and reports the outcome; `copied` resets after a moment. */
export function useCopy(): {
  copy: (text: string) => void;
  copied: boolean;
  error: string | null;
} {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (text: string) => {
    setError(null);
    writeClipboard(text)
      .then(() => setCopied(true))
      .catch((e: unknown) => {
        console.error('copy failed', e);
        setError(errorMessage(e));
      });
  };
  return { copy, copied, error };
}
