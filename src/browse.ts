import type { DatabaseSync } from 'node:sqlite';
import {
  getConcept,
  listSources,
  type ConceptRow,
  type ObservationRow,
  type SourceRow,
} from './db.js';
import {
  normalizeExcludeSources,
  sourceExclusionWhere,
  visibleObservationCte,
} from './source-filter.js';

export const CONCEPT_STATUSES = ['active', 'pending', 'retired'] as const;
export const CONCEPT_SORTS = [
  'name',
  'id',
  'domain',
  'group',
  'status',
  'unit',
  'observations',
  'priority',
] as const;
export type ConceptSort = (typeof CONCEPT_SORTS)[number];
export type BrowseOrder = 'asc' | 'desc';

export const DEFAULT_BROWSE_PAGE_SIZE = 25;
export const MAX_BROWSE_PAGE_SIZE = 100;

export interface ConceptBrowseQuery {
  query?: string;
  domain?: string;
  status?: string;
  sort?: ConceptSort;
  order?: BrowseOrder;
  page?: number;
  pageSize?: number;
  excludeSources?: readonly string[];
}

export interface ConceptBrowseSource {
  id: string;
  priority: number;
  observations: number;
}

export interface ConceptBrowseItem {
  id: string;
  name: string;
  domain: string;
  unit: string;
  valueKind: string;
  agg: string;
  refRange: string | null;
  groupName: string | null;
  status: string;
  notes: string | null;
  observationCount: number;
  topSource: ConceptBrowseSource | null;
}

export interface ConceptBrowseFacets {
  domains: Array<{ domain: string; count: number }>;
  statuses: Array<{ status: string; count: number }>;
  sources: Array<{ id: string; kind: string; priority: number }>;
}

export interface ConceptBrowseResult {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: ConceptBrowseItem[];
  facets: ConceptBrowseFacets;
}

export interface ConceptDetailAlias {
  alias: string;
  source: string | null;
}

export interface ConceptDetail {
  concept: ConceptBrowseItem & {
    firstObservationTs: number | null;
    lastObservationTs: number | null;
  };
  aliases: ConceptDetailAlias[];
  observedSources: ConceptBrowseSource[];
  sources: Array<{ id: string; kind: string; priority: number }>;
}

export interface ObservationBrowseQuery {
  concept?: string;
  source?: string;
  granularity?: string;
  start?: number;
  end?: number;
  page?: number;
  pageSize?: number;
  excludeSources?: readonly string[];
}

export interface ObservationBrowseItem {
  id: number;
  conceptId: string;
  conceptName: string | null;
  unit: string | null;
  value: number | null;
  valueText: string | null;
  unitRecorded: string | null;
  ts: number;
  endTs: number | null;
  granularity: string;
  source: string;
  device: string | null;
  batchId: number | null;
  notes: string | null;
}

export interface ObservationBrowseFacets {
  concepts: Array<{ id: string; name: string; unit: string; observations: number }>;
  sources: Array<{ id: string; priority: number; observations: number }>;
  granularities: Array<{ granularity: string; observations: number }>;
  minTs: number | null;
  maxTs: number | null;
}

export interface ObservationBrowseResult {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: ObservationBrowseItem[];
  facets: ObservationBrowseFacets;
}

const OBSERVATION_COUNT_SQL =
  '(SELECT COUNT(*) FROM visible_observations o WHERE o.concept_id = c.id)';
const TOP_SOURCE_PRIORITY_SQL =
  '(SELECT MAX(s.source_priority) FROM visible_observations o JOIN sources s ON s.id = o.source WHERE o.concept_id = c.id)';
const STATUS_ORDER_SQL =
  "CASE c.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 WHEN 'retired' THEN 2 ELSE 3 END";

const CONCEPT_SORT_SQL: Record<ConceptSort, string> = {
  name: 'c.name COLLATE NOCASE',
  id: 'c.id COLLATE NOCASE',
  domain: 'c.domain COLLATE NOCASE',
  group: "COALESCE(c.group_name, '') COLLATE NOCASE",
  status: STATUS_ORDER_SQL,
  unit: 'c.unit COLLATE NOCASE',
  observations: OBSERVATION_COUNT_SQL,
  priority: `COALESCE(${TOP_SOURCE_PRIORITY_SQL}, -1)`,
};

function escapeLike(value: string): string {
  return value.replace(/[!%_]/g, (character) => `!${character}`);
}

function normalizePage(value: number | undefined): number {
  if (!Number.isFinite(value) || (value ?? 0) < 1) return 1;
  return Math.floor(value as number);
}

function normalizePageSize(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_BROWSE_PAGE_SIZE;
  return Math.min(Math.max(Math.floor(value as number), 1), MAX_BROWSE_PAGE_SIZE);
}

function pageInfo(total: number, requestedPage: number | undefined, requestedPageSize: number | undefined): {
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const pageSize = normalizePageSize(requestedPageSize);
  const totalPages = total > 0 ? Math.ceil(total / pageSize) : 0;
  const page = Math.max(1, Math.min(normalizePage(requestedPage), Math.max(totalPages, 1)));
  return { page, pageSize, totalPages };
}

function toNumber(value: unknown): number {
  return Number(value ?? 0);
}

function toNullableNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

function sourceFacets(
  db: DatabaseSync,
  excluded: readonly string[] = [],
): Array<{ id: string; kind: string; priority: number }> {
  const hidden = new Set(normalizeExcludeSources(excluded));
  return listSources(db)
    .filter((source: SourceRow) => !hidden.has(source.id))
    .map((source: SourceRow) => ({
      id: source.id,
      kind: source.kind,
      priority: source.source_priority,
    }));
}

function conceptStatusFacets(db: DatabaseSync): Array<{ status: string; count: number }> {
  const rows = db
    .prepare('SELECT status, COUNT(*) AS count FROM concepts GROUP BY status')
    .all() as Array<{ status: string; count?: number | bigint }>;
  const counts = new Map(rows.map((row) => [row.status, toNumber(row.count)]));
  return CONCEPT_STATUSES.map((status) => ({ status, count: counts.get(status) ?? 0 }));
}

export function browseConcepts(db: DatabaseSync, query: ConceptBrowseQuery = {}): ConceptBrowseResult {
  const conditions: string[] = [];
  const params: Array<string | number> = [];
  const search = (query.query ?? '').trim();
  const excluded = normalizeExcludeSources(query.excludeSources);

  if (search.length > 0) {
    const like = `%${escapeLike(search)}%`;
    const aliasExcluded = sourceExclusionWhere('a.source', excluded);
    const aliasSourceCondition = aliasExcluded.sql
      ? ` AND (a.source IS NULL OR ${aliasExcluded.sql})`
      : '';
    conditions.push(
      `(c.id LIKE ? ESCAPE '!' OR c.name LIKE ? ESCAPE '!' OR COALESCE(c.group_name, '') LIKE ? ESCAPE '!' OR COALESCE(c.notes, '') LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM concept_aliases a WHERE a.concept_id = c.id AND a.alias LIKE ? ESCAPE '!'${aliasSourceCondition}))`,
    );
    params.push(like, like, like, like, like, ...aliasExcluded.params);
  }
  if (query.domain) {
    conditions.push('c.domain = ?');
    params.push(query.domain);
  }
  if (query.status) {
    conditions.push('c.status = ?');
    params.push(query.status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS n FROM concepts c ${where}`)
    .get(...params) as { n?: number | bigint } | undefined;
  const total = toNumber(totalRow?.n);
  const { page, pageSize, totalPages } = pageInfo(total, query.page, query.pageSize);
  const sort: ConceptSort = query.sort && query.sort in CONCEPT_SORT_SQL ? query.sort : 'name';
  const defaultOrder: BrowseOrder = sort === 'observations' || sort === 'priority' ? 'desc' : 'asc';
  const order: BrowseOrder = query.order === 'asc' || query.order === 'desc' ? query.order : defaultOrder;

  const visible = visibleObservationCte(excluded);
  const rows = db
    .prepare(
      `${visible.prefix}
       SELECT c.id, c.name, c.domain, c.unit, c.value_kind, c.agg, c.ref_range, c.group_name, c.status, c.notes,
              ${OBSERVATION_COUNT_SQL} AS observation_count
       FROM concepts c
       ${where}
       ORDER BY ${CONCEPT_SORT_SQL[sort]} ${order === 'desc' ? 'DESC' : 'ASC'}, c.id COLLATE NOCASE ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...visible.params, ...params, pageSize, (page - 1) * pageSize) as unknown as Array<
    ConceptRow & { observation_count: number | bigint }
  >;

  const items: ConceptBrowseItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    domain: row.domain,
    unit: row.unit,
    valueKind: row.value_kind,
    agg: row.agg,
    refRange: row.ref_range,
    groupName: row.group_name,
    status: row.status,
    notes: row.notes,
    observationCount: toNumber(row.observation_count),
    topSource: null,
  }));

  if (items.length > 0) {
    const placeholders = items.map(() => '?').join(', ');
    const sourceRows = db
      .prepare(
        `${visible.prefix}
         SELECT o.concept_id, o.source, COALESCE(s.source_priority, 0) AS priority, COUNT(*) AS observations
         FROM visible_observations o
         LEFT JOIN sources s ON s.id = o.source
         WHERE o.concept_id IN (${placeholders})
         GROUP BY o.concept_id, o.source, s.source_priority`,
      )
      .all(...visible.params, ...items.map((item) => item.id)) as Array<{
      concept_id: string;
      source: string;
      priority: number | bigint;
      observations: number | bigint;
    }>;

    const byConcept = new Map<string, ConceptBrowseSource[]>();
    for (const row of sourceRows) {
      const list = byConcept.get(row.concept_id) ?? [];
      list.push({
        id: row.source,
        priority: toNumber(row.priority),
        observations: toNumber(row.observations),
      });
      byConcept.set(row.concept_id, list);
    }
    for (const item of items) {
      const sources = byConcept.get(item.id);
      if (!sources || sources.length === 0) continue;
      sources.sort(
        (a, b) =>
          b.priority - a.priority || b.observations - a.observations || a.id.localeCompare(b.id),
      );
      item.topSource = sources[0];
    }
  }

  const domains = db
    .prepare(
      'SELECT domain, COUNT(*) AS count FROM concepts GROUP BY domain ORDER BY count DESC, domain COLLATE NOCASE',
    )
    .all() as Array<{ domain: string; count?: number | bigint }>;

  return {
    total,
    page,
    pageSize,
    totalPages,
    items,
    facets: {
      domains: domains.map((row) => ({ domain: row.domain, count: toNumber(row.count) })),
      statuses: conceptStatusFacets(db),
      sources: sourceFacets(db, excluded),
    },
  };
}

export function getConceptBrowseDetail(
  db: DatabaseSync,
  id: string,
  excludeSources: readonly string[] = [],
): ConceptDetail | undefined {
  const concept = getConcept(db, id);
  if (!concept) return undefined;
  const excluded = normalizeExcludeSources(excludeSources);

  const statsExcluded = sourceExclusionWhere('source', excluded);
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS n, MIN(ts) AS first_ts, MAX(ts) AS last_ts FROM observations WHERE concept_id = ? AND superseded = 0${statsExcluded.sql ? ` AND ${statsExcluded.sql}` : ''}`,
    )
    .get(id, ...statsExcluded.params) as { n?: number | bigint; first_ts?: number | bigint | null; last_ts?: number | bigint | null } | undefined;

  const aliasExcluded = sourceExclusionWhere('source', excluded);
  const aliases = db
    .prepare(
      `SELECT alias, source FROM concept_aliases WHERE concept_id = ?${
        aliasExcluded.sql ? ` AND (source IS NULL OR ${aliasExcluded.sql})` : ''
      } ORDER BY alias COLLATE NOCASE`,
    )
    .all(id, ...aliasExcluded.params) as Array<{ alias: string; source: string | null }>;

  const observedExcluded = sourceExclusionWhere('o.source', excluded);
  const observedSources = (
    db
      .prepare(
        `SELECT o.source AS id, COALESCE(s.source_priority, 0) AS priority, COUNT(*) AS observations
         FROM observations o
         LEFT JOIN sources s ON s.id = o.source
         WHERE o.concept_id = ? AND o.superseded = 0${
           observedExcluded.sql ? ` AND ${observedExcluded.sql}` : ''
         }
         GROUP BY o.source, s.source_priority
         ORDER BY priority DESC, observations DESC, o.source COLLATE NOCASE`,
      )
      .all(id, ...observedExcluded.params) as Array<{ id: string; priority: number | bigint; observations: number | bigint }>
  ).map((row) => ({
    id: row.id,
    priority: toNumber(row.priority),
    observations: toNumber(row.observations),
  }));

  const sourceCounts = observedSources.map((source) => source.id);
  let topSource: ConceptBrowseSource | null = null;
  for (const source of observedSources) {
    if (!topSource || source.priority > topSource.priority || (source.priority === topSource.priority && source.observations > topSource.observations)) {
      topSource = source;
    }
  }

  return {
    concept: {
      id: concept.id,
      name: concept.name,
      domain: concept.domain,
      unit: concept.unit,
      valueKind: concept.value_kind,
      agg: concept.agg,
      refRange: concept.ref_range,
      groupName: concept.group_name,
      status: concept.status,
      notes: concept.notes,
      observationCount: toNumber(stats?.n),
      topSource: sourceCounts.length > 0 ? topSource : null,
      firstObservationTs: toNullableNumber(stats?.first_ts),
      lastObservationTs: toNullableNumber(stats?.last_ts),
    },
    aliases,
    observedSources,
    sources: sourceFacets(db, excluded),
  };
}

export function browseObservations(
  db: DatabaseSync,
  query: ObservationBrowseQuery = {},
): ObservationBrowseResult {
  const conditions: string[] = ['o.superseded = 0'];
  const params: Array<string | number> = [];
  const excluded = normalizeExcludeSources(query.excludeSources);

  if (query.concept) {
    conditions.push('o.concept_id = ?');
    params.push(query.concept);
  }
  if (query.source) {
    conditions.push('o.source = ?');
    params.push(query.source);
  }
  if (query.granularity) {
    conditions.push('o.granularity = ?');
    params.push(query.granularity);
  }
  if (query.start !== undefined) {
    conditions.push('o.ts >= ?');
    params.push(query.start);
  }
  if (query.end !== undefined) {
    conditions.push('o.ts <= ?');
    params.push(query.end);
  }
  const sourceExcluded = sourceExclusionWhere('o.source', excluded);
  if (sourceExcluded.sql) {
    conditions.push(sourceExcluded.sql);
    params.push(...sourceExcluded.params);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS n FROM observations o ${where}`)
    .get(...params) as { n?: number | bigint } | undefined;
  const total = toNumber(totalRow?.n);
  const { page, pageSize, totalPages } = pageInfo(total, query.page, query.pageSize);

  const rows = db
    .prepare(
      `SELECT o.id, o.concept_id, c.name AS concept_name, c.unit AS unit,
              o.value, o.value_text, o.unit_recorded, o.ts, o.end_ts,
              o.granularity, o.source, o.device, o.batch_id, o.notes
       FROM observations o
       LEFT JOIN concepts c ON c.id = o.concept_id
       ${where}
       ORDER BY o.ts DESC, o.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, (page - 1) * pageSize) as Array<{
    id: number | bigint;
    concept_id: string;
    concept_name: string | null;
    unit: string | null;
    value: number | null;
    value_text: string | null;
    unit_recorded: string | null;
    ts: number | bigint;
    end_ts: number | bigint | null;
    granularity: string;
    source: string;
    device: string | null;
    batch_id: number | bigint | null;
    notes: string | null;
  }>;

  const items: ObservationBrowseItem[] = rows.map((row) => ({
    id: toNumber(row.id),
    conceptId: row.concept_id,
    conceptName: row.concept_name,
    unit: row.unit,
    value: row.value,
    valueText: row.value_text,
    unitRecorded: row.unit_recorded,
    ts: Number(row.ts),
    endTs: toNullableNumber(row.end_ts),
    granularity: row.granularity,
    source: row.source,
    device: row.device,
    batchId: toNullableNumber(row.batch_id),
    notes: row.notes,
  }));

  const visible = visibleObservationCte(excluded);
  const concepts = db
    .prepare(
      `${visible.prefix}
       SELECT c.id, c.name, c.unit, COUNT(*) AS observations
       FROM visible_observations o
       JOIN concepts c ON c.id = o.concept_id
       GROUP BY c.id, c.name, c.unit
       ORDER BY observations DESC, c.name COLLATE NOCASE, c.id COLLATE NOCASE`,
    )
    .all(...visible.params) as Array<{ id: string; name: string; unit: string; observations: number | bigint }>;

  const granularities = db
    .prepare(
      `${visible.prefix}
       SELECT granularity, COUNT(*) AS observations
       FROM visible_observations
       GROUP BY granularity
       ORDER BY observations DESC, granularity COLLATE NOCASE`,
    )
    .all(...visible.params) as Array<{ granularity: string; observations: number | bigint }>;

  const sourceCounts = db
    .prepare(
      `${visible.prefix}
       SELECT source AS id, COUNT(*) AS observations
       FROM visible_observations
       GROUP BY source`,
    )
    .all(...visible.params) as Array<{ id: string; observations: number | bigint }>;
  const countsBySource = new Map(sourceCounts.map((row) => [row.id, toNumber(row.observations)]));
  const hidden = new Set(excluded);
  const sources = listSources(db)
    .filter((source) => !hidden.has(source.id))
    .map((source) => ({
      id: source.id,
      priority: source.source_priority,
      observations: countsBySource.get(source.id) ?? 0,
    }));

  const bounds = db
    .prepare(
      `${visible.prefix}
       SELECT MIN(ts) AS min_ts, MAX(ts) AS max_ts FROM visible_observations`,
    )
    .get(...visible.params) as { min_ts?: number | bigint | null; max_ts?: number | bigint | null } | undefined;

  return {
    total,
    page,
    pageSize,
    totalPages,
    items,
    facets: {
      concepts: concepts.map((row) => ({
        id: row.id,
        name: row.name,
        unit: row.unit,
        observations: toNumber(row.observations),
      })),
      sources,
      granularities: granularities.map((row) => ({
        granularity: row.granularity,
        observations: toNumber(row.observations),
      })),
      minTs: toNullableNumber(bounds?.min_ts),
      maxTs: toNullableNumber(bounds?.max_ts),
    },
  };
}

export type { ObservationRow };
