// Main window only: the one HTTP entry point, its request log and status host, the shared
// query client, opening pages in the browser, and the game-server latency monitor.
export { APP_URL, buildUserAgent, httpFetch, httpStatus, onHttpChange } from './http';
export * from './monitor-state';
export { startNetMonitor, startProbe, stopProbe, useNetMonitor } from './monitor-store';
export { isAllowedExternalUrl, openExternal } from './open-url';
export { queryClient } from './query';
export { onRequestLog, recordRequest, requestLog, useRequestLog } from './request-log';
export { type HttpStatusDeps, httpStatusStore, startHttpStatusSync } from './status-store';
