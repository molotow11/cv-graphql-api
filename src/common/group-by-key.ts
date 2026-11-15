/**
 * DataLoader batch functions must return one result per requested key, in key order.
 * Groups `rows` (already sorted by the query) into buckets aligned with `keys`;
 * a key with no rows gets an empty array rather than undefined.
 */
export function groupByKey<K, T>(keys: readonly K[], rows: readonly T[], keyOf: (row: T) => K): T[][] {
  const buckets = new Map<K, T[]>(keys.map((key) => [key, []]));
  for (const row of rows) {
    buckets.get(keyOf(row))?.push(row);
  }
  return keys.map((key) => buckets.get(key) ?? []);
}
