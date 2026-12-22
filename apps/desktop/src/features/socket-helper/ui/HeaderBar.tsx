// Page header: what the page works on ("Str and Int base · 6 sockets") and Paste item.
import { ClipboardPaste } from 'lucide-react';
import { useFeatureSettings } from '@/core/settings';
import { Button, PageActions, PageChip } from '@/shared/ui';
import { attributeBase } from '../recent';
import { socketSettingsOwner } from '../settings';
import { pasteItem } from './paste';

export function HeaderBar() {
  const [{ lastInput }] = useFeatureSettings(socketSettingsOwner);
  return (
    <>
      <PageChip>
        {attributeBase(lastInput.requirements)} base · {lastInput.socketCount}{' '}
        {lastInput.socketCount === 1 ? 'socket' : 'sockets'}
      </PageChip>
      <PageActions
        primary={
          // One clipboard read per click; nothing is sent to the game.
          <Button onClick={() => void pasteItem()} title="Fill the page from an item you copied">
            <ClipboardPaste className="size-4" aria-hidden="true" /> Paste item
          </Button>
        }
      />
    </>
  );
}
