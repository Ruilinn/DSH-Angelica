import type { DatabaseSync } from 'node:sqlite';
import { getConcept, hasSource, insertObservation, nowIso, type NewObservation } from '../db.js';
import { selectHighestPrioritySourcePerDay } from '../source-merge.js';
import { normalizeExcludeSources, sourceExclusionWhere } from '../source-filter.js';
import { BusinessError } from './errors.js';
import {
  addDays,
  currentLocalDay,
  dayStartEpoch,
  ensureDay,
  ensureTime,
  isValidDay,
  localDateTimeToEpochSeconds,
} from './time.js';

export const WORKOUT_TYPES: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'running', label: '跑步' },
  { key: 'cycling', label: '骑行' },
  { key: 'swimming', label: '游泳' },
  { key: 'walking', label: '健走' },
  { key: 'hiking', label: '徒步' },
  { key: 'yoga', label: '瑜伽' },
  { key: 'strength', label: '力量训练' },
  { key: 'hiit', label: 'HIIT' },
  { key: 'elliptical', label: '椭圆机' },
  { key: 'rowing', label: '划船机' },
  { key: 'core', label: '核心训练' },
  { key: 'flexibility', label: '柔韧性训练' },
  { key: 'cooldown', label: '整理放松' },
  { key: 'other', label: '其他训练' },
];

const workoutTypeByKey = new Map(WORKOUT_TYPES.map((type) => [type.key, type]));

const HEALTH_METRIC_CONCEPTS = ['steps', 'active_energy', 'exercise_time', 'distance'] as const;

interface SessionMetricDto {
  conceptId: string;
  conceptName: string;
  value: number | null;
  valueText: string | null;
  unit: string;
  unitRecorded: string | null;
}

interface SessionDto {
  id: number;
  performedOn: string;
  startedAt: number | null;
  title: string | null;
  sessionType: string | null;
  notes: string | null;
  source: string;
  batchId: number | null;
  createdAt: string;
  updatedAt: string;
  deletable: boolean;
  metrics: SessionMetricDto[];
}

interface PlanItemDto {
  id: number;
  planId: number;
  planTitle: string;
  planStartDay: string;
  planEndDay: string;
  day: string;
  title: string;
  content: string | null;
  plannedMinutes: number | null;
  status: string;
  sortOrder: number;
  notes: string | null;
  source: string;
}

export interface TrainingPlanItemDto {
  id: number;
  planId: number;
  day: string;
  title: string;
  content: string | null;
  plannedMinutes: number | null;
  status: string;
  sortOrder: number;
  notes: string | null;
}

export interface TrainingPlanDto {
  id: number;
  title: string;
  startDay: string;
  endDay: string;
  notes: string | null;
  source: string;
  batchId: number | null;
  createdAt: string;
  updatedAt: string;
  editable: boolean;
  items: TrainingPlanItemDto[];
}

export interface TrainingPlanListResult {
  count: number;
  plans: TrainingPlanDto[];
}

interface HealthMetricDto {
  conceptId: string;
  name: string;
  unit: string;
  value: number | null;
  source: string | null;
}

interface AppleWorkoutDto {
  type: string;
  durationMinutes: number | null;
  energyKcal: number | null;
  distanceKm: number | null;
}

interface TrainingDayResult {
  day: string;
  range: { firstDay: string | null; lastDay: string | null };
  planItems: PlanItemDto[];
  sessions: SessionDto[];
  healthMetrics: HealthMetricDto[];
  appleWorkouts: AppleWorkoutDto[];
}

interface TrainingTypeSummary {
  sessionType: string;
  sessionCount: number;
  durationMinutes: number | null;
  energyKcal: number | null;
}

export interface TrainingSummaryResult {
  from: string;
  to: string;
  sessionCount: number;
  totalDurationMinutes: number | null;
  totalEnergyKcal: number | null;
  byType: TrainingTypeSummary[];
}

interface TrainingRange {
  firstDay: string | null;
  lastDay: string | null;
}

interface SessionRow {
  id: number | bigint;
  performed_on: string;
  started_at: number | bigint | null;
  title: string | null;
  session_type: string | null;
  notes: string | null;
  source: string;
  batch_id: number | bigint | null;
  created_at: string;
  updated_at: string;
}

interface SessionObservationRow {
  ref_id: number | bigint;
  concept_id: string;
  concept_name: string;
  unit: string;
  value: number | bigint | null;
  value_text: string | null;
  unit_recorded: string | null;
  ts: number | bigint;
}

interface PlanItemRow {
  id: number | bigint;
  plan_id: number | bigint;
  plan_title: string;
  plan_start_day: string;
  plan_end_day: string;
  day: string;
  title: string;
  content: string | null;
  planned_minutes: number | bigint | null;
  status: string;
  sort_order: number | bigint;
  notes: string | null;
  source: string;
}

interface TrainingPlanRow {
  id: number | bigint;
  title: string;
  start_day: string;
  end_day: string;
  notes: string | null;
  source: string;
  batch_id: number | bigint | null;
  created_at: string;
  updated_at: string;
}

interface TrainingPlanItemRow {
  id: number | bigint;
  plan_id: number | bigint;
  day: string;
  title: string;
  content: string | null;
  planned_minutes: number | bigint | null;
  status: string;
  sort_order: number | bigint;
  notes: string | null;
}

type TrainingPlanStatus = 'planned' | 'completed' | 'skipped';

interface ParsedTrainingPlanItem {
  id: number | null;
  day: string;
  title: string;
  content: string | null;
  plannedMinutes: number | null;
  status: TrainingPlanStatus;
  notes: string | null;
}

interface ParsedTrainingPlan {
  title: string;
  startDay: string;
  endDay: string;
  notes: string | null;
  items: ParsedTrainingPlanItem[];
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function readTrainingRange(
  db: DatabaseSync,
  excluded: readonly string[] = [],
): TrainingRange {
  const sessionExcluded = sourceExclusionWhere('source', excluded);
  const sessionRow = db
    .prepare(
      `SELECT MIN(performed_on) AS first_day, MAX(performed_on) AS last_day FROM workout_sessions${
        sessionExcluded.sql ? ` WHERE ${sessionExcluded.sql}` : ''
      }`,
    )
    .get(...sessionExcluded.params) as { first_day?: string | null; last_day?: string | null } | undefined;
  const planExcluded = sourceExclusionWhere('p.source', excluded);
  const planRow = db
    .prepare(
      `SELECT MIN(i.day) AS first_day, MAX(i.day) AS last_day
       FROM training_plan_items i
       JOIN training_plans p ON p.id = i.plan_id${
         planExcluded.sql ? ` WHERE ${planExcluded.sql}` : ''
       }`,
    )
    .get(...planExcluded.params) as { first_day?: string | null; last_day?: string | null } | undefined;
  const days = [sessionRow?.first_day, sessionRow?.last_day, planRow?.first_day, planRow?.last_day]
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .sort();
  return {
    firstDay: days[0] ?? null,
    lastDay: days[days.length - 1] ?? null,
  };
}

function metricRank(conceptId: string): number {
  if (conceptId.endsWith('_duration')) return 10;
  if (conceptId.endsWith('_energy')) return 20;
  if (conceptId.endsWith('_distance')) return 30;
  if (conceptId === 'workout_heart_rate_avg') return 40;
  if (conceptId === 'workout_heart_rate_max') return 50;
  if (conceptId === 'training_effect_score') return 60;
  if (conceptId === 'session_training_load') return 70;
  if (conceptId === 'recovery_hours') return 80;
  if (conceptId === 'workout_count') return 90;
  return 100;
}

function mapSessionMetrics(rows: SessionObservationRow[]): SessionMetricDto[] {
  return rows
    .sort((a, b) => {
      const rank = metricRank(a.concept_id) - metricRank(b.concept_id);
      if (rank !== 0) return rank;
      return Number(a.ts) - Number(b.ts);
    })
    .map((row) => ({
      conceptId: row.concept_id,
      conceptName: row.concept_name,
      value: numberOrNull(row.value),
      valueText: row.value_text,
      unit: row.unit,
      unitRecorded: row.unit_recorded,
    }));
}

function readSessionMetrics(
  db: DatabaseSync,
  sessionIds: number[],
  excluded: readonly string[] = [],
): Map<number, SessionMetricDto[]> {
  const result = new Map<number, SessionMetricDto[]>();
  if (sessionIds.length === 0) return result;
  const placeholders = sessionIds.map(() => '?').join(',');
  const sourceExcluded = sourceExclusionWhere('o.source', excluded);
  const rows = db
    .prepare(
      `SELECT o.ref_id AS ref_id, o.concept_id AS concept_id, c.name AS concept_name, c.unit AS unit,
              o.value AS value, o.value_text AS value_text, o.unit_recorded AS unit_recorded, o.ts AS ts
       FROM observations o
       JOIN concepts c ON c.id = o.concept_id
       WHERE o.ref_type = 'workout_session'
         AND o.ref_id IN (${placeholders})
         AND o.superseded = 0${sourceExcluded.sql ? ` AND ${sourceExcluded.sql}` : ''}
       ORDER BY o.ts ASC, o.id ASC`,
    )
    .all(...sessionIds, ...sourceExcluded.params) as unknown as SessionObservationRow[];
  const grouped = new Map<number, SessionObservationRow[]>();
  for (const row of rows) {
    const id = Number(row.ref_id);
    const list = grouped.get(id) ?? [];
    list.push(row);
    grouped.set(id, list);
  }
  for (const [id, list] of grouped) {
    result.set(id, mapSessionMetrics(list));
  }
  return result;
}

function mapSession(row: SessionRow, metrics: SessionMetricDto[]): SessionDto {
  const batchId = numberOrNull(row.batch_id);
  return {
    id: Number(row.id),
    performedOn: String(row.performed_on),
    startedAt: numberOrNull(row.started_at),
    title: row.title === null ? null : String(row.title),
    sessionType: row.session_type === null ? null : String(row.session_type),
    notes: row.notes === null ? null : String(row.notes),
    source: String(row.source),
    batchId,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletable: String(row.source) === 'manual' && batchId === null,
    metrics,
  };
}

function readSourcePriorities(db: DatabaseSync): Map<string, number> {
  const rows = db
    .prepare('SELECT id, COALESCE(source_priority, 0) AS source_priority FROM sources')
    .all() as unknown as Array<{ id: string; source_priority: number | bigint }>;
  return new Map(rows.map((row) => [row.id, Number(row.source_priority)]));
}

function readDailyMetric(
  db: DatabaseSync,
  timeZone: string,
  conceptId: string,
  day: string,
  priorities: Map<string, number>,
  excluded: readonly string[] = [],
): { value: number; source: string; name: string; unit: string } | null {
  const concept = getConcept(db, conceptId);
  if (!concept) return null;
  const start = dayStartEpoch(day, timeZone);
  const end = dayStartEpoch(addDays(day, 1), timeZone);
  const sourceExcluded = sourceExclusionWhere('o.source', excluded);
  const rawRows = db
    .prepare(
      `SELECT o.ts AS ts, o.value AS value, o.source AS source
       FROM observations o
       WHERE o.concept_id = ? AND o.superseded = 0 AND o.value IS NOT NULL
         AND o.ts >= ? AND o.ts < ?${sourceExcluded.sql ? ` AND ${sourceExcluded.sql}` : ''}
       ORDER BY o.ts ASC`,
    )
    .all(conceptId, start, end, ...sourceExcluded.params) as unknown as Array<{
    ts: number | bigint;
    value: number | bigint;
    source: string;
  }>;
  if (rawRows.length === 0) return null;
  const rows = rawRows.map((row) => ({
    ts: Number(row.ts),
    value: Number(row.value),
    source: row.source,
  }));
  const selected = selectHighestPrioritySourcePerDay(rows, priorities, timeZone);
  if (selected.length === 0) return null;
  const chosen = selected[0];
  let value: number;
  if (concept.agg === 'sum') {
    value = chosen.rows.reduce((sum, row) => sum + row.value, 0);
  } else if (concept.agg === 'last') {
    value = chosen.rows[chosen.rows.length - 1].value;
  } else {
    value = chosen.rows.reduce((sum, row) => sum + row.value, 0) / chosen.rows.length;
  }
  return {
    value: round2(value),
    source: chosen.source,
    name: concept.name,
    unit: concept.unit,
  };
}

function readHealthMetrics(
  db: DatabaseSync,
  timeZone: string,
  day: string,
  priorities: Map<string, number>,
  excluded: readonly string[] = [],
): HealthMetricDto[] {
  return HEALTH_METRIC_CONCEPTS.map((conceptId) => {
    const concept = getConcept(db, conceptId);
    const daily = concept ? readDailyMetric(db, timeZone, conceptId, day, priorities, excluded) : null;
    return {
      conceptId,
      name: concept?.name ?? conceptId,
      unit: concept?.unit ?? '',
      value: daily?.value ?? null,
      source: daily?.source ?? null,
    };
  });
}

function readAppleWorkouts(
  db: DatabaseSync,
  timeZone: string,
  day: string,
  excluded: readonly string[] = [],
): AppleWorkoutDto[] {
  const start = dayStartEpoch(day, timeZone);
  const end = dayStartEpoch(addDays(day, 1), timeZone);
  const sourceExcluded = sourceExclusionWhere('o.source', excluded);
  const rows = db
    .prepare(
      `SELECT o.concept_id AS concept_id, o.value AS value
       FROM observations o
       WHERE o.source = 'apple_watch' AND o.superseded = 0 AND o.value IS NOT NULL
         AND o.ts >= ? AND o.ts < ?
         AND o.concept_id GLOB 'workout_*'${sourceExcluded.sql ? ` AND ${sourceExcluded.sql}` : ''}`,
    )
    .all(start, end, ...sourceExcluded.params) as unknown as Array<{ concept_id: string; value: number | bigint }>;
  const values = new Map<string, number>();
  for (const row of rows) {
    const match = /^workout_(.+)_(duration|distance|energy)$/.exec(row.concept_id);
    if (!match) continue;
    values.set(match[1], (values.get(match[1]) ?? 0) + Number(row.value));
  }
  const order = new Map(WORKOUT_TYPES.map((type, index) => [type.key, index]));
  return [...values.entries()]
    .sort((a, b) => {
      const left = order.get(a[0]) ?? Number.MAX_SAFE_INTEGER;
      const right = order.get(b[0]) ?? Number.MAX_SAFE_INTEGER;
      return left - right || a[0].localeCompare(b[0]);
    })
    .map(([type, _value]) => {
      const duration = rows
        .filter((row) => row.concept_id === `workout_${type}_duration`)
        .reduce((sum, row) => sum + Number(row.value), 0);
      const durationCount = rows.filter((row) => row.concept_id === `workout_${type}_duration`).length;
      const energy = rows
        .filter((row) => row.concept_id === `workout_${type}_energy`)
        .reduce((sum, row) => sum + Number(row.value), 0);
      const energyCount = rows.filter((row) => row.concept_id === `workout_${type}_energy`).length;
      const distance = rows
        .filter((row) => row.concept_id === `workout_${type}_distance`)
        .reduce((sum, row) => sum + Number(row.value), 0);
      const distanceCount = rows.filter((row) => row.concept_id === `workout_${type}_distance`).length;
      return {
        type,
        durationMinutes: durationCount > 0 ? round2(duration) : null,
        energyKcal: energyCount > 0 ? round2(energy) : null,
        distanceKm: distanceCount > 0 ? round2(distance) : null,
      };
    });
}

export function getTrainingDay(
  db: DatabaseSync,
  timeZone: string,
  requestedDay?: string | null,
  excludeSources: readonly string[] = [],
): TrainingDayResult {
  const excluded = normalizeExcludeSources(excludeSources);
  const range = readTrainingRange(db, excluded);
  let day: string;
  if (requestedDay !== null && requestedDay !== undefined && requestedDay.trim() !== '') {
    day = ensureDay(requestedDay, '训练日期');
  } else {
    day = range.lastDay ?? currentLocalDay(timeZone);
  }
  if (!isValidDay(day)) throw new BusinessError('invalid-day', '训练日期格式应为 YYYY-MM-DD');
  const planExcluded = sourceExclusionWhere('p.source', excluded);
  const planRows = db
    .prepare(
      `SELECT i.id AS id, i.plan_id AS plan_id, p.title AS plan_title, p.start_day AS plan_start_day,
              p.end_day AS plan_end_day, i.day AS day, i.title AS title, i.content AS content,
              i.planned_minutes AS planned_minutes, i.status AS status, i.sort_order AS sort_order,
              i.notes AS notes, p.source AS source
       FROM training_plan_items i
       JOIN training_plans p ON p.id = i.plan_id
       WHERE i.day = ?${planExcluded.sql ? ` AND ${planExcluded.sql}` : ''}
       ORDER BY p.start_day ASC, i.sort_order ASC, i.id ASC`,
    )
    .all(day, ...planExcluded.params) as unknown as PlanItemRow[];
  const planItems = planRows.map((row) => ({
    id: Number(row.id),
    planId: Number(row.plan_id),
    planTitle: String(row.plan_title),
    planStartDay: String(row.plan_start_day),
    planEndDay: String(row.plan_end_day),
    day: String(row.day),
    title: String(row.title),
    content: row.content === null ? null : String(row.content),
    plannedMinutes: numberOrNull(row.planned_minutes),
    status: String(row.status),
    sortOrder: Number(row.sort_order),
    notes: row.notes === null ? null : String(row.notes),
    source: String(row.source),
  }));
  const sessionExcluded = sourceExclusionWhere('source', excluded);
  const sessionRows = db
    .prepare(
      `SELECT id, performed_on, started_at, title, session_type, notes, source, batch_id, created_at, updated_at
       FROM workout_sessions
       WHERE performed_on = ?${sessionExcluded.sql ? ` AND ${sessionExcluded.sql}` : ''}
       ORDER BY COALESCE(started_at, 0) ASC, id ASC`,
    )
    .all(day, ...sessionExcluded.params) as unknown as SessionRow[];
  const sessionIds = sessionRows.map((row) => Number(row.id));
  const metricsBySession = readSessionMetrics(db, sessionIds, excluded);
  const sessions = sessionRows.map((row) =>
    mapSession(row, metricsBySession.get(Number(row.id)) ?? []),
  );
  const priorities = readSourcePriorities(db);
  return {
    day,
    range,
    planItems,
    sessions,
    healthMetrics: readHealthMetrics(db, timeZone, day, priorities, excluded),
    appleWorkouts: readAppleWorkouts(db, timeZone, day, excluded),
  };
}

function startOfWeek(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, date));
  const weekday = probe.getUTCDay();
  const daysFromMonday = (weekday + 6) % 7;
  return addDays(day, -daysFromMonday);
}

export function getTrainingSummary(
  db: DatabaseSync,
  timeZone: string,
  requestedFrom?: string | null,
  requestedTo?: string | null,
  excludeSources: readonly string[] = [],
): TrainingSummaryResult {
  const excluded = normalizeExcludeSources(excludeSources);
  const today = currentLocalDay(timeZone);
  const defaultFrom = startOfWeek(today);
  const from =
    requestedFrom !== null && requestedFrom !== undefined && requestedFrom.trim() !== ''
      ? ensureDay(requestedFrom, '开始日期')
      : defaultFrom;
  const to =
    requestedTo !== null && requestedTo !== undefined && requestedTo.trim() !== ''
      ? ensureDay(requestedTo, '结束日期')
      : addDays(defaultFrom, 6);
  if (from > to) throw new BusinessError('invalid-range', '开始日期不能晚于结束日期');
  const sessionExcluded = sourceExclusionWhere('source', excluded);
  const sessionRows = db
    .prepare(
      `SELECT id, performed_on, session_type
       FROM workout_sessions
       WHERE performed_on >= ? AND performed_on <= ?${
         sessionExcluded.sql ? ` AND ${sessionExcluded.sql}` : ''
       }
       ORDER BY performed_on ASC, id ASC`,
    )
    .all(from, to, ...sessionExcluded.params) as unknown as Array<{
    id: number | bigint;
    performed_on: string;
    session_type: string | null;
  }>;
  const sessionIds = sessionRows.map((row) => Number(row.id));
  const durations = new Map<number, number>();
  const energies = new Map<number, number>();
  if (sessionIds.length > 0) {
    const placeholders = sessionIds.map(() => '?').join(',');
    const metricExcluded = sourceExclusionWhere('o.source', excluded);
    const rows = db
      .prepare(
        `SELECT o.ref_id AS ref_id, o.concept_id AS concept_id, o.value AS value
         FROM observations o
         WHERE o.ref_type = 'workout_session'
           AND o.ref_id IN (${placeholders})
           AND o.superseded = 0
           AND o.value IS NOT NULL${metricExcluded.sql ? ` AND ${metricExcluded.sql}` : ''}`,
      )
      .all(...sessionIds, ...metricExcluded.params) as unknown as Array<{
      ref_id: number | bigint;
      concept_id: string;
      value: number | bigint;
    }>;
    for (const row of rows) {
      if (!row.concept_id.startsWith('workout_')) continue;
      const id = Number(row.ref_id);
      if (row.concept_id.endsWith('_duration')) {
        durations.set(id, (durations.get(id) ?? 0) + Number(row.value));
      } else if (row.concept_id.endsWith('_energy')) {
        energies.set(id, (energies.get(id) ?? 0) + Number(row.value));
      }
    }
  }
  let totalDuration = 0;
  let durationCount = 0;
  let totalEnergy = 0;
  let energyCount = 0;
  const byType = new Map<string, TrainingTypeSummary & { durationCount: number; energyCount: number }>();
  for (const session of sessionRows) {
    const id = Number(session.id);
    const sessionType = session.session_type ?? 'other';
    const duration = durations.get(id);
    const energy = energies.get(id);
    const current =
      byType.get(sessionType) ??
      {
        sessionType,
        sessionCount: 0,
        durationMinutes: null,
        energyKcal: null,
        durationCount: 0,
        energyCount: 0,
      };
    current.sessionCount += 1;
    if (duration !== undefined) {
      totalDuration += duration;
      durationCount += 1;
      current.durationCount += 1;
      current.durationMinutes = round2((current.durationMinutes ?? 0) + duration);
    }
    if (energy !== undefined) {
      totalEnergy += energy;
      energyCount += 1;
      current.energyCount += 1;
      current.energyKcal = round2((current.energyKcal ?? 0) + energy);
    }
    byType.set(sessionType, current);
  }
  return {
    from,
    to,
    sessionCount: sessionRows.length,
    totalDurationMinutes: durationCount > 0 ? round2(totalDuration) : null,
    totalEnergyKcal: energyCount > 0 ? round2(totalEnergy) : null,
    byType: [...byType.values()]
      .sort((a, b) => b.sessionCount - a.sessionCount || a.sessionType.localeCompare(b.sessionType))
      .map(({ durationCount: _durationCount, energyCount: _energyCount, ...type }) => type),
  };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BusinessError('invalid-body', `${label}格式不正确`);
  }
  return value as Record<string, unknown>;
}

function optionalText(value: unknown, label: string, maxLength = 2000): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new BusinessError('invalid-text', `${label}应为文本`);
  const text = value.trim();
  if (text.length > maxLength) {
    throw new BusinessError('text-too-long', `${label}不能超过 ${maxLength} 个字符`);
  }
  return text.length > 0 ? text : null;
}

function optionalNumber(value: unknown, label: string, max?: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BusinessError('invalid-number', `${label}应为非负数字`);
  }
  if (max !== undefined && value > max) {
    throw new BusinessError('invalid-number', `${label}不能超过 ${max}`);
  }
  return round2(value);
}

function requirePositiveNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new BusinessError('invalid-number', `${label}应为正数`);
  }
  return round2(value);
}

function optionalHeartRate(value: unknown, label: string): number | null {
  const number = optionalNumber(value, label, 300);
  if (number !== null && number <= 0) {
    throw new BusinessError('invalid-number', `${label}应为正数`);
  }
  return number;
}

export function createWorkoutSession(
  db: DatabaseSync,
  timeZone: string,
  payload: unknown,
): { id: number; day: string } {
  const record = asRecord(payload, '训练记录');
  const day = ensureDay(typeof record.performedOn === 'string' ? record.performedOn : null, '训练日期');
  const sessionTypeRaw = record.sessionType;
  if (typeof sessionTypeRaw !== 'string' || !workoutTypeByKey.has(sessionTypeRaw)) {
    throw new BusinessError(
      'invalid-session-type',
      `训练类型应为：${WORKOUT_TYPES.map((type) => type.key).join('/')}`,
    );
  }
  const sessionType = sessionTypeRaw;
  const typeLabel = workoutTypeByKey.get(sessionType)?.label ?? sessionType;
  const durationMinutes = requirePositiveNumber(record.durationMinutes, '训练时长');
  if (durationMinutes > 1440) throw new BusinessError('invalid-number', '训练时长不能超过 1440 分钟');
  const energyKcal = optionalNumber(record.energyKcal, '训练消耗');
  const avgHeartRate = optionalHeartRate(record.avgHeartRate, '平均心率');
  const maxHeartRate = optionalHeartRate(record.maxHeartRate, '最大心率');
  if (avgHeartRate !== null && maxHeartRate !== null && maxHeartRate < avgHeartRate) {
    throw new BusinessError('invalid-heart-rate', '最大心率不能低于平均心率');
  }
  const trainingEffect = optionalNumber(record.trainingEffect, '训练效果');
  const sessionLoad = optionalNumber(record.sessionLoad, '单次训练负荷');
  const recoveryHours = optionalNumber(record.recoveryHours, '恢复时间');
  const title = optionalText(record.title, '训练标题', 200) ?? `${typeLabel}训练`;
  const notes = optionalText(record.notes, '训练备注', 2000);
  let time: string | null = null;
  if (record.time !== null && record.time !== undefined && record.time !== '') {
    time = ensureTime(record.time);
  }
  const startedAt = time === null ? null : localDateTimeToEpochSeconds(day, time, timeZone);
  const observationTs = startedAt ?? dayStartEpoch(day, timeZone);
  const now = nowIso();
  const metrics: Array<{
    conceptId: string;
    value: number | null;
    unit: string;
  }> = [
    { conceptId: `workout_${sessionType}_duration`, value: durationMinutes, unit: '分钟' },
    { conceptId: `workout_${sessionType}_energy`, value: energyKcal, unit: '千卡' },
    { conceptId: 'workout_heart_rate_avg', value: avgHeartRate, unit: '次/分' },
    { conceptId: 'workout_heart_rate_max', value: maxHeartRate, unit: '次/分' },
    { conceptId: 'training_effect_score', value: trainingEffect, unit: '分' },
    { conceptId: 'session_training_load', value: sessionLoad, unit: '指数' },
    { conceptId: 'recovery_hours', value: recoveryHours, unit: '小时' },
  ];
  const insertedMetrics = metrics.filter((metric) => metric.value !== null);
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = db
      .prepare(
        `INSERT INTO workout_sessions
           (performed_on, started_at, title, session_type, notes, source, batch_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'manual', NULL, ?, ?)`,
      )
      .run(day, startedAt, title, sessionType, notes, now, now);
    const sessionId = Number(result.lastInsertRowid);
    for (const metric of insertedMetrics) {
      const input: NewObservation = {
        concept_id: metric.conceptId,
        ts: observationTs,
        value: metric.value,
        unit_recorded: metric.unit,
        granularity: 'event',
        source: 'manual',
        batch_id: null,
        context: '手动训练记录',
        notes: null,
        ref_type: 'workout_session',
        ref_id: sessionId,
      };
      insertObservation(db, input);
    }
    db.exec('COMMIT');
    return { id: sessionId, day };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function deleteWorkoutSession(db: DatabaseSync, id: number): void {
  if (!Number.isInteger(id) || id <= 0) throw new BusinessError('invalid-id', '记录 ID 不正确');
  const row = db
    .prepare('SELECT id, source, batch_id FROM workout_sessions WHERE id = ?')
    .get(id) as { id: number | bigint; source: string; batch_id: number | bigint | null } | undefined;
  if (!row) throw new BusinessError('not-found', '训练记录不存在', 404);
  if (row.source !== 'manual' || numberOrNull(row.batch_id) !== null) {
    throw new BusinessError('read-only-record', '迁移导入的训练记录为只读，不能删除', 409);
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      "DELETE FROM observations WHERE ref_type = 'workout_session' AND ref_id = ?",
    ).run(id);
    db.prepare('DELETE FROM workout_sessions WHERE id = ?').run(id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const TRAINING_PLAN_SELECT = `SELECT p.id AS id, p.title AS title, p.start_day AS start_day,
  p.end_day AS end_day, p.notes AS notes, p.source AS source, p.batch_id AS batch_id,
  p.created_at AS created_at, p.updated_at AS updated_at
  FROM training_plans p`;

const TRAINING_PLAN_STATUSES: readonly TrainingPlanStatus[] = ['planned', 'completed', 'skipped'];

function parseTrainingPlanStatus(value: unknown): TrainingPlanStatus {
  if (
    typeof value !== 'string' ||
    !(TRAINING_PLAN_STATUSES as readonly string[]).includes(value)
  ) {
    throw new BusinessError(
      'invalid-plan-status',
      `计划项状态应为：${TRAINING_PLAN_STATUSES.join('/')}`,
    );
  }
  return value as TrainingPlanStatus;
}

function parseTrainingPlanItemStatus(value: unknown): TrainingPlanStatus {
  if (value === undefined || value === null || value === '') return 'planned';
  return parseTrainingPlanStatus(value);
}

function requireTrainingPlanTitle(value: unknown, label: string): string {
  const text = optionalText(value, label, 200);
  if (!text) throw new BusinessError('invalid-title', `${label}必填`);
  return text;
}

function parseTrainingPlanInput(payload: unknown): ParsedTrainingPlan {
  const record = asRecord(payload, '训练计划');
  const title = requireTrainingPlanTitle(record.title, '计划标题');
  const startDay = ensureDay(
    typeof record.startDay === 'string' ? record.startDay : null,
    '计划开始日期',
  );
  const endDay = ensureDay(
    typeof record.endDay === 'string' ? record.endDay : null,
    '计划结束日期',
  );
  if (startDay > endDay) {
    throw new BusinessError('invalid-range', '计划开始日期不能晚于结束日期');
  }
  const notes = optionalText(record.notes, '计划备注', 2000);
  if (!Array.isArray(record.items)) {
    throw new BusinessError('invalid-items', '计划项应为数组');
  }
  const rawItems = record.items as unknown[];
  if (rawItems.length === 0) {
    throw new BusinessError('items-required', '训练计划至少需要一个计划项');
  }
  const items = rawItems.map((raw, index): ParsedTrainingPlanItem => {
    const item = asRecord(raw, `第 ${index + 1} 个计划项`);
    const day = ensureDay(
      typeof item.day === 'string' ? item.day : null,
      `第 ${index + 1} 个计划项日期`,
    );
    if (day < startDay || day > endDay) {
      throw new BusinessError(
        'invalid-plan-item-day',
        `第 ${index + 1} 个计划项日期必须在计划范围内`,
      );
    }
    const itemTitle = requireTrainingPlanTitle(item.title, `第 ${index + 1} 个计划项标题`);
    const content = optionalText(item.content, `第 ${index + 1} 个计划项内容`, 4000);
    const plannedMinutes = optionalNumber(
      item.plannedMinutes,
      `第 ${index + 1} 个计划项时长`,
      1440,
    );
    const status = parseTrainingPlanItemStatus(item.status);
    const itemNotes = optionalText(item.notes, `第 ${index + 1} 个计划项备注`, 2000);
    let id: number | null = null;
    if (item.id !== undefined && item.id !== null) {
      if (typeof item.id !== 'number' || !Number.isInteger(item.id) || item.id <= 0) {
        throw new BusinessError('invalid-item-id', `第 ${index + 1} 个计划项 ID 不正确`);
      }
      id = item.id;
    }
    return { id, day, title: itemTitle, content, plannedMinutes, status, notes: itemNotes };
  });
  const itemIds = new Set<number>();
  for (const item of items) {
    if (item.id === null) continue;
    if (itemIds.has(item.id)) throw new BusinessError('invalid-item-id', '计划项 ID 不能重复');
    itemIds.add(item.id);
  }
  return { title, startDay, endDay, notes, items };
}

function requireTrainingPlanId(id: number): number {
  if (!Number.isInteger(id) || id <= 0) throw new BusinessError('invalid-id', '计划 ID 不正确');
  return id;
}

function requireTrainingPlanRow(db: DatabaseSync, id: number): TrainingPlanRow {
  const row = db.prepare(`${TRAINING_PLAN_SELECT} WHERE p.id = ?`).get(id) as
    | TrainingPlanRow
    | undefined;
  if (!row) throw new BusinessError('not-found', '训练计划不存在', 404);
  return row;
}

function isManageableTrainingPlanSource(source: string): boolean {
  return source === 'manual' || source === 'agent';
}

function requireEditableTrainingPlan(row: TrainingPlanRow): void {
  if (
    !isManageableTrainingPlanSource(String(row.source)) ||
    numberOrNull(row.batch_id) !== null
  ) {
    throw new BusinessError(
      'read-only-record',
      '导入或迁移的训练计划为只读，不能编辑或删除',
      409,
    );
  }
}

function mapTrainingPlanRows(
  db: DatabaseSync,
  rows: TrainingPlanRow[],
): TrainingPlanDto[] {
  if (rows.length === 0) return [];
  const planIds = rows.map((row) => Number(row.id));
  const placeholders = planIds.map(() => '?').join(',');
  const itemRows = db
    .prepare(
      `SELECT id, plan_id, day, title, content, planned_minutes, status, sort_order, notes
       FROM training_plan_items
       WHERE plan_id IN (${placeholders})
       ORDER BY day ASC, sort_order ASC, id ASC`,
    )
    .all(...planIds) as unknown as TrainingPlanItemRow[];
  const itemsByPlan = new Map<number, TrainingPlanItemDto[]>();
  for (const row of itemRows) {
    const planId = Number(row.plan_id);
    const items = itemsByPlan.get(planId) ?? [];
    items.push({
      id: Number(row.id),
      planId,
      day: String(row.day),
      title: String(row.title),
      content: row.content === null ? null : String(row.content),
      plannedMinutes: numberOrNull(row.planned_minutes),
      status: String(row.status),
      sortOrder: Number(row.sort_order),
      notes: row.notes === null ? null : String(row.notes),
    });
    itemsByPlan.set(planId, items);
  }
  return rows.map((row) => {
    const id = Number(row.id);
    const source = String(row.source);
    const batchId = numberOrNull(row.batch_id);
    return {
      id,
      title: String(row.title),
      startDay: String(row.start_day),
      endDay: String(row.end_day),
      notes: row.notes === null ? null : String(row.notes),
      source,
      batchId,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      editable: isManageableTrainingPlanSource(source) && batchId === null,
      items: itemsByPlan.get(id) ?? [],
    };
  });
}

function readTrainingPlanDto(db: DatabaseSync, id: number): TrainingPlanDto {
  const rows = db
    .prepare(`${TRAINING_PLAN_SELECT} WHERE p.id = ?`)
    .all(id) as unknown as TrainingPlanRow[];
  const [plan] = mapTrainingPlanRows(db, rows);
  if (!plan) throw new BusinessError('not-found', '训练计划不存在', 404);
  return plan;
}

export function listTrainingPlans(
  db: DatabaseSync,
  excludeSources: readonly string[] = [],
): TrainingPlanListResult {
  const excluded = normalizeExcludeSources(excludeSources);
  const filter = sourceExclusionWhere('p.source', excluded);
  const rows = db
    .prepare(
      `${TRAINING_PLAN_SELECT}${filter.sql ? ` WHERE ${filter.sql}` : ''}
       ORDER BY p.start_day DESC, p.id DESC`,
    )
    .all(...filter.params) as unknown as TrainingPlanRow[];
  const plans = mapTrainingPlanRows(db, rows);
  return { count: plans.length, plans };
}

/** Validate an AI draft without creating a plan; creation reuses the same parser. */
export function validateTrainingPlanInput(payload: unknown): unknown {
  return parseTrainingPlanInput(payload);
}

export function createTrainingPlan(
  db: DatabaseSync,
  payload: unknown,
  source: 'manual' | 'agent' = 'manual',
): TrainingPlanDto {
  const plan = parseTrainingPlanInput(payload);
  if (plan.items.some((item) => item.id !== null)) {
    throw new BusinessError('invalid-item-id', '新计划项不能携带已有 ID');
  }
  if (!hasSource(db, source)) {
    throw new BusinessError(
      'missing-source',
      source === 'manual' ? '手动训练计划来源未配置' : 'AI 训练计划来源未配置',
    );
  }
  const now = nowIso();
  db.exec('BEGIN IMMEDIATE');
  try {
    const inserted = db
      .prepare(
        `INSERT INTO training_plans
           (title, start_day, end_day, notes, source, batch_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
      )
      .run(plan.title, plan.startDay, plan.endDay, plan.notes, source, now, now);
    const planId = Number(inserted.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO training_plan_items
         (plan_id, day, title, content, planned_minutes, status, sort_order, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    plan.items.forEach((item, index) => {
      insertItem.run(
        planId,
        item.day,
        item.title,
        item.content,
        item.plannedMinutes,
        item.status,
        index,
        item.notes,
      );
    });
    db.exec('COMMIT');
    return readTrainingPlanDto(db, planId);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function updateTrainingPlan(
  db: DatabaseSync,
  id: number,
  payload: unknown,
): TrainingPlanDto {
  const planId = requireTrainingPlanId(id);
  const existing = requireTrainingPlanRow(db, planId);
  requireEditableTrainingPlan(existing);
  const plan = parseTrainingPlanInput(payload);
  const existingItemRows = db
    .prepare('SELECT id FROM training_plan_items WHERE plan_id = ?')
    .all(planId) as unknown as Array<{ id: number | bigint }>;
  const existingItemIds = new Set(existingItemRows.map((row) => Number(row.id)));
  const keptIds = new Set<number>();
  for (const item of plan.items) {
    if (item.id === null) continue;
    if (!existingItemIds.has(item.id)) {
      throw new BusinessError('invalid-item-id', `计划项 ID ${item.id} 不属于这个计划`);
    }
    keptIds.add(item.id);
  }
  const now = nowIso();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE training_plans
       SET title = ?, start_day = ?, end_day = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
    ).run(plan.title, plan.startDay, plan.endDay, plan.notes, now, planId);
    const kept = [...keptIds];
    if (kept.length === 0) {
      db.prepare('DELETE FROM training_plan_items WHERE plan_id = ?').run(planId);
    } else {
      db.prepare(
        `DELETE FROM training_plan_items
         WHERE plan_id = ? AND id NOT IN (${kept.map(() => '?').join(',')})`,
      ).run(planId, ...kept);
    }
    const updateItem = db.prepare(
      `UPDATE training_plan_items
       SET day = ?, title = ?, content = ?, planned_minutes = ?, status = ?,
           sort_order = ?, notes = ?
       WHERE id = ? AND plan_id = ?`,
    );
    const insertItem = db.prepare(
      `INSERT INTO training_plan_items
         (plan_id, day, title, content, planned_minutes, status, sort_order, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    plan.items.forEach((item, index) => {
      if (item.id === null) {
        insertItem.run(
          planId,
          item.day,
          item.title,
          item.content,
          item.plannedMinutes,
          item.status,
          index,
          item.notes,
        );
        return;
      }
      updateItem.run(
        item.day,
        item.title,
        item.content,
        item.plannedMinutes,
        item.status,
        index,
        item.notes,
        item.id,
        planId,
      );
    });
    db.exec('COMMIT');
    return readTrainingPlanDto(db, planId);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function deleteTrainingPlan(db: DatabaseSync, id: number): { id: number } {
  const planId = requireTrainingPlanId(id);
  const existing = requireTrainingPlanRow(db, planId);
  requireEditableTrainingPlan(existing);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM training_plans WHERE id = ?').run(planId);
    db.exec('COMMIT');
    return { id: planId };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
