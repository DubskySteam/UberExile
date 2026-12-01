// Copy an export to the clipboard; paste one to import (checked first, then applied).
import { useState } from 'react';
import { useHotkeyCatalog } from '@/core/hotkeys';
import { writeClipboard } from '@/core/input';
import { updateFeatureSettings, useFeatureSettings, useSettings } from '@/core/settings';
import { Button, Card } from '@/shared/ui';
import { hotkeysSettingsOwner } from '../settings';
import { exportHotkeys, type ImportResult, importHotkeys } from '../transfer';

export function TransferCard() {
  const [{ commands }] = useFeatureSettings(hotkeysSettingsOwner);
  const bindings = useSettings((s) => s.settings.hotkeys);
  const actions = useHotkeyCatalog((s) => s.actions);
  const [text, setText] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const copy = () =>
    writeClipboard(exportHotkeys({ bindings, commands })).then(
      () => setStatus('Export copied to the clipboard.'),
      (e: unknown) => {
        console.error('hotkeys: copy export failed', e);
        setStatus('Copying failed.');
      },
    );

  const apply = async () => {
    if (!result?.ok || !result.canApply) return;
    try {
      // Bindings first: if that fails, nothing has changed yet.
      await useSettings.getState().update({ hotkeys: result.data.bindings });
      updateFeatureSettings(hotkeysSettingsOwner, { commands: result.data.commands });
      setStatus('Imported.');
      setText('');
      setResult(null);
    } catch (e) {
      console.error('hotkeys: import failed', e);
      setStatus('Saving failed; nothing was changed. Try again.');
    }
  };

  const report = result?.ok ? result.report : null;
  const titles = Object.fromEntries(actions.map((a) => [a.id, a.title]));
  return (
    <Card fill className="flex-1" title="Import / export">
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex items-center gap-2">
          <Button onClick={() => void copy()}>Copy export</Button>
          {status && <span className="text-xs text-muted">{status}</span>}
        </div>
        <textarea
          className="h-24 rounded border border-border bg-bg p-2 font-mono text-xs outline-none focus:border-accent"
          placeholder="Paste an export here to import it (replaces all bindings and custom commands)"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
        />
        <div className="flex items-center gap-2">
          <Button disabled={!text.trim()} onClick={() => setResult(importHotkeys(text, actions))}>
            Check import
          </Button>
          <Button
            variant="primary"
            disabled={!result?.ok || !result.canApply}
            title={result?.ok && !result.canApply ? 'Fix the problems below first' : undefined}
            onClick={() => void apply()}
          >
            Apply import
          </Button>
        </div>
        {result && !result.ok && <p className="text-xs text-danger">{result.error}</p>}
        {report && (
          <ul className="text-xs">
            <li className="text-success">
              {result?.ok &&
                `${Object.keys(result.data.bindings).length} bindings, ${result.data.commands.length} commands.`}
            </li>
            {report.conflicts.map((c) => (
              <li key={c.key} className="text-danger">
                {c.key} is bound to {c.actionIds.map((id) => titles[id] ?? id).join(' and ')}. Edit
                the export so each key is used once.
              </li>
            ))}
            {report.invalidBindings.map((b) => (
              <li key={b.actionId} className="text-danger">
                "{b.accelerator}" for {titles[b.actionId] ?? b.actionId} is not a valid key
                combination.
              </li>
            ))}
            {report.unknownActions.length > 0 && (
              <li className="text-muted">
                Not available here (kept): {report.unknownActions.join(', ')}
              </li>
            )}
            {report.invalidCommands.length > 0 && (
              <li className="text-danger">
                Invalid commands (no hotkey until fixed): {report.invalidCommands.join(', ')}
              </li>
            )}
          </ul>
        )}
      </div>
    </Card>
  );
}
