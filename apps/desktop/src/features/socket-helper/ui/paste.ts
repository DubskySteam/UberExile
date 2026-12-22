// Paste item (page header): one clipboard read per click. A copied item with sockets fills the
// page (its requirements and socket count; the wanted colours stay) and goes first in Recent
// items. Also the page's picked recent item, so the header and the page agree on it.
import { parseItem } from '@uberexile/domain/item';
import { socketInfoFromItem } from '@uberexile/domain/sockets';
import { create } from 'zustand';
import { readClipboard } from '@/core/input';
import { getFeatureSettings, updateFeatureSettings } from '@/core/settings';
import { addRecent } from '../recent';
import { socketSettingsOwner } from '../settings';

export const usePastePage = create<{ note: string | null; pickedId: string | null }>(() => ({
  note: null,
  pickedId: null,
}));

export async function pasteItem(): Promise<void> {
  let text: string | null;
  try {
    text = await readClipboard();
  } catch (e) {
    console.error('clipboard read failed', e);
    usePastePage.setState({ note: 'Could not read the clipboard.' });
    return;
  }
  // Socket colours exist only in PoE1 (the feature is `games: ['poe1']`).
  const item = text ? parseItem(text, 'poe1') : null;
  const info = item ? socketInfoFromItem(item) : null;
  if (!item || !info) {
    usePastePage.setState({
      note: item ? 'That item has no sockets.' : 'No item text in the clipboard.',
    });
    return;
  }
  const settings = getFeatureSettings(socketSettingsOwner);
  const input = {
    requirements: info.requirements,
    socketCount: info.socketCount,
    desired: settings.lastInput.desired,
  };
  const entry = { id: crypto.randomUUID(), name: (item.name ?? item.baseType).slice(0, 80), input };
  updateFeatureSettings(socketSettingsOwner, {
    lastInput: input,
    recent: addRecent(settings.recent, entry),
  });
  usePastePage.setState({ note: null, pickedId: entry.id });
}
