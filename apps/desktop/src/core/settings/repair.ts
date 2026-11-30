import type { ZodType } from 'zod';

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Parses `data` against `schema` without ever throwing. Objects are merged over `defaults`
 * first (fields added later get their default), then every top-level field with an issue is
 * reset to its default. Anything that still fails yields `defaults`.
 */
export function parseWithDefaults<S>(schema: ZodType<S>, defaults: S, data: unknown): S {
  const merged = isPlainObject(defaults) && isPlainObject(data) ? { ...defaults, ...data } : data;
  const parsed = schema.safeParse(merged);
  if (parsed.success) return parsed.data;
  if (!isPlainObject(defaults) || !isPlainObject(merged)) return defaults;

  const result: Record<string, unknown> = { ...merged };
  for (const issue of parsed.error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && key in defaults) result[key] = defaults[key];
  }
  return schema.safeParse(result).data ?? defaults;
}
