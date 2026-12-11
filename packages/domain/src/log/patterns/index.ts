import type { LogPattern } from '../types';
import {
  areaEnteredPattern,
  areaGeneratedPattern,
  areaPlayerPattern,
  areaScenePattern,
} from './area';
import { characterDiedPattern, characterLevelUpPattern } from './character';
import { serverConnectTimePattern, serverInstancePattern } from './server';
import { tradeWindowPattern } from './trade';
import { whisperPattern } from './whisper';

/** Order matters only for overlapping patterns: first match wins. */
export const LOG_PATTERNS: readonly LogPattern[] = [
  whisperPattern,
  areaEnteredPattern,
  areaScenePattern,
  areaPlayerPattern,
  areaGeneratedPattern,
  characterLevelUpPattern,
  characterDiedPattern,
  tradeWindowPattern,
  serverInstancePattern,
  serverConnectTimePattern,
];
