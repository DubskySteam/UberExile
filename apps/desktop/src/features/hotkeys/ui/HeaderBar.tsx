// Page header: how many keys are bound and whether two actions share one, and Reset to defaults
// (asks once more before it drops every key the player set).
import { useState } from 'react';
import { resolveHotkeys, useHotkeyCatalog } from '@/core/hotkeys';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { Button, PageActions, PageChip } from '@/shared/ui';
import { defaultBindings } from '../presets';
import { hotkeysSettingsOwner } from '../settings';

export function HeaderBar() {
  const actions = useHotkeyCatalog((s) => s.actions);
  const user = useSettings((s) => s.settings.hotkeys);
  const [settings] = useFeatureSettings(hotkeysSettingsOwner);
  const [confirming, setConfirming] = useState(false);
  const { bindings, conflicts } = resolveHotkeys(actions, user);
  const clash = conflicts.length;

  const reset = () => {
    setConfirming(false);
    useSettings
      .getState()
      .update({ hotkeys: defaultBindings(settings.commands) })
      .catch((e: unknown) => console.error('hotkeys: reset failed', e));
  };

  return (
    <>
      {actions.length > 0 && (
        <PageChip>
          <b className="font-mono">{bindings.length}</b> keys bound ·{' '}
          {clash === 0 ? 'no conflicts' : clash === 1 ? '1 conflict' : `${clash} conflicts`}
        </PageChip>
      )}
      <PageActions
        primary={
          confirming ? (
            <span className="flex items-center gap-2">
              <Button variant="danger" onClick={reset}>
                Reset every key
              </Button>
              <Button onClick={() => setConfirming(false)}>Cancel</Button>
            </span>
          ) : (
            <Button
              title="Every action back to its own key; chat commands keep only the preset keys"
              onClick={() => setConfirming(true)}
            >
              Reset to defaults
            </Button>
          )
        }
      />
    </>
  );
}
