// Settings → Game & log: Client.txt path, overlay hotkey, clipboard.
import { useState } from 'react';
import { useLogPath } from '@/core/log';
import { useSettings } from '@/core/settings';
import { Button, Card } from '@/shared/ui';
import { LogTailBadge } from '../layout/LogTailBadge';
import { inputClass } from './input';

export function GameLogSection() {
  const { settings, update } = useSettings();
  const [logPath, setLogPath] = useState(settings.clientLogPath ?? '');
  const [hotkey, setHotkey] = useState(settings.overlayHotkey);
  const detected = useLogPath((s) => s.detected);
  const startError = useLogPath((s) => s.startError);

  return (
    <>
      <Card title="Client.txt">
        <p className="mb-2 text-xs text-muted">
          {settings.clientLogPath ? 'Override active. Clear it to use auto-detection.' : null}
          {!settings.clientLogPath && detected ? `Auto: ${detected}` : null}
          {!settings.clientLogPath && !detected
            ? 'Auto: not found. Start the game or enter the path below.'
            : null}
        </p>
        <div className="mb-2">
          <LogTailBadge showPath />
          {startError && <p className="mt-1 text-xs text-danger">Could not start: {startError}</p>}
        </div>
        <div className="flex gap-2">
          <input
            className={inputClass}
            value={logPath}
            placeholder={detected ?? 'Override path to logs\\Client.txt'}
            onChange={(e) => setLogPath(e.target.value)}
          />
          <Button
            variant="primary"
            onClick={() => void update({ clientLogPath: logPath.trim() || null })}
          >
            Save
          </Button>
          {settings.clientLogPath ? (
            <Button
              onClick={() => {
                setLogPath('');
                void update({ clientLogPath: null });
              }}
            >
              Use auto
            </Button>
          ) : null}
        </div>
      </Card>

      <Card title="Overlay hotkey">
        <div className="flex gap-2">
          <input
            className={inputClass}
            value={hotkey}
            onChange={(e) => setHotkey(e.target.value)}
          />
          <Button variant="primary" onClick={() => void update({ overlayHotkey: hotkey.trim() })}>
            Save
          </Button>
        </div>
      </Card>

      <Card title="Clipboard">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.restoreClipboard}
            onChange={(e) => void update({ restoreClipboard: e.target.checked })}
          />
          Restore my clipboard after copying a hovered item
        </label>
      </Card>
    </>
  );
}
