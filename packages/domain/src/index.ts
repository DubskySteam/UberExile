// Root entry: only cross-cutting basics. Modules are imported via subpaths,
// e.g. `import { parseLogEvent } from '@uberexile/domain/log'`.
export { NotImplementedError } from './errors';
export { GAME_IDS, GAME_LABEL, type GameId, isGameId } from './game';
