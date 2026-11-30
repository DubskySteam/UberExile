// Readable names for rate-limit lanes. The policy names are the ones the servers actually send.

const BY_POLICY: Record<string, string> = {
  'trade-search-request-limit': 'Trade search',
  'trade-fetch-request-limit': 'Trade listings',
};

/** Route prefixes (host + path) for lanes whose responses name no policy. First match wins. */
const BY_ROUTE: [prefix: string, label: string][] = [
  ['www.pathofexile.com/api/trade/data', 'Trade data'],
  ['www.pathofexile.com/api/trade2/data', 'Trade data (PoE2)'],
  ['www.pathofexile.com/api/trade/search', 'Trade search'],
  ['www.pathofexile.com/api/trade/fetch', 'Trade listings'],
  ['poe.ninja', 'poe.ninja'],
];

export function laneLabel(host: string, policy: string | null, route: string | null): string {
  if (policy) return BY_POLICY[policy] ?? `${host} (${policy})`;
  const match = route ? BY_ROUTE.find(([prefix]) => route.startsWith(prefix)) : undefined;
  return match?.[1] ?? host;
}
