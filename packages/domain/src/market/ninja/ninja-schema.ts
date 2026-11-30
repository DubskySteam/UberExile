import { z } from 'zod';

// poe.ninja PoE1 economy API response shapes (checked with curl on 2026-11-21).
// Only the fields we use; unknown fields pass through. Sparkline points may be null.

const sparkline = z.object({
  totalChange: z.number().nullable().optional(),
  data: z.array(z.number().nullable()),
});

/** `/exchange/current/overview`: values live in `lines`, names in `items`, joined by `id`. */
export const exchangeOverviewSchema = z.object({
  core: z.object({
    rates: z.record(z.string(), z.number()),
    primary: z.string(),
  }),
  lines: z.array(
    z.object({
      id: z.string(),
      primaryValue: z.number(),
      volumePrimaryValue: z.number().nullable().optional(),
      sparkline: sparkline.optional(),
    }),
  ),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      category: z.string().optional(),
      detailsId: z.string().optional(),
    }),
  ),
});

/** `/stash/current/item/overview`: one line per item variant. */
export const stashOverviewSchema = z.object({
  lines: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      baseType: z.string().nullable().optional(),
      variant: z.string().nullable().optional(),
      links: z.number().nullable().optional(),
      gemLevel: z.number().nullable().optional(),
      gemQuality: z.number().nullable().optional(),
      itemType: z.string().nullable().optional(),
      chaosValue: z.number(),
      divineValue: z.number().nullable().optional(),
      listingCount: z.number().nullable().optional(),
      detailsId: z.string().optional(),
      sparkLine: sparkline.optional(),
    }),
  ),
});
