import type { DatabaseSync } from 'node:sqlite';
import {
  getSchemaVersion,
  insertObservation,
  nowIso,
  tableCounts,
  type NewObservation,
  type TableCounts,
} from '../db.js';
import { localDay } from '../source-merge.js';
import { BUSINESS_CONCEPTS } from './concepts.js';

/**
 * One-way, idempotent migration of the sealed Health Trail database (RFC-002).
 *
 * The caller owns the target connection and schema v3 or newer. This function opens its
 * own target transaction, writes business rows and legacy_links, and reports
 * what it classified. The legacy database is only read.
 */

export const LEGACY_SOURCE = 'health.db';
export const DEFAULT_MAPPING_VERSION = 'rfc002-v1';

const SESSION_METRIC_TYPES = new Set([
  '运动时长',
  '运动消耗',
  '运动平均心率',
  '运动最大心率',
  '训练效果',
  '单次训练负荷',
  '恢复时间',
]);

const FIXED_TARGET_CONCEPTS: Record<string, string> = {
  体重: 'body_mass',
  血氧: 'blood_oxygen',
  身高: 'height',
  步数: 'steps',
  睡眠时长: 'sleep_asleep',
  中高强度时长: 'exercise_time',
  压力: 'stress_score',
  活力: 'vitality_score',
  活动消耗: 'active_energy',
  站立次数: 'stand_count',
  运动距离: 'distance',
  浅睡时长: 'sleep_core',
  深睡时长: 'sleep_deep',
  睡眠分数: 'sleep_score',
  单次训练负荷: 'session_training_load',
  恢复时间: 'recovery_hours',
  训练效果: 'training_effect_score',
  运动平均心率: 'workout_heart_rate_avg',
  运动最大心率: 'workout_heart_rate_max',
  训练负荷: 'daily_training_load',
  运动次数: 'workout_count',
  体脂率: 'body_fat_percentage',
  骨骼肌量: 'skeletal_muscle_mass',
  内脏脂肪: 'visceral_fat_level',
  步行距离: 'distance',
  爬楼层数: 'flights_climbed',
  活动能量: 'active_energy',
  静息能量: 'resting_energy',
  步行速度: 'walking_speed',
  步长: 'walking_step_length',
  步行不对称度: 'walking_asymmetry',
  双支撑时间: 'walking_double_support',
  跑步时长: 'workout_running_duration',
  跑步距离: 'workout_running_distance',
  跑步消耗: 'workout_running_energy',
  日平均心率: 'heart_rate',
  运动心率: 'workout_heart_rate_avg',
};

const DAILY_CONTEXT_PATTERN = /(?:日汇总|当日汇总|每日总量|日均|夜间|每夜|晨起静息)/;

interface LegacyMetricRow {
  id: number;
  measured_at: string;
  metric_type: string;
  value: number | null;
  value2: number | null;
  unit: string | null;
  context: string | null;
  notes: string | null;
}

interface LegacyFoodRow {
  id: number;
  name: string;
  alias: string | null;
  brand: string | null;
  category: string | null;
  energy_kcal: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carb_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  serving_g: number | null;
  serving_desc: string | null;
  source: string | null;
  confidence: string | null;
  notes: string | null;
}

interface LegacyDietRow {
  id: number;
  eaten_at: string;
  meal: string;
  food_id: number | null;
  food_name: string;
  grams: number | null;
  energy_kcal: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carb_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  notes: string | null;
}

interface LegacyPlanRow {
  id: number;
  date: string;
  title: string;
  content: string | null;
  planned_minutes: number | null;
  status: string | null;
  notes: string | null;
}

interface MappedMetric {
  conceptId: string;
  value: number | null;
  linkKey: string;
}

interface MappedMetricRow {
  row: LegacyMetricRow;
  ts: number;
  source: string;
  outputs: MappedMetric[];
  sessionKey: string | null;
}

interface LegacyLinkRow {
  legacyKey: string;
  legacyTable: string;
  entityType: string;
  entityId: number;
}

interface LegacyTableCount {
  table: string;
  rows: number;
  disposition: string;
}

interface BatchResult {
  id: number;
  key: string;
  source: string;
  component: string;
  sourceRows: number;
  reused: boolean;
}

interface MetricStat {
  sourceRows: number;
  importedRows: number;
  importedObservations: number;
  duplicateExisting: number;
  duplicateSameSource: number;
}

interface MigrationValidation {
  name: string;
  expected: string | number | boolean;
  actual: string | number | boolean;
  ok: boolean;
}

export interface LegacyHealthMigrationOptions {
  legacySource?: string;
  legacyDbLabel: string;
  legacySha256?: string | null;
  mappingVersion?: string;
  sourceTimezone: string;
  targetTimezone: string;
  /** Default true. The CLI dry-run runs on a temp copy and passes false. */
  requireValid?: boolean;
}

export interface MigrationReport {
  ok: boolean;
  mappingVersion: string;
  legacySource: string;
  legacyDb: string;
  legacySha256: string | null;
  sourceTimezone: string;
  targetTimezone: string;
  startedAt: string;
  finishedAt: string;
  batches: BatchResult[];
  countsBefore: TableCounts;
  countsAfter: TableCounts;
  foods: { sourceRows: number; imported: number; duplicates: number };
  diet: {
    sourceRows: number;
    groups: number;
    importedEntries: number;
    importedItems: number;
    duplicateRecords: number;
  };
  trainingPlan: {
    sourceRows: number;
    importedPlans: number;
    importedItems: number;
    duplicateRows: number;
  };
  manualTraining: {
    sourceRows: number;
    importedSessions: number;
    importedDurationObservations: number;
    duplicateRows: number;
  };
  metrics: {
    sourceRows: number;
    importedRows: number;
    importedObservations: number;
    duplicateExisting: number;
    duplicateSameSource: number;
    unmappedRows: number;
    unmappedTypes: string[];
    bloodPressureExtraObservations: number;
    bySource: Record<string, MetricStat>;
    byType: Record<string, MetricStat>;
  };
  sessions: { importedXiaomi: number; importedManual: number; duplicate: number };
  legacyTables: LegacyTableCount[];
  legacyLinks: Record<string, number>;
  warnings: string[];
  validations: MigrationValidation[];
}

export class MigrationValidationError extends Error {
  readonly report: MigrationReport;

  constructor(report: MigrationReport) {
    super('legacy migration validation failed');
    this.name = 'MigrationValidationError';
    this.report = report;
  }
}

function numberValue(value: unknown): number {
  return Number(value ?? 0);
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function metricSource(row: LegacyMetricRow): string {
  const notes = row.notes ?? '';
  if (notes.includes('hime2trail')) return 'apple_watch';
  if (notes.includes('小米')) return 'xiaomi';
  return 'manual';
}

function workoutTypeForContext(context: string | null): string {
  if (!context) return 'other';
  if (context.startsWith('力量训练')) return 'strength';
  if (context.startsWith('户外徒步')) return 'hiking';
  if (context.startsWith('室内跑步') || context.startsWith('跑步')) return 'running';
  if (context.startsWith('自由训练')) return 'other';
  return 'other';
}

function mapMetricTargets(row: LegacyMetricRow): Array<{ conceptId: string; value: number | null }> {
  if (row.metric_type === '血压') {
    const outputs: Array<{ conceptId: string; value: number | null }> = [
      { conceptId: 'blood_pressure_systolic', value: row.value },
    ];
    if (row.value2 !== null) {
      outputs.push({ conceptId: 'blood_pressure_diastolic', value: row.value2 });
    }
    return outputs;
  }

  if (row.metric_type === '心率') {
    const resting = (row.context ?? '').includes('晨起静息');
    return [{ conceptId: resting ? 'resting_heart_rate' : 'heart_rate', value: row.value }];
  }

  if (row.metric_type === '运动时长') {
    return [
      {
        conceptId: `workout_${workoutTypeForContext(row.context)}_duration`,
        value: row.value,
      },
    ];
  }

  if (row.metric_type === '运动消耗') {
    return [
      {
        conceptId: `workout_${workoutTypeForContext(row.context)}_energy`,
        value: row.value,
      },
    ];
  }

  const target = FIXED_TARGET_CONCEPTS[row.metric_type];
  if (!target) {
    throw new Error(`unmapped legacy metric_type: ${row.metric_type}`);
  }

  let value = row.value;
  if (value !== null) {
    if (row.metric_type === '睡眠时长') value *= 60;
    if (row.metric_type === '运动距离') value /= 1000;
  }
  return [{ conceptId: target, value }];
}

function isDailyContext(context: string | null): boolean {
  return context !== null && DAILY_CONTEXT_PATTERN.test(context);
}

function metricGranularity(
  row: LegacyMetricRow,
  source: string,
  sessionKey: string | null,
): string {
  if (sessionKey !== null && source === 'xiaomi') return 'event';
  if (row.metric_type === '运动心率') return 'hourly';
  if (SESSION_METRIC_TYPES.has(row.metric_type)) return 'event';
  if (isDailyContext(row.context)) return 'daily';
  return 'event';
}

const dateTimePattern = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const zonedFormatters = new Map<string, Intl.DateTimeFormat>();

function zonedParts(epochMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  let formatter = zonedFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    zonedFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(new Date(epochMs));
  const value = (type: string): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

function timeZoneOffsetMs(epochMs: number, timeZone: string): number {
  const parts = zonedParts(epochMs, timeZone);
  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    epochMs
  );
}

/** Interpret a naive legacy timestamp in its source timezone. */
export function legacyLocalToEpochSeconds(value: string, timeZone: string): number {
  const match = dateTimePattern.exec(value.trim());
  if (!match) throw new Error(`unsupported legacy timestamp: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4] ?? 0);
  const minute = Number(match[5] ?? 0);
  const second = Number(match[6] ?? 0);
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  let offset = timeZoneOffsetMs(guess, timeZone);
  let epoch = guess - offset;
  const corrected = timeZoneOffsetMs(epoch, timeZone);
  if (corrected !== offset) {
    offset = corrected;
    epoch = guess - offset;
  }
  return Math.floor(epoch / 1000);
}

function readLegacyTables(legacyDb: DatabaseSync): LegacyTableCount[] {
  const names = legacyDb
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as unknown as Array<{ name: string }>;
  const dispositions: Record<string, string> = {
    foods: 'migrated to foods',
    diet_records: 'migrated to diet_entries + diet_entry_items',
    training_plans: 'split: ids 2-8 AI plan; ids 9-10 manual sessions',
    metrics: 'migrated to observations + 33 xiaomi sessions',
    metric_kinds: 'mapping/unit dictionary only; not migrated',
  };
  return names.map(({ name }) => {
    const escaped = name.replaceAll('"', '""');
    const row = legacyDb.prepare(`SELECT COUNT(*) AS n FROM "${escaped}"`).get() as
      | { n?: number | bigint }
      | undefined;
    return {
      table: name,
      rows: numberValue(row?.n),
      disposition: dispositions[name] ?? 'not migrated (out of RFC-002 scope)',
    };
  });
}

function planStatusLabel(status: string | null): string {
  if (status === '已完成') return 'completed';
  if (status === '待练') return 'planned';
  return 'planned';
}

/**
 * Run the migration against a target database that is already at schema v3 or newer.
 * The function is atomic from the caller's perspective: a failed validation
 * rolls back every row it wrote.
 */
export function migrateLegacyHealth(
  targetDb: DatabaseSync,
  legacyDb: DatabaseSync,
  options: LegacyHealthMigrationOptions,
): MigrationReport {
  const legacySource = options.legacySource ?? LEGACY_SOURCE;
  const mappingVersion = options.mappingVersion ?? DEFAULT_MAPPING_VERSION;
  const requireValid = options.requireValid ?? true;
  const startedAt = nowIso();
  const importTime = startedAt;
  const warnings: string[] = [];

  if (getSchemaVersion(targetDb) < 3) {
    throw new Error('target database must be at schema v3 or newer before migration');
  }

  const countsBefore = tableCounts(targetDb);
  const legacyTables = readLegacyTables(legacyDb);

  const foodRows = legacyDb
    .prepare(
      `SELECT id, name, alias, brand, category, energy_kcal, protein_g, fat_g, carb_g,
              fiber_g, sugar_g, sodium_mg, serving_g, serving_desc, source, confidence, notes
       FROM foods ORDER BY id`,
    )
    .all() as unknown as LegacyFoodRow[];

  const dietRows = legacyDb
    .prepare(
      `SELECT id, eaten_at, meal, food_id, food_name, grams, energy_kcal, protein_g, fat_g,
              carb_g, fiber_g, sodium_mg, notes
       FROM diet_records ORDER BY id`,
    )
    .all() as unknown as LegacyDietRow[];

  const planRows = legacyDb
    .prepare(
      `SELECT id, date, title, content, planned_minutes, status, notes
       FROM training_plans ORDER BY id`,
    )
    .all() as unknown as LegacyPlanRow[];

  const metricRows = legacyDb
    .prepare(
      `SELECT id, measured_at, metric_type, value, value2, unit, context, notes
       FROM metrics ORDER BY id`,
    )
    .all() as unknown as LegacyMetricRow[];

  const knownConceptIds = new Set(
    (
      targetDb.prepare('SELECT id FROM concepts').all() as unknown as Array<{ id: string }>
    ).map((row) => row.id),
  );

  const mappedMetrics: MappedMetricRow[] = [];
  const unmappedTypes = new Set<string>();
  for (const row of metricRows) {
    const source = metricSource(row);
    let mappedTargets: Array<{ conceptId: string; value: number | null }>;
    try {
      mappedTargets = mapMetricTargets(row);
    } catch (error) {
      unmappedTypes.add(row.metric_type);
      warnings.push((error as Error).message);
      continue;
    }
    for (const entry of mappedTargets) {
      if (!knownConceptIds.has(entry.conceptId)) {
        throw new Error(`missing target concept: ${entry.conceptId} (legacy metric id ${row.id})`);
      }
    }
    const ts = legacyLocalToEpochSeconds(row.measured_at, options.sourceTimezone);
    const sessionKey =
      source === 'xiaomi' && SESSION_METRIC_TYPES.has(row.metric_type) && row.context
        ? `${row.measured_at}|${row.context}`
        : null;
    mappedMetrics.push({
      row,
      ts,
      source,
      sessionKey,
      outputs: mappedTargets.map((entry) => ({
        conceptId: entry.conceptId,
        value: entry.value,
        linkKey: `${row.id}${entry.conceptId === 'blood_pressure_systolic' ? '#systolic' : entry.conceptId === 'blood_pressure_diastolic' ? '#diastolic' : ''}`,
      })),
    });
  }
  if (unmappedTypes.size > 0) {
    throw new Error(
      `unmapped legacy metric types: ${[...unmappedTypes].sort().join(', ')}; no migration was attempted`,
    );
  }

  const aiPlanRows = planRows.filter((row) => row.id >= 2 && row.id <= 8);
  const manualPlanRows = planRows.filter((row) => row.id === 9 || row.id === 10);
  const unexpectedPlanRows = planRows.filter((row) => row.id < 2 || row.id > 10);
  if (unexpectedPlanRows.length > 0) {
    warnings.push(
      `unexpected training_plans ids left unmigrated: ${unexpectedPlanRows
        .map((row) => row.id)
        .join(', ')}`,
    );
  }

  const dietGroups = new Map<string, LegacyDietRow[]>();
  for (const row of dietRows) {
    const key = `${row.eaten_at}|${row.meal}`;
    const group = dietGroups.get(key);
    if (group) group.push(row);
    else dietGroups.set(key, [row]);
  }
  const sortedDietGroups = [...dietGroups.entries()].sort(
    (a, b) => Math.min(...a[1].map((row) => row.id)) - Math.min(...b[1].map((row) => row.id)),
  );

  const xiaomiSessionGroups = new Map<
    string,
    { key: string; rows: MappedMetricRow[]; ts: number; context: string }
  >();
  for (const mapped of mappedMetrics) {
    if (mapped.sessionKey === null) continue;
    const group = xiaomiSessionGroups.get(mapped.sessionKey);
    if (group) {
      group.rows.push(mapped);
    } else {
      xiaomiSessionGroups.set(mapped.sessionKey, {
        key: mapped.sessionKey,
        rows: [mapped],
        ts: mapped.ts,
        context: mapped.row.context ?? '',
      });
    }
  }

  const metricSourceCount = new Map<string, number>();
  for (const mapped of mappedMetrics) {
    metricSourceCount.set(mapped.source, (metricSourceCount.get(mapped.source) ?? 0) + 1);
  }

  const linkMap = new Map<string, LegacyLinkRow>();
  const linkKey = (legacyTable: string, legacyKey: string): string =>
    `${legacyTable}\u0000${legacyKey}`;
  const loadedLinks = targetDb
    .prepare(
      `SELECT legacy_table, legacy_key, entity_type, entity_id
       FROM legacy_links WHERE legacy_source = ?`,
    )
    .all(legacySource) as unknown as Array<{
    legacy_table: string;
    legacy_key: string;
    entity_type: string;
    entity_id: number | bigint;
  }>;
  for (const row of loadedLinks) {
    linkMap.set(linkKey(row.legacy_table, row.legacy_key), {
      legacyKey: row.legacy_key,
      legacyTable: row.legacy_table,
      entityType: row.entity_type,
      entityId: numberValue(row.entity_id),
    });
  }

  const getLink = (legacyTable: string, legacyKey: string): LegacyLinkRow | undefined =>
    linkMap.get(linkKey(legacyTable, legacyKey));

  const addLink = (
    legacyTable: string,
    legacyKey: string,
    entityType: string,
    entityId: number,
    batchId: number | null,
  ): void => {
    const lookup = linkKey(legacyTable, legacyKey);
    const existing = linkMap.get(lookup);
    if (existing) {
      if (existing.entityType !== entityType || existing.entityId !== entityId) {
        throw new Error(
          `legacy link conflict for ${legacyTable}/${legacyKey}: ${existing.entityType}#${existing.entityId}`,
        );
      }
      return;
    }
    targetDb
      .prepare(
        `INSERT INTO legacy_links
           (legacy_source, legacy_table, legacy_key, entity_type, entity_id, import_batch_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(legacySource, legacyTable, legacyKey, entityType, entityId, batchId, importTime);
    linkMap.set(lookup, { legacyKey, legacyTable, entityType, entityId });
  };

  const batches: BatchResult[] = [];
  const ensureBatch = (input: {
    key: string;
    source: string;
    component: string;
    legacyTable: string;
    sourceRows: number;
  }): BatchResult => {
    const meta = {
      batchKey: `${mappingVersion}:${input.component}:${input.source}:${input.legacyTable}`,
      component: input.component,
      legacyDb: options.legacyDbLabel,
      legacySha256: options.legacySha256 ?? null,
      legacyTable: input.legacyTable,
      sourceTimezone: options.sourceTimezone,
      mappingVersion,
      sourceRows: input.sourceRows,
    };
    const existingRows = targetDb
      .prepare('SELECT id, meta FROM import_batches WHERE source = ? ORDER BY id')
      .all(input.source) as unknown as Array<{ id: number | bigint; meta: string | null }>;
    for (const existing of existingRows) {
      if (!existing.meta) continue;
      try {
        const parsed = JSON.parse(existing.meta) as { batchKey?: string };
        if (parsed.batchKey === meta.batchKey) {
          return {
            id: numberValue(existing.id),
            key: meta.batchKey,
            source: input.source,
            component: input.component,
            sourceRows: input.sourceRows,
            reused: true,
          };
        }
      } catch {
        // ignore malformed historical batch metadata
      }
    }
    const result = targetDb
      .prepare('INSERT INTO import_batches (source, started_at, meta) VALUES (?, ?, ?)')
      .run(input.source, importTime, JSON.stringify(meta));
    return {
      id: Number(result.lastInsertRowid),
      key: meta.batchKey,
      source: input.source,
      component: input.component,
      sourceRows: input.sourceRows,
      reused: false,
    };
  };

  targetDb.exec('BEGIN IMMEDIATE');
  let committed = false;
  try {
    const foodsBatch = ensureBatch({
      key: 'foods',
      source: 'import_csv',
      component: 'foods',
      legacyTable: 'foods',
      sourceRows: foodRows.length,
    });
  const dietBatch = ensureBatch({
    key: 'diet',
    source: 'manual',
    component: 'diet_records',
    legacyTable: 'diet_records',
    sourceRows: dietRows.length,
  });
  const aiPlanBatch = ensureBatch({
    key: 'ai_plan',
    source: 'agent',
    component: 'training_plan',
    legacyTable: 'training_plans',
    sourceRows: aiPlanRows.length,
  });
  const manualTrainingBatch = ensureBatch({
    key: 'manual_training',
    source: 'manual',
    component: 'manual_training',
    legacyTable: 'training_plans',
    sourceRows: manualPlanRows.length,
  });
  const metricBatches: Record<string, BatchResult> = {};
  for (const source of ['xiaomi', 'apple_watch', 'manual']) {
    metricBatches[source] = ensureBatch({
      key: `metrics_${source}`,
      source,
      component: 'metrics',
      legacyTable: 'metrics',
      sourceRows: metricSourceCount.get(source) ?? 0,
    });
  }
  batches.push(
    foodsBatch,
    dietBatch,
    aiPlanBatch,
    manualTrainingBatch,
    metricBatches.xiaomi,
    metricBatches.apple_watch,
    metricBatches.manual,
  );

  const report: MigrationReport = {
    ok: false,
    mappingVersion,
    legacySource,
    legacyDb: options.legacyDbLabel,
    legacySha256: options.legacySha256 ?? null,
    sourceTimezone: options.sourceTimezone,
    targetTimezone: options.targetTimezone,
    startedAt,
    finishedAt: startedAt,
    batches,
    countsBefore,
    countsAfter: countsBefore,
    foods: { sourceRows: foodRows.length, imported: 0, duplicates: 0 },
    diet: {
      sourceRows: dietRows.length,
      groups: sortedDietGroups.length,
      importedEntries: 0,
      importedItems: 0,
      duplicateRecords: 0,
    },
    trainingPlan: {
      sourceRows: aiPlanRows.length,
      importedPlans: 0,
      importedItems: 0,
      duplicateRows: 0,
    },
    manualTraining: {
      sourceRows: manualPlanRows.length,
      importedSessions: 0,
      importedDurationObservations: 0,
      duplicateRows: 0,
    },
    metrics: {
      sourceRows: mappedMetrics.length,
      importedRows: 0,
      importedObservations: 0,
      duplicateExisting: 0,
      duplicateSameSource: 0,
      unmappedRows: 0,
      unmappedTypes: [],
      bloodPressureExtraObservations: 0,
      bySource: {},
      byType: {},
    },
    sessions: { importedXiaomi: 0, importedManual: 0, duplicate: 0 },
    legacyTables,
    legacyLinks: {},
    warnings,
    validations: [],
  };

  const perSourceStats = (source: string): MetricStat => {
    let stat = report.metrics.bySource[source];
    if (!stat) {
      stat = {
        sourceRows: 0,
        importedRows: 0,
        importedObservations: 0,
        duplicateExisting: 0,
        duplicateSameSource: 0,
      };
      report.metrics.bySource[source] = stat;
    }
    return stat;
  };
  const perTypeStats = (metricType: string): MetricStat => {
    let stat = report.metrics.byType[metricType];
    if (!stat) {
      stat = {
        sourceRows: 0,
        importedRows: 0,
        importedObservations: 0,
        duplicateExisting: 0,
        duplicateSameSource: 0,
      };
      report.metrics.byType[metricType] = stat;
    }
    return stat;
  };
  for (const mapped of mappedMetrics) {
    const sourceStat = perSourceStats(mapped.source);
    const typeStat = perTypeStats(mapped.row.metric_type);
    sourceStat.sourceRows += 1;
    typeStat.sourceRows += 1;
  }

    const foodIdByLegacyId = new Map<number, number>();
    const insertFood = targetDb.prepare(
      `INSERT INTO foods
         (name, alias, brand, category, energy_kcal, protein_g, fat_g, carb_g, fiber_g, sugar_g,
          sodium_mg, serving_g, serving_desc, source, confidence, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const row of foodRows) {
      const existing = getLink('foods', String(row.id));
      if (existing) {
        report.foods.duplicates += 1;
        foodIdByLegacyId.set(row.id, existing.entityId);
        continue;
      }
      const result = insertFood.run(
        row.name,
        row.alias,
        row.brand,
        row.category,
        numberOrNull(row.energy_kcal),
        numberOrNull(row.protein_g),
        numberOrNull(row.fat_g),
        numberOrNull(row.carb_g),
        numberOrNull(row.fiber_g),
        numberOrNull(row.sugar_g),
        numberOrNull(row.sodium_mg),
        numberOrNull(row.serving_g),
        row.serving_desc,
        row.source,
        row.confidence,
        row.notes,
        importTime,
        importTime,
      );
      const id = Number(result.lastInsertRowid);
      addLink('foods', String(row.id), 'food', id, foodsBatch.id);
      foodIdByLegacyId.set(row.id, id);
      report.foods.imported += 1;
    }
    // Rebuild the lookup from links for reruns that skip food inserts.
    for (const row of foodRows) {
      if (!foodIdByLegacyId.has(row.id)) {
        const existing = getLink('foods', String(row.id));
        if (existing) foodIdByLegacyId.set(row.id, existing.entityId);
      }
    }

    const insertDietEntry = targetDb.prepare(
      `INSERT INTO diet_entries (eaten_at, meal, notes, source, batch_id, created_at, updated_at)
       VALUES (?, ?, ?, 'manual', ?, ?, ?)`,
    );
    const insertDietItem = targetDb.prepare(
      `INSERT INTO diet_entry_items
         (entry_id, sort_order, food_id, food_name, grams, energy_kcal, protein_g, fat_g, carb_g,
          fiber_g, sodium_mg, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const [groupKey, groupRows] of sortedDietGroups) {
      const ids = groupRows.map((row) => row.id);
      const groupLinkKey = `meal:${groupKey}`;
      const entryLink = getLink('diet_records', groupLinkKey);
      const itemLinks = ids.map((id) => getLink('diet_records', String(id)));
      const allLinked = entryLink !== undefined && itemLinks.every((link) => link !== undefined);
      const anyLinked = entryLink !== undefined || itemLinks.some((link) => link !== undefined);
      if (allLinked) {
        report.diet.duplicateRecords += groupRows.length;
        continue;
      }
      if (anyLinked) {
        throw new Error(`partial legacy link group for diet ${groupKey}`);
      }
      const first = groupRows[0];
      const entryResult = insertDietEntry.run(
        legacyLocalToEpochSeconds(first.eaten_at, options.sourceTimezone),
        first.meal,
        null,
        dietBatch.id,
        importTime,
        importTime,
      );
      const entryId = Number(entryResult.lastInsertRowid);
      addLink('diet_records', groupLinkKey, 'diet_entry', entryId, dietBatch.id);
      report.diet.importedEntries += 1;
      for (let index = 0; index < groupRows.length; index += 1) {
        const row = groupRows[index];
        let mappedFoodId: number | null = null;
        if (row.food_id !== null) {
          const foodLink = getLink('foods', String(row.food_id));
          if (!foodLink) {
            throw new Error(`diet_records id ${row.id} references unmigrated food id ${row.food_id}`);
          }
          mappedFoodId = foodLink.entityId;
        }
        const itemResult = insertDietItem.run(
          entryId,
          index,
          mappedFoodId,
          row.food_name,
          numberOrNull(row.grams),
          numberOrNull(row.energy_kcal),
          numberOrNull(row.protein_g),
          numberOrNull(row.fat_g),
          numberOrNull(row.carb_g),
          numberOrNull(row.fiber_g),
          numberOrNull(row.sodium_mg),
          row.notes,
        );
        const itemId = Number(itemResult.lastInsertRowid);
        addLink('diet_records', String(row.id), 'diet_entry_item', itemId, dietBatch.id);
        report.diet.importedItems += 1;
      }
    }

    const planAnchorKey = `plan:${aiPlanRows[0]?.id ?? 0}-${aiPlanRows[aiPlanRows.length - 1]?.id ?? 0}`;
    const planLinkExists = getLink('training_plans', planAnchorKey) !== undefined;
    const planItemLinks = aiPlanRows.map((row) => getLink('training_plans', String(row.id)));
    const allPlanLinked =
      planLinkExists && planItemLinks.every((link) => link !== undefined);
    const anyPlanLinked =
      planLinkExists || planItemLinks.some((link) => link !== undefined);
    if (aiPlanRows.length > 0) {
      if (allPlanLinked) {
        report.trainingPlan.duplicateRows += aiPlanRows.length;
      } else if (anyPlanLinked) {
        throw new Error('partial legacy link group for AI training plan');
      } else {
        const startDay = aiPlanRows[0].date;
        const endDay = aiPlanRows[aiPlanRows.length - 1].date;
        const planResult = targetDb
          .prepare(
            `INSERT INTO training_plans
               (title, start_day, end_day, notes, source, batch_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'agent', ?, ?, ?)`,
          )
          .run(
            `AI 训练计划（${startDay} 至 ${endDay}）`,
            startDay,
            endDay,
            '由旧健康足迹 AI 计划合并迁移；每日计划内容和营养目标保留在计划项中。',
            aiPlanBatch.id,
            importTime,
            importTime,
          );
        const planId = Number(planResult.lastInsertRowid);
        addLink('training_plans', planAnchorKey, 'training_plan', planId, aiPlanBatch.id);
        report.trainingPlan.importedPlans += 1;
        const insertPlanItem = targetDb.prepare(
          `INSERT INTO training_plan_items
             (plan_id, day, title, content, planned_minutes, status, sort_order, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (let index = 0; index < aiPlanRows.length; index += 1) {
          const row = aiPlanRows[index];
          const itemResult = insertPlanItem.run(
            planId,
            row.date,
            row.title,
            row.content,
            numberOrNull(row.planned_minutes),
            planStatusLabel(row.status),
            index,
            row.notes,
          );
          addLink(
            'training_plans',
            String(row.id),
            'training_plan_item',
            Number(itemResult.lastInsertRowid),
            aiPlanBatch.id,
          );
          report.trainingPlan.importedItems += 1;
        }
      }
    }

    for (const row of manualPlanRows) {
      const sessionKey = String(row.id);
      const sessionLink = getLink('training_plans', sessionKey);
      const durationKey = `${row.id}#duration`;
      const durationLink = getLink('training_plans', durationKey);
      const needsDuration = row.planned_minutes !== null;
      if (sessionLink && (!needsDuration || durationLink)) {
        report.manualTraining.duplicateRows += 1;
        continue;
      }
      if (sessionLink || durationLink) {
        throw new Error(`partial legacy link group for manual training_plans id ${row.id}`);
      }
      const notesParts: string[] = [];
      if (row.content) notesParts.push(`实测内容：\n${row.content}`);
      if (row.notes) notesParts.push(`原记录备注：${row.notes}`);
      const sessionResult = targetDb
        .prepare(
          `INSERT INTO workout_sessions
             (performed_on, started_at, title, session_type, notes, source, batch_id, created_at, updated_at)
           VALUES (?, NULL, ?, ?, ?, 'manual', ?, ?, ?)`,
        )
        .run(
          row.date,
          row.title,
          'strength',
          notesParts.length > 0 ? notesParts.join('\n\n') : null,
          manualTrainingBatch.id,
          importTime,
          importTime,
        );
      const sessionId = Number(sessionResult.lastInsertRowid);
      addLink('training_plans', sessionKey, 'workout_session', sessionId, manualTrainingBatch.id);
      report.manualTraining.importedSessions += 1;
      if (needsDuration) {
        const durationInput: NewObservation = {
          concept_id: 'workout_strength_duration',
          ts: legacyLocalToEpochSeconds(row.date, options.sourceTimezone),
          value: numberOrNull(row.planned_minutes),
          unit_recorded: '分钟',
          granularity: 'daily',
          source: 'manual',
          batch_id: manualTrainingBatch.id,
          context: `旧健康足迹训练记录（training_plans.id=${row.id}）`,
          notes: null,
          ref_type: 'workout_session',
          ref_id: sessionId,
        };
        const inserted = insertObservation(targetDb, durationInput);
        addLink(
          'training_plans',
          durationKey,
          'observation',
          inserted.id,
          manualTrainingBatch.id,
        );
        report.manualTraining.importedDurationObservations += 1;
      }
    }

    const sessionIds = new Map<string, number>();
    for (const group of [...xiaomiSessionGroups.values()].sort((a, b) =>
      a.ts === b.ts ? a.key.localeCompare(b.key) : a.ts - b.ts,
    )) {
      const key = `session:${group.key}`;
      const sessionLink = getLink('metrics', key);
      const observationLinks = group.rows.map((row) =>
        getLink('metrics', String(row.row.id)),
      );
      const allLinked = sessionLink !== undefined && observationLinks.every(Boolean);
      const anyLinked = sessionLink !== undefined || observationLinks.some(Boolean);
      if (allLinked) {
        sessionIds.set(group.key, sessionLink!.entityId);
        report.sessions.duplicate += 1;
        continue;
      }
      if (anyLinked) {
        throw new Error(`partial legacy link group for xiaomi session ${group.key}`);
      }
      const performedOn = localDay(group.ts, options.sourceTimezone);
      const sessionResult = targetDb
        .prepare(
          `INSERT INTO workout_sessions
             (performed_on, started_at, title, session_type, notes, source, batch_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, NULL, 'xiaomi', ?, ?, ?)`,
        )
        .run(
          performedOn,
          group.ts,
          group.context,
          workoutTypeForContext(group.context),
          metricBatches.xiaomi.id,
          importTime,
          importTime,
        );
      const sessionId = Number(sessionResult.lastInsertRowid);
      addLink('metrics', key, 'workout_session', sessionId, metricBatches.xiaomi.id);
      sessionIds.set(group.key, sessionId);
      report.sessions.importedXiaomi += 1;
    }

    const existingAppleKeys = new Set<string>();
    const existingAppleRows = targetDb
      .prepare(
        `SELECT concept_id, ts FROM observations
         WHERE source = 'apple_watch' AND superseded = 0`,
      )
      .all() as unknown as Array<{ concept_id: string; ts: number | bigint }>;
    for (const row of existingAppleRows) {
      existingAppleKeys.add(
        `${row.concept_id}|${localDay(numberValue(row.ts), options.targetTimezone)}`,
      );
    }

    for (const mapped of mappedMetrics) {
      const typeStats = perTypeStats(mapped.row.metric_type);
      const sourceStats = perSourceStats(mapped.source);
      const linkKeys = mapped.outputs.map((output) => output.linkKey);
      const links = linkKeys.map((key) => getLink('metrics', key));
      const existingCount = links.filter((link) => link !== undefined).length;
      if (existingCount === links.length) {
        report.metrics.duplicateExisting += 1;
        sourceStats.duplicateExisting += 1;
        typeStats.duplicateExisting += 1;
        continue;
      }
      if (existingCount > 0) {
        throw new Error(
          `partial legacy link group for metrics id ${mapped.row.id} (${existingCount}/${links.length})`,
        );
      }
      if (mapped.source === 'apple_watch') {
        const day = localDay(mapped.ts, options.targetTimezone);
        const duplicateSameSource = mapped.outputs.some((output) =>
          existingAppleKeys.has(`${output.conceptId}|${day}`),
        );
        if (duplicateSameSource) {
          report.metrics.duplicateSameSource += 1;
          sourceStats.duplicateSameSource += 1;
          typeStats.duplicateSameSource += 1;
          continue;
        }
      }

      const sessionId =
        mapped.sessionKey === null ? undefined : sessionIds.get(mapped.sessionKey);
      if (mapped.sessionKey !== null && sessionId === undefined) {
        throw new Error(
          `missing xiaomi workout session for metrics id ${mapped.row.id} (${mapped.sessionKey})`,
        );
      }
      const granularity = metricGranularity(mapped.row, mapped.source, mapped.sessionKey);
      for (let index = 0; index < mapped.outputs.length; index += 1) {
        const output = mapped.outputs[index];
        const input: NewObservation = {
          concept_id: output.conceptId,
          ts: mapped.ts,
          value: output.value,
          unit_recorded: mapped.row.unit,
          granularity,
          source: mapped.source,
          batch_id: metricBatches[mapped.source].id,
          context: mapped.row.context,
          notes: mapped.row.notes,
          ref_type: sessionId === undefined ? null : 'workout_session',
          ref_id: sessionId ?? null,
        };
        const inserted = insertObservation(targetDb, input);
        addLink('metrics', output.linkKey, 'observation', inserted.id, metricBatches[mapped.source].id);
      }
      report.metrics.importedRows += 1;
      report.metrics.importedObservations += mapped.outputs.length;
      if (mapped.outputs.length > 1) {
        report.metrics.bloodPressureExtraObservations += mapped.outputs.length - 1;
      }
      sourceStats.importedRows += 1;
      sourceStats.importedObservations += mapped.outputs.length;
      typeStats.importedRows += 1;
      typeStats.importedObservations += mapped.outputs.length;
    }

    report.countsAfter = tableCounts(targetDb);
    const legacyLinkRows = targetDb
      .prepare(
        `SELECT entity_type, COUNT(*) AS n FROM legacy_links
         WHERE legacy_source = ? GROUP BY entity_type ORDER BY entity_type`,
      )
      .all(legacySource) as unknown as Array<{ entity_type: string; n: number | bigint }>;
    report.legacyLinks = Object.fromEntries(
      legacyLinkRows.map((row) => [row.entity_type, numberValue(row.n)]),
    );

    const businessPlaceholders = BUSINESS_CONCEPTS.map(() => '?').join(', ');
    const businessActiveRow = targetDb
      .prepare(
        `SELECT COUNT(*) AS n FROM concepts
         WHERE status = 'active' AND id IN (${businessPlaceholders})`,
      )
      .get(...BUSINESS_CONCEPTS.map((concept) => concept.id)) as
      | { n?: number | bigint }
      | undefined;
    const metricsAccountedFor =
      report.metrics.importedRows +
      report.metrics.duplicateExisting +
      report.metrics.duplicateSameSource;

    const validationList: MigrationValidation[] = [
      {
        name: 'schema version',
        expected: 3,
        actual: getSchemaVersion(targetDb),
        ok: getSchemaVersion(targetDb) === 3,
      },
      {
        name: 'active business concepts',
        expected: BUSINESS_CONCEPTS.length,
        actual: numberValue(businessActiveRow?.n),
        ok: numberValue(businessActiveRow?.n) === BUSINESS_CONCEPTS.length,
      },
      {
        name: 'foods',
        expected: 6666,
        actual: report.countsAfter.foods,
        ok: report.countsAfter.foods === 6666,
      },
      {
        name: 'diet_entries',
        expected: 62,
        actual: report.countsAfter.diet_entries,
        ok: report.countsAfter.diet_entries === 62,
      },
      {
        name: 'diet_entry_items',
        expected: 176,
        actual: report.countsAfter.diet_entry_items,
        ok: report.countsAfter.diet_entry_items === 176,
      },
      {
        name: 'training_plans',
        expected: 1,
        actual: report.countsAfter.training_plans,
        ok: report.countsAfter.training_plans === 1,
      },
      {
        name: 'training_plan_items',
        expected: 7,
        actual: report.countsAfter.training_plan_items,
        ok: report.countsAfter.training_plan_items === 7,
      },
      {
        name: 'workout_sessions',
        expected: 35,
        actual: report.countsAfter.workout_sessions,
        ok: report.countsAfter.workout_sessions === 35,
      },
      {
        name: 'legacy metric rows accounted for',
        expected: metricRows.length,
        actual: metricsAccountedFor,
        ok: metricsAccountedFor === metricRows.length,
      },
      {
        name: 'legacy workout_session links',
        expected: 35,
        actual: report.legacyLinks.workout_session ?? 0,
        ok: (report.legacyLinks.workout_session ?? 0) === 35,
      },
      {
        name: 'legacy training_plan links',
        expected: 1,
        actual: report.legacyLinks.training_plan ?? 0,
        ok: (report.legacyLinks.training_plan ?? 0) === 1,
      },
      {
        name: 'legacy training_plan_item links',
        expected: 7,
        actual: report.legacyLinks.training_plan_item ?? 0,
        ok: (report.legacyLinks.training_plan_item ?? 0) === 7,
      },
      {
        name: 'legacy diet_entry links',
        expected: 62,
        actual: report.legacyLinks.diet_entry ?? 0,
        ok: (report.legacyLinks.diet_entry ?? 0) === 62,
      },
      {
        name: 'legacy diet_entry_item links',
        expected: 176,
        actual: report.legacyLinks.diet_entry_item ?? 0,
        ok: (report.legacyLinks.diet_entry_item ?? 0) === 176,
      },
      {
        name: 'legacy food links',
        expected: 6666,
        actual: report.legacyLinks.food ?? 0,
        ok: (report.legacyLinks.food ?? 0) === 6666,
      },
    ];
    report.validations = validationList;
    report.ok = validationList.every((check) => check.ok);
    report.finishedAt = nowIso();

    if (report.ok || !requireValid) {
      targetDb.exec('COMMIT');
      committed = true;
      return report;
    }
    throw new MigrationValidationError(report);
  } catch (error) {
    if (!committed) {
      try {
        targetDb.exec('ROLLBACK');
      } catch {
        // the original error is the useful one
      }
    }
    throw error;
  }
}
