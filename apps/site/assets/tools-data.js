// What the map search on the home page works with: nine of the app's map mods, three presets and
// twelve invented sample maps. Mod texts come from the app's data (logic.js).
export const MODS = [
  { id: 'MapBurningGroundMapWorlds', short: 'burning ground' },
  { id: 'MapHexproofMapWorlds', short: 'hexproof' },
  { id: 'MapMonsterPhysicalReflectionMapWorlds', short: 'physical thorns' },
  { id: 'MapMonsterElementalReflectionMapWorlds', short: 'ele thorns' },
  { id: 'MapPlayerNoLifeESRegenMapWorlds', short: 'no regen' },
  { id: 'MapPlayerReducedRegenMapWorlds', short: 'less recovery' },
  { id: 'MapPlayerCurseElementalWeaknessMapWorlds', short: 'ele weakness' },
  { id: 'MapMonsterLifeMapWorlds', short: 'more life' },
  { id: 'MapMonsterFastMapWorlds', short: 'faster monsters' },
];

const pick = (mods, value) => Object.fromEntries(mods.map((m) => [m.id, value]));
const DEADLY = MODS.slice(0, 7);
const JUICY = MODS.slice(7);

export const PRESETS = [
  { label: 'T16 juicy', picks: { ...pick(DEADLY, 'avoid'), ...pick(JUICY, 'want') }, quantity: 70 },
  { label: 'Speed farm', picks: pick(DEADLY.slice(0, 4), 'avoid'), quantity: 0 },
  { label: 'Clear', picks: {}, quantity: 0 },
];

export const MAPS = [
  {
    name: 'Dunes',
    quantity: 84,
    mods: [
      'MapMonsterLifeMapWorlds',
      'MapMonsterColdDamageMapWorlds',
      'MapPlayerCurseEnfeeblementMapWorlds',
      'MapChilledGroundMapWorlds',
    ],
  },
  {
    name: 'Strand',
    quantity: 72,
    mods: [
      'MapMonsterPhysicalReflectionMapWorlds',
      'MapPlayerReducedRegenMapWorlds',
      'MapMonsterAreaOfEffectMapWorlds',
      'MapBurningGroundMapWorlds',
    ],
  },
  {
    name: 'Cemetery',
    quantity: 91,
    mods: [
      'MapMonsterFastMapWorlds',
      'MapMonsterDamageMapWorlds',
      'MapPlayerCurseTemporalChainsMapWorlds',
    ],
  },
  {
    name: 'Toxic Sewer',
    quantity: 78,
    mods: ['MapHexproofMapWorlds', 'MapMonsterLifeMapWorlds', 'MapMonsterFireDamageMapWorlds'],
  },
  {
    name: 'Waterways',
    quantity: 88,
    mods: [
      'MapMonsterLifeMapWorlds',
      'MapMonsterFastMapWorlds',
      'MapPlayersGainReducedFlaskChargesMapWorlds',
    ],
  },
  {
    name: 'Arcade',
    quantity: 63,
    mods: [
      'MapMonsterLifeMapWorlds',
      'MapMonsterAreaOfEffectMapWorlds',
      'MapMonsterColdDamageMapWorlds',
    ],
  },
  {
    name: 'Mesa',
    quantity: 81,
    mods: [
      'MapPlayerNoLifeESRegenMapWorlds',
      'MapMonsterFastMapWorlds',
      'MapMonsterDamageMapWorlds',
    ],
  },
  {
    name: 'Canyon',
    quantity: 76,
    mods: [
      'MapMonsterDamageMapWorlds',
      'MapPlayerCurseTemporalChainsMapWorlds',
      'MapChilledGroundMapWorlds',
    ],
  },
  {
    name: 'Plaza',
    quantity: 95,
    mods: [
      'MapMonsterElementalReflectionMapWorlds',
      'MapMonsterLifeMapWorlds',
      'MapMonsterFireDamageMapWorlds',
    ],
  },
  {
    name: 'Tower',
    quantity: 74,
    mods: [
      'MapMonsterFastMapWorlds',
      'MapPlayerCurseEnfeeblementMapWorlds',
      'MapMonsterColdDamageMapWorlds',
    ],
  },
  {
    name: 'Atoll',
    quantity: 86,
    mods: [
      'MapPlayerCurseElementalWeaknessMapWorlds',
      'MapMonsterLifeMapWorlds',
      'MapMonsterAreaOfEffectMapWorlds',
    ],
  },
  {
    name: 'Promenade',
    quantity: 70,
    mods: [
      'MapMonsterLifeMapWorlds',
      'MapPlayersGainReducedFlaskChargesMapWorlds',
      'MapMonsterFireDamageMapWorlds',
    ],
  },
];
