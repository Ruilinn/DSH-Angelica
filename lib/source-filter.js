/**
 * Optional source exclusions for read models.
 *
 * The user-facing client hides deprecated Xiaomi history, while the database and
 * agent tools keep the historical rows available. Callers opt in explicitly; no
 * default exclusion is applied here.
 */
const MAX_EXCLUDED_SOURCES = 20;
export function normalizeExcludeSources(input) {
    if (!input)
        return [];
    const unique = new Set();
    for (const raw of input) {
        const value = raw.trim();
        if (!value)
            continue;
        unique.add(value);
        if (unique.size >= MAX_EXCLUDED_SOURCES)
            break;
    }
    return [...unique].sort();
}
export function parseExcludeSourcesParam(raw) {
    return normalizeExcludeSources((raw ?? '').split(','));
}
export function sourceExclusion(column, excluded) {
    const sources = normalizeExcludeSources(excluded);
    if (sources.length === 0)
        return { sql: '', params: [] };
    return {
        sql: ` AND ${column} NOT IN (${sources.map(() => '?').join(', ')})`,
        params: sources,
    };
}
export function sourceExclusionWhere(column, excluded) {
    const sources = normalizeExcludeSources(excluded);
    if (sources.length === 0)
        return { sql: '', params: [] };
    const condition = `${column} NOT IN (${sources.map(() => '?').join(', ')})`;
    return { sql: condition, params: sources };
}
export function visibleObservationCte(excluded) {
    const sources = normalizeExcludeSources(excluded);
    const sourceCondition = sources.length > 0 ? ` AND o.source NOT IN (${sources.map(() => '?').join(', ')})` : '';
    return {
        prefix: `WITH visible_observations AS (
      SELECT o.* FROM observations o WHERE o.superseded = 0${sourceCondition}
    )`,
        params: [...sources],
    };
}
