// The slice of `fetch` that domain code needs. HTTP clients take a FetchLike instead of calling
// `fetch` directly, so they stay pure and testable; the app passes in its real HTTP client.

export interface FetchLikeResponse {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<FetchLikeResponse>;
