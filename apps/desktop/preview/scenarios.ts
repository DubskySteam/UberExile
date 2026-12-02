// Preview scenario names, in their own module so the Playwright checks (Node) can import them.
export const SCENARIOS = ['live', 'fresh'] as const;
export type ScenarioName = (typeof SCENARIOS)[number];
