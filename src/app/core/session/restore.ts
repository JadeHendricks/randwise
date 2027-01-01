/**
 * Turns saved (untrusted) session values back into calculator state. Every number goes through the
 * same sanitiser a typed value does; anything unusable falls back to the default. Pure TypeScript.
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The saved overrides that are still acceptable: those the sanitiser leaves exactly as they are. */
export function restoreOverrides<T extends object>(
  saved: unknown,
  base: T,
  sanitise: (patch: Partial<T>, current: T) => T,
): Partial<T> {
  if (!isRecord(saved)) return {};
  const clean = sanitise(saved as Partial<T>, base);
  const kept: Partial<T> = {};
  for (const key of Object.keys(clean) as (keyof T & string)[]) {
    if (saved[key] === clean[key]) kept[key] = clean[key];
  }
  return kept;
}
