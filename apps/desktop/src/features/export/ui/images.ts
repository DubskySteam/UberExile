// The images the page makes, in list order, with the line that says what each one shows.
import { ArrowLeftRight, Clock, Flag, Keyboard, Map as MapIcon, Trophy } from 'lucide-react';
import { EXPORT_IDS, type ExportId } from '../settings';

export interface ImageInfo {
  title: string;
  hint: string;
  icon: typeof Clock;
}

export const IMAGE_INFO: Record<ExportId, ImageInfo> = {
  trade: { title: 'Trade history', hint: 'Sales, earnings, top items', icon: ArrowLeftRight },
  session: { title: 'Session summary', hint: 'Time, runs, deaths, loot sold', icon: Clock },
  maps: { title: 'Map runs', hint: 'Runs, times, favourite maps', icon: MapIcon },
  hotkeys: { title: 'Hotkeys', hint: 'A cheat sheet of your keys', icon: Keyboard },
  league: { title: 'League recap', hint: 'A whole league in one image', icon: Trophy },
  'campaign-run': { title: 'Campaign run', hint: 'Act times against your best run', icon: Flag },
};

export const IMAGES = EXPORT_IDS.map((id) => ({ id, ...IMAGE_INFO[id] }));
