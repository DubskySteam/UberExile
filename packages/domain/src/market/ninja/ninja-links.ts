// poe.ninja browser page URLs, formats checked with curl on 2026-11-22. Opening them is the
// app's job; this only builds strings.
import type { GameId } from '../../game';
import { NINJA_SITES } from './games';
import type { NinjaType } from './ninja';

/** Overview `type` → page path segment (every slug returned 200 on Standard, 2026-11-22). */
const CATEGORY_SLUG: Record<NinjaType, string> = {
  Currency: 'currency',
  Fragment: 'fragments',
  DivinationCard: 'divination-cards',
  Scarab: 'scarabs',
  Fossil: 'fossils',
  Resonator: 'resonators',
  Essence: 'essences',
  Oil: 'oils',
  Tattoo: 'tattoos',
  Omen: 'omens',
  DeliriumOrb: 'delirium-orbs',
  Artifact: 'artifacts',
  UniqueArmour: 'unique-armours',
  UniqueWeapon: 'unique-weapons',
  UniqueAccessory: 'unique-accessories',
  UniqueFlask: 'unique-flasks',
  UniqueJewel: 'unique-jewels',
  UniqueMap: 'unique-maps',
  SkillGem: 'skill-gems',
  Map: 'maps',
};

/**
 * League id → URL segment: `Standard` → `standard`, `Hardcore` → `hardcore`, `Covens` → `covens`,
 * `Hardcore Covens` → `covenshc` (all verified). Other shapes (SSF, Ruthless, events) are not
 * listed by poe.ninja and give null.
 */
export function ninjaLeagueSlug(league: string): string | null {
  const name = league.trim();
  if (/ssf|ruthless/i.test(name)) return null;
  const hc = /^hardcore\s+(.+)$/i.exec(name);
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (hc?.[1]) return `${slug(hc[1])}hc`;
  return slug(name) || null;
}

/**
 * poe.ninja page for an item (`detailsId` from the overview), or its category page without one.
 * null when the game or league has no poe.ninja page.
 */
export function ninjaPageUrl(
  game: GameId,
  league: string,
  type: NinjaType,
  detailsId?: string | null,
): string | null {
  const site = NINJA_SITES[game];
  if (!site) return null;
  const leagueSlug = ninjaLeagueSlug(league);
  if (!leagueSlug) return null;
  const category = `${site.pageBase}/${leagueSlug}/${CATEGORY_SLUG[type]}`;
  return detailsId ? `${category}/${encodeURIComponent(detailsId)}` : category;
}
