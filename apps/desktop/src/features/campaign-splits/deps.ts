// Real I/O for the campaign timer; tests inject fakes instead.
import { getLeague } from '@/core/game/main';
import type { SplitsDeps } from './runs-store';

export const appDeps: SplitsDeps = { getLeague };
