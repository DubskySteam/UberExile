// Main window only: Client.txt path detection, tailing and the parsed log event bus.
export {
  FEED_SIZE,
  ingestLines,
  type LogFeedEntry,
  onLogEvent,
  onLogLines,
  startLogBus,
  useLogFeed,
} from './bus';
export { effectiveLogPath, startLogPathSync, useLogPath } from './path';
export { startLogTailState, useLogTail } from './tail';
