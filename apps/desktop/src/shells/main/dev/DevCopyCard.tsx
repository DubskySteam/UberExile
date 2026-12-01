// Dev-only manual check for item copy: hover an item in game, press F7 (Shift+F7 = advanced).
import { useEffect, useState } from 'react';
import { registerDevHotkey } from '@/core/hotkeys';
import { copyHoveredItem } from '@/core/input';
import { errorMessage } from '@/core/ipc';
import { Button, Card } from '@/shared/ui';

const KEYS = [
  ['F7', false],
  ['Shift+F7', true],
] as const;

export function DevCopyCard() {
  const [armed, setArmed] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    if (!armed) return;
    const copy = (advanced: boolean) => () =>
      void copyHoveredItem(advanced)
        .then((text) => setResult(text ?? '(nothing hovered: clipboard unchanged)'))
        .catch((e: unknown) => setResult(`error: ${errorMessage(e)}`));
    const disposers = KEYS.map(([key, advanced]) =>
      registerDevHotkey(key, copy(advanced)).catch((e: unknown) => {
        setResult(`could not register ${key}: ${errorMessage(e)}`);
        return () => {};
      }),
    );
    return () => {
      for (const d of disposers) void d.then((off) => off());
    };
  }, [armed]);

  return (
    <Card
      title="Copy hovered item"
      actions={
        <Button onClick={() => setArmed((a) => !a)}>{armed ? 'Disarm F7' : 'Arm F7'}</Button>
      }
    >
      <p className="text-xs text-muted">
        Armed: F7 copies the hovered item, Shift+F7 the advanced text (game must be focused). The
        clipboard should be unchanged afterwards (setting “Restore my clipboard”).
      </p>
      {result && (
        <pre className="mt-2 max-h-64 overflow-auto rounded bg-bg p-2 text-xs">{result}</pre>
      )}
    </Card>
  );
}
