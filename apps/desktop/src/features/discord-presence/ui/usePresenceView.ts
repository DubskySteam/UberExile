// What the header and the page both read: settings, the game, and the status Discord reports.
import { useEffect, useState } from 'react';
import { useGameWindow } from '@/core/game';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { statusView } from '../format';
import { discordPresenceOwner } from '../settings';
import { usePresenceStore } from '../store';

export function usePresenceView() {
  const [settings, update] = useFeatureSettings(discordPresenceOwner);
  const game = useSettings((s) => s.settings.game);
  const gameRunning = useGameWindow((s) => s.state !== 'notRunning');
  const rpc = usePresenceStore((s) => s.rpc);
  const sendError = usePresenceStore((s) => s.sendError);
  const status = statusView(settings, gameRunning, rpc, sendError, game);
  return { settings, update, game, gameRunning, status };
}

/** Current time, ticking every `ms` only while `active` (and the component is mounted). */
export function useNow(ms: number, active = true): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}
