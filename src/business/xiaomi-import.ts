import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { parseCsv } from '../csv.js';
import {
  SCHEMA_VERSION,
  getSchemaVersion,
  getSetting,
  insertObservation,
  nowIso,
  tableCounts,
  type NewObservation,
  type TableCounts,
} from '../db.js';
import { localDay } from '../source-merge.js';
import { legacyLocalToEpochSeconds } from './migration.js';

/**
 * Direct, repeatable import of the Xiaomi / Mi Fitness CSV export into Angelica.
 *
 * The historical Health Trail importer converted the same export into legacy
 * metric records and then migrated those records into Angelica. This module
 * writes the equivalent canonical observations directly, using the normalized
 * concept units (sleep and workout durations in minutes, distance in km).
 *
 * Scope is deliberately the previously imported daily and workout-level
 * concept set. Raw high-frequency samples and profile identifiers (name, Uid,
 * birth date, ...) are not imported. The caller owns the target connection and
 * schema v3; the import itself is wrapped in one target transaction.
 */

export const XIAOMI_SOURCE = 'xiaomi';
export const XIAOMI_IMPORT_FORMAT = 'xiaomi-csv-v1';

const XIAOMI_NOTE = '小米健康导入';

export type XiaomiFileRole = 'aggregated' | 'fitness' | 'sport' | 'profile';
export type XiaomiWorkoutType = 'strength' | 'hiking' | 'running' | 'other';

const FILE_ROLES: XiaomiFileRole[] = ['aggregated', 'fitness', 'sport', 'profile'];

const FILE_SUFFIX_RULES: Record<XiaomiFileRole, RegExp> = {
  aggregated: /_MiFitness_hlth_center_aggregated_fitness_data\.csv$/,
  fitness: /_MiFitness_hlth_center_fitness_data\.csv$/,
  sport: /_MiFitness_hlth_center_sport_record\.csv$/,
  profile: /_MiFitness_user_member_profile\.csv$/,
};

const FILE_LABELS: Record<XiaomiFileRole, string> = {
  aggregated: '小米聚合健康数据',
  fitness: '小米健康明细数据',
  sport: '小米运动记录',
  profile: '小米成员档案',
};

const REQUIRED_HEADERS: Record<XiaomiFileRole, string[]> = {
  aggregated: ['Tag', 'Key', 'Time', 'Value'],
  fitness: ['Key', 'Time', 'Value'],
  sport: ['Key', 'Time', 'Value'],
  profile: ['Height', 'Weight'],
};

const WORKOUT_KEY_MAP: Record<string, { type: XiaomiWorkoutType; label: string }> = {
  strength_training: { type: 'strength', label: '力量训练' },
  outdoor_hiking: { type: 'hiking', label: '户外徒步' },
  indoor_running: { type: 'running', label: '室内跑步' },
  free_training: { type: 'other', label: '自由训练' },
};

const AGGREGATED_DAILY_KEYS = new Set([
  'steps',
  'sleep',
  'spo2',
  'calories',
  'intensity',
  'valid_stand',
  'stress',
]);

export class XiaomiImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XiaomiImportError';
  }
}

export interface XiaomiCsvImportOptions {
  sourceDir: string;
  timeZone?: string;
  updateExisting?: boolean;
  sourceLabel?: string;
}

export interface XiaomiImportConflict {
  existingObservationId: number;
  conceptId: string;
  ts: number;
  day: string;
  context: string | null;
  existingValue: number | null;
  desiredValue: number;
  difference: number | null;
}

export interface XiaomiImportValidation {
  name: string;
  expected: string | number;
  actual: string | number;
  ok: boolean;
}

export interface XiaomiImportReport {
  ok: boolean;
  format: string;
  sourceDir: string;
  sourceLabel: string;
  timeZone: string;
  updateExisting: boolean;
  startedAt: string;
  finishedAt: string;
  files: Record<XiaomiFileRole, string>;
  rowsRead: Record<XiaomiFileRole, number>;
  generated: {
    observations: number;
    sessions: number;
    dailyDays: number;
    firstDay: string | null;
    lastDay: string | null;
    byConcept: Record<string, number>;
    sessionsByType: Record<string, number>;
  };
  existing: {
    activeXiaomiObservations: number;
    xiaomiSessions: number;
    importBatches: number;
  };
  plan: {
    missingObservations: number;
    sameObservations: number;
    conflictObservations: number;
    extraExistingObservations: number;
    newSessions: number;
    matchedExistingSessions: number;
    existingTitleMismatches: number;
    existingTypeMismatches: number;
    willInsertObservations: number;
    willInsertSessions: number;
    supersededObservations: number;
    skippedConflicts: number;
  };
  applied: {
    batchId: number | null;
    insertedObservations: number;
    insertedSessions: number;
    supersededObservations: number;
  };
  conflicts: XiaomiImportConflict[];
  countsBefore: TableCounts;
  countsAfter: TableCounts;
  validations: XiaomiImportValidation[];
  warnings: string[];
  limitations: string[];
}

interface ExportFileInfo {
  path: string;
  name: string;
  displayName: string;
}

type ExportFiles = Record<XiaomiFileRole, ExportFileInfo>;

interface CsvTable {
  role: XiaomiFileRole;
  fileName: string;
  displayName: string;
  header: string[];
  column: Map<string, number>;
  rows: string[][];
}

interface DesiredObservation {
  key: string;
  conceptId: string;
  ts: number;
  value: number;
  granularity: 'daily' | 'event';
  context: string;
  notes: string;
  sessionStart: number | null;
}

interface DesiredSession {
  start: number;
  performedOn: string;
  title: string;
  sessionType: XiaomiWorkoutType;
}

interface DesiredData {
  observations: DesiredObservation[];
  sessions: DesiredSession[];
  dailyDays: string[];
  firstDay: string | null;
  lastDay: string | null;
  rowsRead: Record<XiaomiFileRole, number>;
  warnings: string[];
}

interface ExistingObservation {
  id: number;
  conceptId: string;
  ts: number;
  value: number | null;
  context: string | null;
}

interface ExistingSession {
  id: number;
  startedAt: number | null;
  title: string | null;
  sessionType: string | null;
}

interface PlannedConflict {
  existing: ExistingObservation;
  desired: DesiredObservation;
}

interface SportEntry {
  rawStart: number;
  start: number;
  performedOn: string;
  sessionType: XiaomiWorkoutType;
  label: string;
  value: Record<string, unknown>;
  rowNumber: number;
  title: string;
}

function stripExportPrefix(name: string): string {
  return name.replace(/^\d+_\d+_/, '');
}

function observationKey(conceptId: string, ts: number, context: string | null): string {
  return `${conceptId}\u0000${ts}\u0000${context ?? ''}`;
}

function positiveNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function numberFromCell(raw: string | undefined): number | null {
  const text = raw?.trim() ?? '';
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function timeNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toleranceFor(conceptId: string): number {
  // The historical importer rounded these fields. Python's round semantics and
  // JavaScript's Math.round can differ by one unit in the last decimal place,
  // so compare at the precision of the rounded representations.
  if (conceptId === 'sleep_asleep') return 0.5;
  if (conceptId === 'training_effect_score') return 0.011;
  if (conceptId.startsWith('workout_') && conceptId.endsWith('_duration')) return 0.11;
  return 1e-6;
}

function discoverExportFiles(sourceDir: string): ExportFiles {
  const resolved = path.resolve(sourceDir);
  if (!existsSync(resolved)) {
    throw new XiaomiImportError(`Xiaomi export directory not found: ${resolved}`);
  }
  if (!statSync(resolved).isDirectory()) {
    throw new XiaomiImportError(`Xiaomi export path is not a directory: ${resolved}`);
  }
  const names = readdirSync(resolved, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);

  const files = {} as ExportFiles;
  for (const role of FILE_ROLES) {
    const matches = names.filter((name) => FILE_SUFFIX_RULES[role].test(name));
    if (matches.length !== 1) {
      throw new XiaomiImportError(
        `expected exactly one ${FILE_LABELS[role]} CSV in ${resolved}, found ${matches.length}`,
      );
    }
    const name = matches[0];
    files[role] = {
      path: path.join(resolved, name),
      name,
      displayName: stripExportPrefix(name),
    };
  }
  return files;
}

function readCsvTable(file: ExportFileInfo, role: XiaomiFileRole): CsvTable {
  const parsed = parseCsv(readFileSync(file.path, 'utf8'));
  if (parsed.length === 0) {
    throw new XiaomiImportError(`${file.displayName}: empty CSV`);
  }
  const header = parsed[0];
  for (const required of REQUIRED_HEADERS[role]) {
    if (!header.includes(required)) {
      throw new XiaomiImportError(
        `${file.displayName}: missing required column "${required}"`,
      );
    }
  }
  const rows = parsed.slice(1);
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].length !== header.length) {
      throw new XiaomiImportError(
        `${file.displayName}: row ${index + 2} has ${rows[index].length} columns, expected ${header.length}`,
      );
    }
  }
  return {
    role,
    fileName: file.name,
    displayName: file.displayName,
    header,
    column: new Map(header.map((name, index) => [name, index])),
    rows,
  };
}

function requiredColumn(table: CsvTable, name: string): number {
  const index = table.column.get(name);
  if (index === undefined) {
    throw new XiaomiImportError(`${table.displayName}: missing required column "${name}"`);
  }
  return index;
}

function parseValueJson(raw: string, where: string): Record<string, unknown> | null {
  const text = raw.trim();
  if (!text) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new XiaomiImportError(
      `${where}: invalid JSON in Value (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  return parsed as Record<string, unknown>;
}

function parseTimeCell(raw: string | undefined, where: string): number {
  const value = numberFromCell(raw);
  if (value === null) {
    throw new XiaomiImportError(`${where}: invalid Time value`);
  }
  return Math.trunc(value);
}

function buildDesiredData(
  tables: Record<XiaomiFileRole, CsvTable>,
  timeZone: string,
): DesiredData {
  const observationMap = new Map<string, DesiredObservation>();
  const sessionMap = new Map<number, DesiredSession>();
  const dailyDays = new Set<string>();
  const warnings: string[] = [];
  let firstDay: string | null = null;
  let lastDay: string | null = null;
  const epochCache = new Map<string, number>();

  const localEpoch = (day: string, clock: string): number => {
    const cacheKey = `${day} ${clock}`;
    const cached = epochCache.get(cacheKey);
    if (cached !== undefined) return cached;
    const value = legacyLocalToEpochSeconds(cacheKey, timeZone);
    epochCache.set(cacheKey, value);
    return value;
  };

  const considerDay = (day: string): void => {
    if (firstDay === null || day < firstDay) firstDay = day;
    if (lastDay === null || day > lastDay) lastDay = day;
  };

  const addObservation = (
    conceptId: string,
    ts: number,
    value: number,
    granularity: 'daily' | 'event',
    context: string,
    notes: string,
    sessionStart: number | null = null,
  ): void => {
    const key = observationKey(conceptId, ts, context);
    if (observationMap.has(key)) {
      throw new XiaomiImportError(
        `duplicate desired observation for ${conceptId} at ${ts} with context "${context}"`,
      );
    }
    observationMap.set(key, {
      key,
      conceptId,
      ts,
      value,
      granularity,
      context,
      notes,
      sessionStart,
    });
  };

  const addDaily = (
    conceptId: string,
    day: string,
    clock: string,
    value: number,
    context: string,
  ): void => {
    addObservation(
      conceptId,
      localEpoch(day, clock),
      value,
      'daily',
      context,
      XIAOMI_NOTE,
    );
  };

  const aggregated = tables.aggregated;
  const aggTag = requiredColumn(aggregated, 'Tag');
  const aggKey = requiredColumn(aggregated, 'Key');
  const aggTime = requiredColumn(aggregated, 'Time');
  const aggValue = requiredColumn(aggregated, 'Value');

  for (let rowIndex = 0; rowIndex < aggregated.rows.length; rowIndex += 1) {
    const row = aggregated.rows[rowIndex];
    const where = `${aggregated.displayName} row ${rowIndex + 2}`;
    const time = parseTimeCell(row[aggTime], where);
    const day = localDay(time, timeZone);
    considerDay(day);
    const tag = row[aggTag] ?? '';
    if (tag !== 'daily_report') continue;
    dailyDays.add(day);
    const key = row[aggKey] ?? '';
    if (!AGGREGATED_DAILY_KEYS.has(key)) continue;
    const data = parseValueJson(row[aggValue] ?? '', where);
    if (!data) continue;

    if (key === 'steps') {
      const steps = positiveNumber(data.steps);
      if (steps !== null) {
        addDaily('steps', day, '23:00', Math.trunc(steps), '当日汇总');
      }
      const meters = positiveNumber(data.distance);
      if (meters !== null) {
        addDaily('distance', day, '23:00', meters / 1000, '日汇总');
      }
    } else if (key === 'sleep') {
      const minutes = positiveNumber(data.total_duration);
      if (minutes !== null) {
        addDaily('sleep_asleep', day, '08:00', minutes, '夜间');
      }
      const score = positiveNumber(data.sleep_score);
      if (score !== null) {
        addDaily('sleep_score', day, '08:00', score, '夜间');
      }
      const deep = positiveNumber(data.sleep_deep_duration);
      if (deep !== null) {
        addDaily('sleep_deep', day, '08:00', deep, '夜间');
      }
      const light = positiveNumber(data.sleep_light_duration);
      if (light !== null) {
        addDaily('sleep_core', day, '08:00', light, '夜间');
      }
    } else if (key === 'spo2') {
      const value = finiteNumber(data.avg_spo2);
      if (value !== null && value >= 80 && value <= 100) {
        addDaily('blood_oxygen', day, '08:00', Math.trunc(value), '日均');
      }
    } else if (key === 'calories') {
      const value = positiveNumber(data.calories);
      if (value !== null) addDaily('active_energy', day, '23:00', value, '日汇总');
    } else if (key === 'intensity') {
      const value = positiveNumber(data.duration);
      if (value !== null) addDaily('exercise_time', day, '23:00', value, '日汇总');
    } else if (key === 'valid_stand') {
      const value = positiveNumber(data.count);
      if (value !== null) addDaily('stand_count', day, '23:00', value, '日汇总');
    } else if (key === 'stress') {
      const value = positiveNumber(data.avg_stress);
      if (value !== null) addDaily('stress_score', day, '23:00', value, '日汇总');
    }
  }

  const fitness = tables.fitness;
  const fitKey = requiredColumn(fitness, 'Key');
  const fitTime = requiredColumn(fitness, 'Time');
  const fitValue = requiredColumn(fitness, 'Value');
  const fitnessKeys = new Set(['resting_heart_rate', 'vitality', 'training_load']);

  for (let rowIndex = 0; rowIndex < fitness.rows.length; rowIndex += 1) {
    const row = fitness.rows[rowIndex];
    const key = row[fitKey] ?? '';
    if (!fitnessKeys.has(key)) continue;
    const where = `${fitness.displayName} row ${rowIndex + 2}`;
    const data = parseValueJson(row[fitValue] ?? '', where);
    if (!data) continue;
    const day = localDay(parseTimeCell(row[fitTime], where), timeZone);

    if (key === 'resting_heart_rate') {
      const value = finiteNumber(data.bpm);
      if (value !== null && value > 30 && value < 120) {
        addDaily('resting_heart_rate', day, '08:00', Math.trunc(value), '晨起静息');
      }
    } else if (key === 'vitality') {
      const value = positiveNumber(data.latest_accumulated_vitality);
      if (value !== null) addDaily('vitality_score', day, '23:00', value, '日汇总');
    } else if (key === 'training_load') {
      const value = positiveNumber(data.current_day_train_load);
      if (value !== null) addDaily('daily_training_load', day, '23:00', value, '日汇总');
    }
  }

  const sport = tables.sport;
  const sportKey = requiredColumn(sport, 'Key');
  const sportTime = requiredColumn(sport, 'Time');
  const sportValue = requiredColumn(sport, 'Value');
  const sportEntries: SportEntry[] = [];

  for (let rowIndex = 0; rowIndex < sport.rows.length; rowIndex += 1) {
    const row = sport.rows[rowIndex];
    const where = `${sport.displayName} row ${rowIndex + 2}`;
    const data = parseValueJson(row[sportValue] ?? '', where);
    if (!data) continue;
    const fromValue = timeNumber(data.start_time);
    const rawStart =
      fromValue !== null && fromValue > 0
        ? Math.trunc(fromValue)
        : parseTimeCell(row[sportTime], where);
    const start = Math.floor(rawStart / 60) * 60;
    const key = row[sportKey] ?? '';
    const mapping = WORKOUT_KEY_MAP[key] ?? { type: 'other' as const, label: key };
    sportEntries.push({
      rawStart,
      start,
      performedOn: localDay(start, timeZone),
      sessionType: mapping.type,
      label: mapping.label,
      value: data,
      rowNumber: rowIndex + 2,
      title: '',
    });
  }

  sportEntries.sort(
    (left, right) =>
      left.start - right.start ||
      left.rawStart - right.rawStart ||
      left.rowNumber - right.rowNumber,
  );

  const sessionsByDay = new Map<string, number>();
  for (const entry of sportEntries) {
    const count = (sessionsByDay.get(entry.performedOn) ?? 0) + 1;
    sessionsByDay.set(entry.performedOn, count);
    const title = `${entry.label} #${count}`;
    if (sessionMap.has(entry.start)) {
      throw new XiaomiImportError(
        `duplicate workout session start after minute alignment: ${entry.start}`,
      );
    }
    entry.title = title;
    sessionMap.set(entry.start, {
      start: entry.start,
      performedOn: entry.performedOn,
      title,
      sessionType: entry.sessionType,
    });
  }

  const addSessionEvent = (
    conceptId: string,
    entry: SportEntry,
    value: number,
  ): void => {
    addObservation(
      conceptId,
      entry.start,
      value,
      'event',
      entry.title,
      `${XIAOMI_NOTE} · ${entry.title}`,
      entry.start,
    );
  };

  for (const entry of sportEntries) {
    const data = entry.value;
    const duration = positiveNumber(data.duration);
    if (duration !== null) {
      addSessionEvent(
        `workout_${entry.sessionType}_duration`,
        entry,
        Math.round((duration / 60) * 10) / 10,
      );
    }

    const energy = positiveNumber(data.calories);
    if (energy !== null) {
      addSessionEvent(`workout_${entry.sessionType}_energy`, entry, energy);
    }
    const averageHeartRate = positiveNumber(data.avg_hrm);
    if (averageHeartRate !== null) {
      addSessionEvent('workout_heart_rate_avg', entry, averageHeartRate);
    }
    const maximumHeartRate = positiveNumber(data.max_hrm);
    if (maximumHeartRate !== null) {
      addSessionEvent('workout_heart_rate_max', entry, maximumHeartRate);
    }
    const trainingEffect = positiveNumber(data.train_effect);
    if (trainingEffect !== null) {
      addSessionEvent(
        'training_effect_score',
        entry,
        Math.round(trainingEffect * 100) / 100,
      );
    }
    const sessionLoad = positiveNumber(data.train_load);
    if (sessionLoad !== null) {
      addSessionEvent('session_training_load', entry, sessionLoad);
    }
    const recovery = positiveNumber(data.recover_time);
    if (recovery !== null) {
      addSessionEvent('recovery_hours', entry, recovery);
    }
  }

  const sortedDailyDays = [...dailyDays].sort();
  for (const day of sortedDailyDays) {
    addDaily(
      'workout_count',
      day,
      '23:00',
      sessionsByDay.get(day) ?? 0,
      '日汇总',
    );
  }

  const profile = tables.profile;
  if (profile.rows.length > 0 && firstDay !== null) {
    const heightIndex = requiredColumn(profile, 'Height');
    const weightIndex = requiredColumn(profile, 'Weight');
    const height = numberFromCell(profile.rows[0][heightIndex]);
    if (height !== null && height > 0) {
      addObservation(
        'height',
        localEpoch(firstDay, '08:00'),
        height,
        'event',
        '档案登记值',
        `${XIAOMI_NOTE} · 档案`,
      );
    }
    const weight = numberFromCell(profile.rows[0][weightIndex]);
    if (weight !== null && weight > 0) {
      addObservation(
        'body_mass',
        localEpoch(firstDay, '08:00'),
        weight,
        'event',
        '档案登记值',
        `${XIAOMI_NOTE} · 档案`,
      );
    }
  } else if (firstDay === null) {
    warnings.push('导出聚合数据没有可用的日期，身高和体重未导入。');
  }

  const observations = [...observationMap.values()].sort(
    (left, right) =>
      left.ts - right.ts ||
      left.conceptId.localeCompare(right.conceptId) ||
      left.context.localeCompare(right.context),
  );
  const sessions = [...sessionMap.values()].sort((left, right) => left.start - right.start);

  return {
    observations,
    sessions,
    dailyDays: sortedDailyDays,
    firstDay,
    lastDay,
    rowsRead: {
      aggregated: aggregated.rows.length,
      fitness: fitness.rows.length,
      sport: sport.rows.length,
      profile: profile.rows.length,
    },
    warnings,
  };
}

function readExistingObservations(db: DatabaseSync): {
  rows: ExistingObservation[];
  byKey: Map<string, ExistingObservation>;
} {
  const rawRows = db
    .prepare(
      `SELECT id, concept_id, ts, value, context
         FROM observations
        WHERE source = ? AND superseded = 0`,
    )
    .all(XIAOMI_SOURCE) as unknown as Array<{
    id: number | bigint;
    concept_id: string;
    ts: number | bigint;
    value: number | bigint | null;
    context: string | null;
  }>;

  const rows: ExistingObservation[] = [];
  const byKey = new Map<string, ExistingObservation>();
  for (const raw of rawRows) {
    const row: ExistingObservation = {
      id: Number(raw.id),
      conceptId: raw.concept_id,
      ts: Number(raw.ts),
      value: raw.value === null ? null : Number(raw.value),
      context: raw.context,
    };
    const key = observationKey(row.conceptId, row.ts, row.context);
    if (byKey.has(key)) {
      throw new XiaomiImportError(
        `existing active Xiaomi data has duplicate key for ${row.conceptId} at ${row.ts}`,
      );
    }
    byKey.set(key, row);
    rows.push(row);
  }
  return { rows, byKey };
}

function readExistingSessions(db: DatabaseSync): {
  rows: ExistingSession[];
  byStart: Map<number, ExistingSession>;
} {
  const rawRows = db
    .prepare(
      `SELECT id, started_at, title, session_type
         FROM workout_sessions
        WHERE source = ?`,
    )
    .all(XIAOMI_SOURCE) as unknown as Array<{
    id: number | bigint;
    started_at: number | bigint | null;
    title: string | null;
    session_type: string | null;
  }>;

  const rows: ExistingSession[] = [];
  const byStart = new Map<number, ExistingSession>();
  for (const raw of rawRows) {
    const row: ExistingSession = {
      id: Number(raw.id),
      startedAt: raw.started_at === null ? null : Number(raw.started_at),
      title: raw.title,
      sessionType: raw.session_type,
    };
    if (row.startedAt !== null) {
      if (byStart.has(row.startedAt)) {
        throw new XiaomiImportError(
          `existing Xiaomi sessions share started_at ${row.startedAt}`,
        );
      }
      byStart.set(row.startedAt, row);
    }
    rows.push(row);
  }
  return { rows, byStart };
}

export function importXiaomiCsv(
  db: DatabaseSync,
  options: XiaomiCsvImportOptions,
): XiaomiImportReport {
  const startedAt = nowIso();
  const updateExisting = options.updateExisting === true;

  const schemaVersion = getSchemaVersion(db);
  if (schemaVersion !== SCHEMA_VERSION) {
    throw new XiaomiImportError(
      `target schema version is ${schemaVersion}, expected ${SCHEMA_VERSION}`,
    );
  }
  const source = db
    .prepare('SELECT id FROM sources WHERE id = ?')
    .get(XIAOMI_SOURCE) as { id?: string } | undefined;
  if (!source) {
    throw new XiaomiImportError(`target database does not define source "${XIAOMI_SOURCE}"`);
  }

  const timeZone =
    options.timeZone?.trim() || getSetting(db, 'timezone')?.value || 'Asia/Shanghai';
  const sourceDir = path.resolve(options.sourceDir);
  const sourceLabel = options.sourceLabel?.trim() || path.basename(sourceDir);
  const files = discoverExportFiles(sourceDir);
  const tables: Record<XiaomiFileRole, CsvTable> = {
    aggregated: readCsvTable(files.aggregated, 'aggregated'),
    fitness: readCsvTable(files.fitness, 'fitness'),
    sport: readCsvTable(files.sport, 'sport'),
    profile: readCsvTable(files.profile, 'profile'),
  };
  const desired = buildDesiredData(tables, timeZone);

  const activeConceptRows = db
    .prepare("SELECT id FROM concepts WHERE status = 'active'")
    .all() as unknown as Array<{ id: string }>;
  const activeConceptIds = new Set(activeConceptRows.map((row) => row.id));
  const desiredConceptIds = new Set(desired.observations.map((row) => row.conceptId));
  const missingConcepts = [...desiredConceptIds].filter((id) => !activeConceptIds.has(id));
  if (missingConcepts.length > 0) {
    throw new XiaomiImportError(
      `target database lacks active concepts: ${missingConcepts.join(', ')}`,
    );
  }

  const existing = readExistingObservations(db);
  const existingSessions = readExistingSessions(db);
  const countsBefore = tableCounts(db);

  const desiredByKey = new Map<string, DesiredObservation>();
  for (const observation of desired.observations) {
    if (desiredByKey.has(observation.key)) {
      throw new XiaomiImportError(`duplicate desired key: ${observation.key}`);
    }
    desiredByKey.set(observation.key, observation);
  }

  const missingObservations: DesiredObservation[] = [];
  const conflicts: PlannedConflict[] = [];
  let sameObservations = 0;

  for (const observation of desired.observations) {
    const current = existing.byKey.get(observation.key);
    if (!current) {
      missingObservations.push(observation);
      continue;
    }
    const tolerance = toleranceFor(observation.conceptId);
    if (
      current.value !== null &&
      Math.abs(current.value - observation.value) <= tolerance
    ) {
      sameObservations += 1;
    } else {
      conflicts.push({ existing: current, desired: observation });
    }
  }

  let extraExistingObservations = 0;
  for (const key of existing.byKey.keys()) {
    if (!desiredByKey.has(key)) extraExistingObservations += 1;
  }

  const newSessions: DesiredSession[] = [];
  let matchedExistingSessions = 0;
  let existingTitleMismatches = 0;
  let existingTypeMismatches = 0;
  for (const session of desired.sessions) {
    const current = existingSessions.byStart.get(session.start);
    if (!current) {
      newSessions.push(session);
      continue;
    }
    matchedExistingSessions += 1;
    if (current.title !== session.title) existingTitleMismatches += 1;
    if (current.sessionType !== session.sessionType) existingTypeMismatches += 1;
  }

  const supersededObservations = updateExisting ? conflicts.length : 0;
  const willInsertObservations =
    missingObservations.length + (updateExisting ? conflicts.length : 0);
  const skippedConflicts = updateExisting ? 0 : conflicts.length;

  const warnings = [...desired.warnings];
  if (extraExistingObservations > 0) {
    warnings.push(
      `导出未包含现有的 ${extraExistingObservations} 条活跃 Xiaomi 观测，保留未动。`,
    );
  }
  if (existingTitleMismatches > 0 || existingTypeMismatches > 0) {
    warnings.push(
      `已有 Xiaomi 运动会话中存在 ${existingTitleMismatches} 个标题和 ${existingTypeMismatches} 个类型与本次导出不一致，未修改已有会话。`,
    );
  }
  if (!updateExisting && conflicts.length > 0) {
    warnings.push(
      `跳过 ${conflicts.length} 条与现有 Xiaomi 数据数值不同的观测；如需用本次导出修正，使用 --update-existing。`,
    );
  }

  const batchMetaBase = {
    format: XIAOMI_IMPORT_FORMAT,
    sourceLabel,
    timeZone,
    updateExisting,
    files: {
      aggregated: files.aggregated.displayName,
      fitness: files.fitness.displayName,
      sport: files.sport.displayName,
      profile: files.profile.displayName,
    },
    export: {
      firstDay: desired.firstDay,
      lastDay: desired.lastDay,
      dailyDays: desired.dailyDays.length,
    },
    generated: {
      observations: desired.observations.length,
      sessions: desired.sessions.length,
    },
  };

  let batchId: number | null = null;
  let insertedObservations = 0;
  let insertedSessions = 0;
  let actuallySuperseded = 0;

  if (willInsertObservations > 0 || newSessions.length > 0) {
    const sessionIdsByStart = new Map<number, number>();
    for (const [start, session] of existingSessions.byStart) {
      sessionIdsByStart.set(start, session.id);
    }

    const toInsert = [
      ...missingObservations,
      ...(updateExisting ? conflicts.map((conflict) => conflict.desired) : []),
    ].sort(
      (left, right) =>
        left.ts - right.ts ||
        left.conceptId.localeCompare(right.conceptId) ||
        left.context.localeCompare(right.context),
    );

    db.exec('BEGIN IMMEDIATE');
    try {
      const batchResult = db
        .prepare(
          'INSERT INTO import_batches (source, started_at, meta) VALUES (?, ?, ?)',
        )
        .run(XIAOMI_SOURCE, startedAt, JSON.stringify(batchMetaBase));
      batchId = Number(batchResult.lastInsertRowid);

      if (updateExisting) {
        const supersede = db.prepare(
          `UPDATE observations
              SET superseded = 1
            WHERE id = ? AND source = ? AND superseded = 0`,
        );
        for (const conflict of conflicts) {
          const changed = supersede.run(conflict.existing.id, XIAOMI_SOURCE);
          if (Number(changed.changes) !== 1) {
            throw new XiaomiImportError(
              `could not supersede existing observation ${conflict.existing.id}`,
            );
          }
          actuallySuperseded += 1;
        }
      }

      const insertSession = db.prepare(
        `INSERT INTO workout_sessions
           (performed_on, started_at, title, session_type, notes, source, batch_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
      );
      const timestamp = nowIso();
      for (const session of newSessions) {
        const result = insertSession.run(
          session.performedOn,
          session.start,
          session.title,
          session.sessionType,
          XIAOMI_SOURCE,
          batchId,
          timestamp,
          timestamp,
        );
        sessionIdsByStart.set(session.start, Number(result.lastInsertRowid));
        insertedSessions += 1;
      }

      for (const observation of toInsert) {
        let sessionId: number | null = null;
        if (observation.sessionStart !== null) {
          const found = sessionIdsByStart.get(observation.sessionStart);
          if (found === undefined) {
            throw new XiaomiImportError(
              `workout observation ${observation.conceptId} has no matching session at ${observation.sessionStart}`,
            );
          }
          sessionId = found;
        }
        const input: NewObservation = {
          concept_id: observation.conceptId,
          ts: observation.ts,
          value: observation.value,
          granularity: observation.granularity,
          source: XIAOMI_SOURCE,
          batch_id: batchId,
          context: observation.context,
          notes: observation.notes,
          ref_type: sessionId === null ? null : 'workout_session',
          ref_id: sessionId,
        };
        insertObservation(db, input);
        insertedObservations += 1;
      }

      const finalMeta = {
        ...batchMetaBase,
        applied: {
          observations: insertedObservations,
          sessions: insertedSessions,
          supersededObservations: actuallySuperseded,
        },
      };
      db.prepare('UPDATE import_batches SET meta = ? WHERE id = ?').run(
        JSON.stringify(finalMeta),
        batchId,
      );
      db.exec('COMMIT');
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // The original error is more useful than a rollback failure.
      }
      throw error;
    }
  }

  const countsAfter = tableCounts(db);
  const finishedAt = nowIso();

  const conflictViews: XiaomiImportConflict[] = conflicts
    .map(({ existing: current, desired: wanted }) => ({
      existingObservationId: current.id,
      conceptId: wanted.conceptId,
      ts: wanted.ts,
      day: localDay(wanted.ts, timeZone),
      context: wanted.context,
      existingValue: current.value,
      desiredValue: wanted.value,
      difference: current.value === null ? null : wanted.value - current.value,
    }))
    .sort(
      (left, right) =>
        right.ts - left.ts ||
        right.conceptId.localeCompare(left.conceptId) ||
        (right.context ?? '').localeCompare(left.context ?? ''),
    );

  const byConcept: Record<string, number> = {};
  for (const observation of desired.observations) {
    byConcept[observation.conceptId] = (byConcept[observation.conceptId] ?? 0) + 1;
  }
  const sessionsByType: Record<string, number> = {};
  for (const session of desired.sessions) {
    sessionsByType[session.sessionType] = (sessionsByType[session.sessionType] ?? 0) + 1;
  }

  const existingNonNullSessionStarts = existingSessions.rows.filter(
    (row) => row.startedAt !== null,
  ).length;

  const validations: XiaomiImportValidation[] = [
    {
      name: 'schema_version',
      expected: SCHEMA_VERSION,
      actual: schemaVersion,
      ok: schemaVersion === SCHEMA_VERSION,
    },
    {
      name: 'xiaomi_source_present',
      expected: XIAOMI_SOURCE,
      actual: source.id ?? 'missing',
      ok: source.id === XIAOMI_SOURCE,
    },
    {
      name: 'desired_concept_ids_active',
      expected: desiredConceptIds.size,
      actual: desiredConceptIds.size - missingConcepts.length,
      ok: missingConcepts.length === 0,
    },
    {
      name: 'existing_active_keys_unique',
      expected: existing.rows.length,
      actual: existing.byKey.size,
      ok: existing.byKey.size === existing.rows.length,
    },
    {
      name: 'existing_session_starts_unique',
      expected: existingNonNullSessionStarts,
      actual: existingSessions.byStart.size,
      ok: existingSessions.byStart.size === existingNonNullSessionStarts,
    },
  ];

  return {
    ok: true,
    format: XIAOMI_IMPORT_FORMAT,
    sourceDir,
    sourceLabel,
    timeZone,
    updateExisting,
    startedAt,
    finishedAt,
    files: {
      aggregated: files.aggregated.displayName,
      fitness: files.fitness.displayName,
      sport: files.sport.displayName,
      profile: files.profile.displayName,
    },
    rowsRead: desired.rowsRead,
    generated: {
      observations: desired.observations.length,
      sessions: desired.sessions.length,
      dailyDays: desired.dailyDays.length,
      firstDay: desired.firstDay,
      lastDay: desired.lastDay,
      byConcept,
      sessionsByType,
    },
    existing: {
      activeXiaomiObservations: existing.rows.length,
      xiaomiSessions: existingSessions.rows.length,
      importBatches: countsBefore.import_batches,
    },
    plan: {
      missingObservations: missingObservations.length,
      sameObservations,
      conflictObservations: conflicts.length,
      extraExistingObservations,
      newSessions: newSessions.length,
      matchedExistingSessions,
      existingTitleMismatches,
      existingTypeMismatches,
      willInsertObservations,
      willInsertSessions: newSessions.length,
      supersededObservations,
      skippedConflicts,
    },
    applied: {
      batchId,
      insertedObservations,
      insertedSessions,
      supersededObservations: actuallySuperseded,
    },
    conflicts: conflictViews,
    countsBefore,
    countsAfter,
    validations,
    warnings,
    limitations: [
      '仅导入既有每日与运动级概念；不导入原始高频明细（如逐次心率）或未映射字段。',
      '只读取档案的身高与体重；姓名、Uid、生日等身份标识不读取、不写入。',
      '运动事件时间按分钟对齐，与现有 Xiaomi 会话的分钟级 started_at 约定一致。',
      '沿用目标库的 xiaomi source、概念单位与来源优先级；不修改 iWatch 轮询设置。',
    ],
  };
}
