// What the Discord Presence section works with: the parts a line can have, three sample sessions,
// and moving parts between the lines.
export const PARTS = {
  zone: 'Zone',
  areaLevel: 'Area level',
  characterName: 'Character name',
  class: 'Class',
  level: 'Level',
  league: 'League',
  deaths: 'Deaths',
  campaign: 'Campaign run',
};

/** "9:13" as a start time that long before 0. */
const since = (clock) =>
  clock.split(':').reduce((total, part) => total * 60 + Number(part), 0) * -1000;

const session = (zone, [name, characterClass, level], deaths, inZone, played) => ({
  session: {
    zone: { ...zone, enteredAt: since(inZone) },
    character: { name, characterClass, level },
    deaths,
    startedAt: since(played),
  },
  league: 'Standard',
  campaign: null,
});

const WITCH = ['HexAndHope', 'Witch', 94];

/** Mapping, in the hideout, racing the campaign. */
export const SCENES = [
  session({ name: 'Cemetery', areaLevel: 83, kind: 'map' }, WITCH, 1, '9:13', '38:20'),
  session({ name: 'Celestial Hideout', areaLevel: 60, kind: 'hideout' }, WITCH, 1, '1:46', '41:05'),
  {
    ...session(
      { name: 'The Bridge Encampment', areaLevel: 55, kind: 'town' },
      ['QuickQuiver', 'Deadeye', 54],
      3,
      '0:38',
      '1:22:09',
    ),
    campaign: {
      status: 'live',
      category: 'SC',
      act: 7,
      vsBestMs: since('4:06'),
      clockStartMs: since('3:12:46'),
      timeMs: null,
      bestMs: -since('5:58:30'),
    },
  },
];

/** Puts a part on a line, before another one or last; `line` null takes it off. */
export function put(lines, part, line, before) {
  const next = lines.map((parts) => parts.filter((p) => p !== part));
  if (line === null) return next;
  const at = next[line].indexOf(before);
  next[line].splice(at < 0 ? next[line].length : at, 0, part);
  return next;
}

/** Moves the part at `from` one place to the left (-1) or right (1). */
export function move(lines, line, from, step) {
  const part = lines[line][from];
  return lines.map((parts, i) =>
    i === line ? parts.with(from, parts[from + step]).with(from + step, part) : parts,
  );
}
