import { existsSync, statSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import { getConcept, getSetting, listObservations, nowIso, setSetting, type ObservationViewRow } from './db.js';
import {
  defaultAngelicaProfileProvider,
  type AngelicaProfile,
  type AngelicaProfileBloodType,
  type AngelicaProfileSex,
} from './profile.js';
import { selectHighestPrioritySourcePerDay } from './source-merge.js';
import { normalizeExcludeSources, sourceExclusion, sourceExclusionWhere } from './source-filter.js';
import type { ResolvedConfig } from './types.js';
import type { WatchSyncResult } from './watch-sync.js';

export const WATCH_LAST_SYNC_KEY = 'watch_last_sync';
export const WATCH_POLL_ENABLED_KEY = 'watch_poll_enabled';
export const WRITE_TOOLS_ENABLED_KEY = 'write_tools_enabled';

export type SyncOutcome =
  | { ok: true; result: WatchSyncResult }
  | { ok: false; error: string };

export interface AngelicaBatchMeta {
  mode?: string;
  cursorBefore?: number | null;
  rowsRead?: number;
  inserted?: number;
  updated?: number;
  unchanged?: number;
  skippedRows?: number;
  conceptsCreated?: number;
  finishedAt?: string;
}

export interface AngelicaStatusBatch {
  id: number;
  source: string;
  startedAt: string;
  meta: AngelicaBatchMeta | null;
}

export interface AngelicaLastSync {
  at: string;
  skipped?: boolean;
  reason?: string;
  mode?: string;
  rowsRead?: number;
  inserted?: number;
  updated?: number;
  unchanged?: number;
  skippedRows?: number;
  conceptsCreated?: number;
  batchId?: number | null;
  cursor?: number | null;
}

export interface AngelicaStatusCounts {
  conceptsActive: number;
  conceptsPending: number;
  conceptsRetired: number;
  observations: number;
  observedFeatures: number;
  sources: number;
  importBatches: number;
}

export interface AngelicaObservationSummary {
  id: number;
  conceptId: string;
  conceptName: string;
  value: number | null;
  valueText: string | null;
  unit: string | null;
  ts: number;
  source: string;
  device: string | null;
  granularity: string;
  notes: string | null;
}

export interface AngelicaTrendConcept {
  id: string;
  name: string;
  unit: string;
  agg: string;
  count: number;
}

export interface AngelicaStatusProfile {
  id: string;
  displayName: string;
  sex: AngelicaProfileSex;
  birthDate: string | null;
  bloodType: AngelicaProfileBloodType;
}

export interface AngelicaObservationSourceSummary {
  source: string;
  count: number;
}

export interface AngelicaObservationRange {
  firstTs: number;
  lastTs: number;
}

export interface AngelicaStatus {
  ok: true;
  plugin: 'dsh-angelica';
  version: string;
  apiVersion: number;
  schemaVersion: number;
  timezone: string;
  profile: AngelicaStatusProfile;
  watchPollSeconds: number;
  pollingEnabled: boolean;
  writeToolsEnabled: boolean;
  database: {
    path: string;
    exists: boolean;
    sizeBytes: number | null;
  };
  counts: AngelicaStatusCounts;
  conceptsByDomain: Array<{ domain: string; count: number }>;
  lastBatch: AngelicaStatusBatch | null;
  lastSync: AngelicaLastSync | null;
  cursor: { updatedAt: number; settingUpdatedAt: string } | null;
  recentObservations: AngelicaObservationSummary[];
  latestObservations: AngelicaObservationSummary[];
  observationSources: AngelicaObservationSourceSummary[];
  observationRange: AngelicaObservationRange | null;
  trendConcepts: AngelicaTrendConcept[];
  docker: {
    cliAvailable: boolean;
    lastSnapshotMode: string | null;
  };
}

export interface AngelicaTrendPoint {
  day: string;
  source: string;
  value: number;
  n: number;
}

export interface AngelicaTrend {
  ok: true;
  apiVersion: number;
  conceptId: string;
  conceptName: string;
  unit: string;
  agg: string;
  days: number;
  points: AngelicaTrendPoint[];
}

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function parseObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function mapObservationRow(row: ObservationViewRow): AngelicaObservationSummary {
  return {
    id: toNumber(row.id),
    conceptId: row.concept_id,
    conceptName: row.concept_name ?? row.concept_id,
    value: row.value === null ? null : toNumber(row.value),
    valueText: row.value_text,
    unit: row.unit_recorded ?? row.concept_unit ?? null,
    ts: toNumber(row.ts),
    source: row.source,
    device: row.device,
    granularity: row.granularity,
    notes: row.notes,
  };
}

function readPollingSetting(db: DatabaseSync): boolean {
  return (getSetting(db, WATCH_POLL_ENABLED_KEY)?.value ?? '0') !== '0';
}

export function isWatchPollingEnabled(db: DatabaseSync): boolean {
  return readPollingSetting(db);
}

export function setWatchPollingEnabled(db: DatabaseSync, enabled: boolean): boolean {
  setSetting(db, WATCH_POLL_ENABLED_KEY, enabled ? '1' : '0');
  return enabled;
}

function readWriteToolsSetting(db: DatabaseSync): boolean {
  return (getSetting(db, WRITE_TOOLS_ENABLED_KEY)?.value ?? '1') !== '0';
}

export function isWriteToolsEnabled(db: DatabaseSync): boolean {
  return readWriteToolsSetting(db);
}

export function setWriteToolsEnabled(db: DatabaseSync, enabled: boolean): boolean {
  setSetting(db, WRITE_TOOLS_ENABLED_KEY, enabled ? '1' : '0');
  return enabled;
}

export function recordWatchSyncResult(db: DatabaseSync, result: WatchSyncResult): void {
  const payload: AngelicaLastSync = {
    at: nowIso(),
    skipped: result.skipped,
    reason: result.reason,
    mode: result.snapshotMode,
    rowsRead: result.rowsRead,
    inserted: result.inserted,
    updated: result.updated,
    unchanged: result.unchanged,
    skippedRows: result.skippedRows,
    conceptsCreated: result.conceptsCreated,
    batchId: result.batchId,
    cursor: result.cursor,
  };
  try {
    setSetting(db, WATCH_LAST_SYNC_KEY, JSON.stringify(payload));
  } catch {
    // The sync itself succeeded; a failed diagnostic write must not fail it.
  }
}

function readLastBatch(db: DatabaseSync, excluded: readonly string[] = []): AngelicaStatusBatch | null {
  const visible = sourceExclusionWhere('source', excluded);
  const row = db
    .prepare(
      `SELECT id, source, started_at, meta FROM import_batches${
        visible.sql ? ` WHERE ${visible.sql}` : ''
      } ORDER BY id DESC LIMIT 1`,
    )
    .get(...visible.params) as
    | { id: number | bigint; source: string; started_at: string; meta: string | null }
    | undefined;
  if (!row) return null;
  const parsed = parseObject(row.meta);
  return {
    id: toNumber(row.id),
    source: row.source,
    startedAt: row.started_at,
    meta: parsed ? (parsed as AngelicaBatchMeta) : null,
  };
}

function readLastSync(db: DatabaseSync, lastBatch: AngelicaStatusBatch | null): AngelicaLastSync | null {
  const setting = getSetting(db, WATCH_LAST_SYNC_KEY);
  if (setting) {
    const parsed = parseObject(setting.value);
    if (parsed && typeof parsed.at === 'string') {
      return parsed as unknown as AngelicaLastSync;
    }
  }
  if (!lastBatch) return null;
  const meta = lastBatch.meta;
  return {
    at: meta?.finishedAt ?? lastBatch.startedAt,
    mode: meta?.mode,
    rowsRead: meta?.rowsRead,
    inserted: meta?.inserted,
    updated: meta?.updated,
    unchanged: meta?.unchanged,
    skippedRows: meta?.skippedRows,
    conceptsCreated: meta?.conceptsCreated,
    batchId: lastBatch.id,
  };
}

function readCursor(db: DatabaseSync): { updatedAt: number; settingUpdatedAt: string } | null {
  const setting = getSetting(db, 'watch_sync_cursor');
  if (!setting) return null;
  const parsed = parseObject(setting.value);
  const updatedAt = parsed?.updatedAt;
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return null;
  return { updatedAt, settingUpdatedAt: setting.updated_at };
}

export function buildAngelicaStatus(
  db: DatabaseSync,
  config: ResolvedConfig,
  schemaVersion: number,
  pluginVersion: string,
  apiVersion: number,
  profile: AngelicaProfile = defaultAngelicaProfileProvider.activeProfile(),
  excludeSources: readonly string[] = [],
): AngelicaStatus {
  const excluded = normalizeExcludeSources(excludeSources);
  const conceptRow = db
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'retired' THEN 1 ELSE 0 END) AS retired
       FROM concepts`,
    )
    .get() as { active?: number | bigint; pending?: number | bigint; retired?: number | bigint } | undefined;

  const observationExcluded = sourceExclusion('source', excluded);
  const observationsRow = db
    .prepare(`SELECT COUNT(*) AS n FROM observations WHERE superseded = 0${observationExcluded.sql}`)
    .get(...observationExcluded.params) as { n?: number | bigint } | undefined;
  const observedFeaturesRow = db
    .prepare(
      `SELECT COUNT(DISTINCT concept_id) AS n FROM observations WHERE superseded = 0${observationExcluded.sql}`,
    )
    .get(...observationExcluded.params) as { n?: number | bigint } | undefined;
  const sourceExcluded = sourceExclusion('id', excluded);
  const sourcesRow = db
    .prepare(`SELECT COUNT(*) AS n FROM sources WHERE 1 = 1${sourceExcluded.sql}`)
    .get(...sourceExcluded.params) as { n?: number | bigint } | undefined;
  const batchExcluded = sourceExclusion('source', excluded);
  const batchesRow = db
    .prepare(`SELECT COUNT(*) AS n FROM import_batches WHERE 1 = 1${batchExcluded.sql}`)
    .get(...batchExcluded.params) as { n?: number | bigint } | undefined;

  const conceptsByDomain = db
    .prepare(
      `SELECT domain, COUNT(*) AS count
       FROM concepts WHERE status = 'active'
       GROUP BY domain
       ORDER BY count DESC, domain`,
    )
    .all() as unknown as Array<{ domain: string; count: number | bigint }>;

  const lastBatch = readLastBatch(db, excluded);
  const lastSync = readLastSync(db, lastBatch);
  const cursor = readCursor(db);
  const recentRows = listObservations(db, { limit: 60, excludeSources: excluded });

  const latestOuterExcluded = sourceExclusion('o.source', excluded);
  const latestInnerExcluded = sourceExclusion('o2.source', excluded);
  const latestRows = db
    .prepare(
      `SELECT o.*, c.name AS concept_name, c.unit AS concept_unit
       FROM observations o
       LEFT JOIN concepts c ON c.id = o.concept_id
       WHERE o.superseded = 0${latestOuterExcluded.sql}
         AND o.id = (
           SELECT o2.id
           FROM observations o2
           WHERE o2.concept_id = o.concept_id AND o2.superseded = 0${latestInnerExcluded.sql}
           ORDER BY o2.ts DESC, o2.id DESC
           LIMIT 1
         )
       ORDER BY o.ts DESC, o.id DESC
       LIMIT 200`,
    )
    .all(...latestOuterExcluded.params, ...latestInnerExcluded.params) as unknown as ObservationViewRow[];

  const observationSourceRows = db
    .prepare(
      `SELECT source, COUNT(*) AS count
       FROM observations
       WHERE superseded = 0${observationExcluded.sql}
       GROUP BY source
       ORDER BY count DESC, source`,
    )
    .all(...observationExcluded.params) as unknown as Array<{ source: string; count: number | bigint }>;

  const observationRangeRow = db
    .prepare(
      `SELECT MIN(ts) AS first_ts, MAX(ts) AS last_ts
       FROM observations WHERE superseded = 0${observationExcluded.sql}`,
    )
    .get(...observationExcluded.params) as
    | { first_ts?: number | bigint | null; last_ts?: number | bigint | null }
    | undefined;

  const trendObservationExcluded = sourceExclusion('o.source', excluded);
  const trendConcepts = db
    .prepare(
      `SELECT o.concept_id AS id, COALESCE(c.name, o.concept_id) AS name,
              COALESCE(c.unit, '') AS unit, COALESCE(c.agg, 'mean') AS agg,
              COUNT(*) AS count
       FROM observations o
       LEFT JOIN concepts c ON c.id = o.concept_id
       WHERE o.superseded = 0${trendObservationExcluded.sql}
       GROUP BY o.concept_id
       ORDER BY count DESC, o.concept_id
       LIMIT 16`,
    )
    .all(...trendObservationExcluded.params) as unknown as Array<{
    id: string;
    name: string;
    unit: string;
    agg: string;
    count: number | bigint;
  }>;

  let databaseExists = false;
  let databaseSize: number | null = null;
  try {
    const stat = statSync(config.databasePath);
    databaseExists = stat.isFile();
    databaseSize = databaseExists ? stat.size : null;
  } catch {
    // database directory may not exist yet in a dry-run environment
  }

  const lastSnapshotMode = lastSync?.mode ?? lastBatch?.meta?.mode ?? null;
  const firstTs = observationRangeRow?.first_ts;
  const lastTs = observationRangeRow?.last_ts;
  const observationRange =
    firstTs !== null && firstTs !== undefined && lastTs !== null && lastTs !== undefined
      ? { firstTs: toNumber(firstTs), lastTs: toNumber(lastTs) }
      : null;

  return {
    ok: true,
    plugin: 'dsh-angelica',
    version: pluginVersion,
    apiVersion,
    schemaVersion,
    timezone: config.timezone,
    profile: {
      id: profile.id,
      displayName: profile.displayName,
      sex: profile.sex,
      birthDate: profile.birthDate,
      bloodType: profile.bloodType,
    },
    watchPollSeconds: config.watchPollSeconds,
    pollingEnabled: readPollingSetting(db),
    writeToolsEnabled: readWriteToolsSetting(db),
    database: {
      path: config.databasePath,
      exists: databaseExists,
      sizeBytes: databaseSize,
    },
    counts: {
      conceptsActive: toNumber(conceptRow?.active),
      conceptsPending: toNumber(conceptRow?.pending),
      conceptsRetired: toNumber(conceptRow?.retired),
      observations: toNumber(observationsRow?.n),
      observedFeatures: toNumber(observedFeaturesRow?.n),
      sources: toNumber(sourcesRow?.n),
      importBatches: toNumber(batchesRow?.n),
    },
    conceptsByDomain: conceptsByDomain.map((row) => ({
      domain: row.domain,
      count: toNumber(row.count),
    })),
    lastBatch,
    lastSync,
    cursor,
    recentObservations: recentRows.map(mapObservationRow),
    latestObservations: latestRows.map(mapObservationRow),
    observationSources: observationSourceRows.map((row) => ({
      source: row.source,
      count: toNumber(row.count),
    })),
    observationRange,
    trendConcepts: trendConcepts.map((row) => ({
      id: row.id,
      name: row.name,
      unit: row.unit,
      agg: row.agg,
      count: toNumber(row.count),
    })),
    docker: {
      cliAvailable: existsSync(config.dockerExe),
      lastSnapshotMode,
    },
  };
}

export function buildAngelicaTrend(
  db: DatabaseSync,
  config: ResolvedConfig,
  conceptId: string,
  days: number,
  apiVersion: number,
  source?: string,
  excludeSources: readonly string[] = [],
): AngelicaTrend | null {
  const concept = getConcept(db, conceptId);
  if (!concept) return null;

  const cutoff = Math.floor(Date.now() / 1000) - Math.max(1, Math.floor(days)) * 86400;
  const excluded = normalizeExcludeSources(excludeSources);
  const sourceFilter = source ? `AND o.source = ?` : '';
  const exclusionFilter = sourceExclusion('o.source', excluded);
  const params: Array<string | number> = [conceptId, cutoff];
  if (source) params.push(source);
  params.push(...exclusionFilter.params);
  const rawRows = db
    .prepare(
      `SELECT o.ts, o.value, o.source, COALESCE(s.source_priority, 0) AS source_priority
       FROM observations o
       LEFT JOIN sources s ON s.id = o.source
       WHERE o.concept_id = ? AND o.superseded = 0 AND o.value IS NOT NULL AND o.ts >= ?
         ${sourceFilter}${exclusionFilter.sql}
       ORDER BY o.ts ASC`,
    )
    .all(...params) as unknown as Array<{
    ts: number | bigint;
    value: number | bigint;
    source: string;
    source_priority: number | bigint;
  }>;

  const priorities = new Map<string, number>();
  const rows = rawRows.map((row) => {
    priorities.set(row.source, toNumber(row.source_priority));
    return { ts: toNumber(row.ts), value: toNumber(row.value), source: row.source };
  });

  const selectedDays = selectHighestPrioritySourcePerDay(rows, priorities, config.timezone);
  const points: AngelicaTrendPoint[] = selectedDays.map((day) => {
    let sum = 0;
    let lastValue = 0;
    let lastTs = -Infinity;
    for (const row of day.rows) {
      sum += row.value;
      if (row.ts >= lastTs) {
        lastValue = row.value;
        lastTs = row.ts;
      }
    }
    let value: number;
    if (concept.agg === 'sum') value = sum;
    else if (concept.agg === 'last') value = lastValue;
    else value = sum / day.rows.length;
    return { day: day.day, source: day.source, value, n: day.rows.length };
  });

  return {
    ok: true,
    apiVersion,
    conceptId,
    conceptName: concept.name,
    unit: concept.unit,
    agg: concept.agg,
    days,
    points,
  };
}
