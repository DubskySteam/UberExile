// Preview scenario names, in their own module so the Playwright checks (Node) can import them.
export const SCENARIOS = ['live', 'fresh', 'showcase', 'poe2'] as const;
export type ScenarioName = (typeof SCENARIOS)[number];

/** How long the `showcase` scenario's replayed session runs (preview/showcase.ts). */
export const SHOWCASE_MS = 38 * 60_000;
