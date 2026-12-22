// Main window only: the session tracker, its synced store and the last character per game.
export {
  type CampaignProgress,
  campaignShare,
  setCampaignProgress,
  setCampaignShownInDiscord,
} from './campaign';
export {
  displayedCharacter,
  LAST_CHARACTER_FILE,
  type LastCharacter,
  type LastCharacters,
  lastCharacterStore,
} from './last-character';
export { startSessionSync } from './start';
export {
  ownCharacterName,
  type SessionDeps,
  sessionStore,
  startSessionTracking,
} from './tracker';
