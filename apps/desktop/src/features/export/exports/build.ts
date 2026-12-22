// One entry point: the picked export and its options → what the image shows.
import type { ImageSpec } from '../image/spec';
import type { ExportId, ExportSettings } from '../settings';
import { buildCampaign } from './campaign';
import type { ExportContext } from './context';
import { buildHotkeys } from './hotkeys';
import { buildLeague } from './league';
import { buildMaps } from './maps';
import { buildSession } from './session';
import { buildTrade } from './trade';

export function buildExport(id: ExportId, ctx: ExportContext, s: ExportSettings): ImageSpec {
  switch (id) {
    case 'trade':
      return buildTrade(ctx, s.trade);
    case 'session':
      return buildSession(ctx, s.session);
    case 'maps':
      return buildMaps(ctx, s.maps);
    case 'hotkeys':
      return buildHotkeys(ctx, s.hotkeys);
    case 'league':
      return buildLeague(ctx, s.league);
    case 'campaign-run':
      return buildCampaign(ctx, s.campaign);
  }
}

/** File name prefix of each export (`trade-history-2026-12-18-1650.png`). */
export const FILE_PREFIX: Record<ExportId, string> = {
  trade: 'trade-history',
  session: 'session',
  maps: 'map-runs',
  hotkeys: 'hotkeys',
  league: 'league-recap',
  'campaign-run': 'campaign-run',
};
