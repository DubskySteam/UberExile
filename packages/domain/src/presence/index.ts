// Discord Rich Presence text.
export {
  fitButtonLabel,
  isPresenceUrl,
  ownPresenceButton,
  PRESENCE_BUTTON_LABEL_MAX,
  PRESENCE_BUTTON_URL_MAX,
  type PresenceButton,
} from './buttons';
export { type CampaignPresence, campaignPresence } from './campaign';
export {
  DEFAULT_PRESENCE_FIELDS,
  type LeagueStyle,
  PRESENCE_LINK_SITES,
  PRESENCE_PARTS,
  type PresenceFields,
  type PresenceImage,
  type PresenceLinkSite,
  type PresenceOwnButton,
  type PresencePart,
  type PresenceTimer,
} from './fields';
export {
  campaignPresenceText,
  formatLeague,
  orderParts,
  type PresenceCampaign,
  type PresenceInput,
  presenceLine,
  runClock,
  uniqueParts,
  vsBestText,
} from './lines';
export {
  buildIdlePresence,
  buildPresence,
  fitPresenceText,
  PRESENCE_APP_IMAGE,
  PRESENCE_GAME_IMAGE,
  PRESENCE_IDLE_TEXT,
  PRESENCE_TEXT_MAX,
  PRESENCE_TEXT_MIN,
  type PresenceActivity,
  type PresenceApp,
} from './presence';
