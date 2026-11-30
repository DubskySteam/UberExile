// Main window only: the game window state. It sits below the other core groups (it needs only
// IPC), so `core/log` can use it. Leagues and starting or stopping the game build on log and net
// and live in `@/core/game/main`, which keeps the imports free of cycles.
export { NOT_RUNNING, startGameWindowTracking, useGameWindow } from './store';
