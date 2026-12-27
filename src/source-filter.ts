/**
 * Optional source exclusions for read models.
 *
 * The user-facing client hides deprecated Xiaomi history, while the database and
 * agent tools keep the historical rows available. Callers opt in explicitly; no
 * default exclusion is applied here.
 */

const MAX_EXCLUDED_SOURCES = 20;

export function normalizeExcludeSources(input: readonly string[] | null | undefined): string[] {
  if (!input) return [];
  const unique = new Set<string>();
  for (const raw of input) {
    const value = raw.trim();
    if (!value) continue;
    unique.add(value);
    if (unique.size >= MAX_EXCLUDED_SOURCES) break;
  }
  return [...unique].sort();
}

export function parseExcludeSourcesParam(raw: string | null | undefined): string[] {
  return normalizeExcludeSources((raw ?? '').split(','));
}

export function sourceExclusion(
  column: string,
  excluded: readonly string[] | undefined,
): { sql: string; params: string[] } {
  const sources = normalizeExcludeSources(excluded);
  if (sources.length === 0) return { sql: '', params: [] };
  return {
    sql: ` AND ${column} NOT IN (${sources.map(() => '?').join(', ')})`,
    params: sources,
  };
}

export function sourceExclusionWhere(
  column: string,
  excluded: readonly string[] | undefined,
): { sql: string; params: string[] } {
  const sources = normalizeExcludeSources(excluded);
  if (sources.length === 0) return { sql: '', params: [] };
  const condition = `${column} NOT IN (${sources.map(() => '?').join(', ')})`;
  return { sql: condition, params: sources };
}

export function visibleObservationCte(
  excluded: readonly string[] | undefined,
): { prefix: string; params: string[] } {
  const sources = normalizeExcludeSources(excluded);
  const sourceCondition =
    sources.length > 0 ? ` AND o.source NOT IN (${sources.map(() => '?').join(', ')})` : '';
  return {
    prefix: `WITH visible_observations AS (
      SELECT o.* FROM observations o WHERE o.superseded = 0${sourceCondition}
    )`,
    params: [...sources],
  };
}
