import type { DatabaseSync } from 'node:sqlite';
import { getConcept, hasSource, listSources, nowIso, type ConceptRow } from '../db.js';
import { selectHighestPrioritySourcePerDay } from '../source-merge.js';
import { BusinessError } from './errors.js';
import {
  addDays,
  currentLocalDay,
  dayStartEpoch,
  ensureDay,
  isValidDay,
} from './time.js';

/**
 * Goal-management MVP (RFC-002 §3.4).
 *
 * Progress is derived from real observations only. For each local calendar day
 * the highest-priority source is selected, using the concept's daily aggregate,
 * and a period value is then computed from those daily values. Missing days are
 * never imputed as zero. Goals created through this API must reference an
 * active concept; the initial UI therefore supports observation concepts only
 * (not diet-derived business metrics).
 */

export const GOAL_COMPARATORS = ['gte', 'lte', 'eq', 'between'] as const;
export type GoalComparator = (typeof GOAL_COMPARATORS)[number];

export const GOAL_PERIODS = ['day', 'week', 'month', 'custom'] as const;
export type GoalPeriod = (typeof GOAL_PERIODS)[number];

export const GOAL_STATUSES = ['active', 'paused', 'completed', 'archived'] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_MIN_COVERAGE = 0.8;
export const GOAL_MAX_RANGE_DAYS = 366;
export const GOAL_TITLE_MAX_LENGTH = 120;
export const GOAL_NOTES_MAX_LENGTH = 2000;

export type GoalPhase = 'not_started' | 'in_progress' | 'completed' | 'unavailable' | 'incomplete';
export type GoalSampleStatus = 'no_data' | 'insufficient' | 'sufficient';
export type GoalPeriodStatus =
  | 'met'
  | 'not_met'
  | 'insufficient'
  | 'no_data'
  | 'in_progress'
  | 'upcoming';

export interface GoalDataCoverage {
  elapsedDays: number;
  observedDays: number;
  missingDays: number;
  coveragePercent: number;
  sampleCount: number;
  sampleStatus: GoalSampleStatus;
}

export interface GoalPeriodProgress {
  startDay: string;
  endDay: string;
  expectedDays: number;
  observedDays: number;
  sampleCount: number;
  coveragePercent: number | null;
  sampleStatus: GoalSampleStatus | null;
  value: number | null;
  targetMet: boolean | null;
  status: GoalPeriodStatus;
}

export interface GoalProgress {
  status: GoalPhase;
  periods: GoalPeriodProgress[];
  completedPeriods: number;
  metPeriods: number;
  notMetPeriods: number;
  insufficientPeriods: number;
  missingPeriods: number;
  upcomingPeriods: number;
  currentPeriod: GoalPeriodProgress | null;
  dataCoverage: GoalDataCoverage | null;
  message: string | null;
}

export interface GoalDto {
  id: number;
  title: string;
  domain: string;
  metricRef: string;
  metricName: string | null;
  metricUnit: string | null;
  metricAgg: string | null;
  comparator: GoalComparator;
  targetValue: number;
  targetValueMax: number | null;
  unit: string | null;
  period: GoalPeriod;
  startDay: string | null;
  endDay: string | null;
  status: GoalStatus;
  source: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  progress: GoalProgress;
}

export interface GoalListResult {
  timezone: string;
  today: string;
  count: number;
  goals: GoalDto[];
}

interface GoalRow {
  id: number | bigint;
  title: string;
  domain: string;
  metric_ref: string;
  comparator: string;
  target_value: number | bigint;
  target_value_max: number | bigint | null;
  unit: string | null;
  period: string;
  start_day: string | null;
  end_day: string | null;
  status: string;
  source: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface RawObservation {
  id: number;
  ts: number;
  value: number;
  source: string;
}

interface DailyPoint {
  day: string;
  value: number;
  sampleCount: number;
  source: string;
}

interface RawPeriod {
  startDay: string;
  endDay: string;
}

const GOAL_SELECT = `SELECT id, title, domain, metric_ref, comparator, target_value,
  target_value_max, unit, period, start_day, end_day, status, source, notes,
  created_at, updated_at FROM goals`;

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new BusinessError('invalid-body', `${label}格式不正确`);
  }
  return value as Record<string, unknown>;
}

function hasField(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function isEnumValue<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.includes(value as T);
}

function textField(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new BusinessError('invalid-text', `${label}应为文本`);
  }
  const text = value.trim();
  if (text.length === 0) throw new BusinessError('text-required', `${label}不能为空`);
  if (text.length > maxLength) {
    throw new BusinessError('text-too-long', `${label}不能超过 ${maxLength} 个字符`);
  }
  return text;
}

function optionalTextField(value: unknown, label: string, maxLength: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new BusinessError('invalid-text', `${label}应为文本`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw new BusinessError('text-too-long', `${label}不能超过 ${maxLength} 个字符`);
  }
  return text.length > 0 ? text : null;
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new BusinessError('invalid-number', `${label}应为数字`);
  }
  return value;
}

function optionNumber(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new BusinessError('invalid-number', `${label}应为数字`);
  }
  return value;
}

function requireGoalId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new BusinessError('invalid-id', '目标 ID 不正确');
  }
  return value;
}

function aggregateDailyValues(agg: string, values: number[]): number | null {
  if (values.length === 0) return null;
  if (agg === 'last') return round(values[values.length - 1]);
  const total = values.reduce((sum, value) => sum + value, 0);
  if (agg === 'sum') return round(total);
  return round(total / values.length);
}

function readSourcePriorities(db: DatabaseSync): Map<string, number> {
  return new Map(listSources(db).map((source) => [source.id, Number(source.source_priority)]));
}

function startOfIsoWeek(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  const diff = (weekday + 6) % 7;
  return addDays(day, -diff);
}

function startOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

function endOfMonth(monthStart: string): string {
  const [year, month] = monthStart.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000,
  );
}

function buildPeriods(startDay: string, endDay: string, period: GoalPeriod): RawPeriod[] {
  if (period === 'custom') return [{ startDay, endDay }];
  const periods: RawPeriod[] = [];
  if (period === 'day') {
    let cursor = startDay;
    while (cursor <= endDay) {
      periods.push({ startDay: cursor, endDay: cursor });
      cursor = addDays(cursor, 1);
    }
    return periods;
  }
  if (period === 'week') {
    let weekStart = startOfIsoWeek(startDay);
    while (weekStart <= endDay) {
      const segmentStart = weekStart < startDay ? startDay : weekStart;
      const weekEnd = addDays(weekStart, 6);
      periods.push({ startDay: segmentStart, endDay: weekEnd > endDay ? endDay : weekEnd });
      weekStart = addDays(weekStart, 7);
    }
    return periods;
  }
  let monthStart = startOfMonth(startDay);
  while (monthStart <= endDay) {
    const monthEnd = endOfMonth(monthStart);
    const segmentStart = monthStart < startDay ? startDay : monthStart;
    periods.push({
      startDay: segmentStart,
      endDay: monthEnd > endDay ? endDay : monthEnd,
    });
    monthStart = addDays(monthEnd, 1);
  }
  return periods;
}

function loadDailySeries(
  db: DatabaseSync,
  timeZone: string,
  concept: ConceptRow,
  startDay: string,
  endDay: string,
  priorities: Map<string, number>,
): Map<string, DailyPoint> {
  const start = dayStartEpoch(startDay, timeZone);
  const end = dayStartEpoch(addDays(endDay, 1), timeZone);
  const rows = db
    .prepare(
      `SELECT id, ts, value, source
       FROM observations
       WHERE concept_id = ? AND superseded = 0 AND value IS NOT NULL
         AND ts >= ? AND ts < ?
       ORDER BY ts ASC, id ASC`,
    )
    .all(concept.id, start, end) as unknown as Array<{
    id: number | bigint;
    ts: number | bigint;
    value: number | bigint;
    source: string;
  }>;
  const raw: RawObservation[] = rows.map((row) => ({
    id: Number(row.id),
    ts: Number(row.ts),
    value: Number(row.value),
    source: String(row.source),
  }));
  const selected = selectHighestPrioritySourcePerDay(raw, priorities, timeZone);
  const daily = new Map<string, DailyPoint>();
  for (const entry of selected) {
    const values = entry.rows.map((row) => row.value);
    daily.set(entry.day, {
      day: entry.day,
      value: aggregateDailyValues(concept.agg, values) ?? 0,
      sampleCount: entry.rows.length,
      source: entry.source,
    });
  }
  return daily;
}

function meetsTarget(
  comparator: GoalComparator,
  value: number,
  targetValue: number,
  targetValueMax: number | null,
): boolean {
  if (comparator === 'gte') return value >= targetValue;
  if (comparator === 'lte') return value <= targetValue;
  if (comparator === 'eq') {
    return Math.abs(value - targetValue) <= Math.max(1e-6, Math.abs(targetValue) * 1e-6);
  }
  return value >= targetValue && targetValueMax !== null && value <= targetValueMax;
}

function emptyProgress(status: GoalPhase, message: string): GoalProgress {
  return {
    status,
    periods: [],
    completedPeriods: 0,
    metPeriods: 0,
    notMetPeriods: 0,
    insufficientPeriods: 0,
    missingPeriods: 0,
    upcomingPeriods: 0,
    currentPeriod: null,
    dataCoverage: null,
    message,
  };
}

function sampleStatusFor(observedDays: number, expectedDays: number): GoalSampleStatus {
  if (observedDays === 0 || expectedDays <= 0) return 'no_data';
  return observedDays / expectedDays >= GOAL_MIN_COVERAGE ? 'sufficient' : 'insufficient';
}

function coveragePercentFor(observedDays: number, expectedDays: number): number {
  if (expectedDays <= 0) return 0;
  return round((observedDays / expectedDays) * 100, 1);
}

function computeGoalProgress(
  db: DatabaseSync,
  timeZone: string,
  row: GoalRow,
  concept: ConceptRow,
  today: string,
  priorities: Map<string, number>,
): GoalProgress {
  const startDay = row.start_day;
  const endDay = row.end_day;
  if (!startDay || !endDay || !isValidDay(startDay) || !isValidDay(endDay)) {
    return emptyProgress('incomplete', '目标开始日期或结束日期不完整，暂时无法计算进度。');
  }
  if (startDay > endDay) {
    return emptyProgress('incomplete', '目标开始日期晚于结束日期，暂时无法计算进度。');
  }
  if (daysBetween(startDay, endDay) + 1 > GOAL_MAX_RANGE_DAYS) {
    return emptyProgress(
      'unavailable',
      `目标范围超过 ${GOAL_MAX_RANGE_DAYS} 天，暂不支持计算进度。`,
    );
  }
  if (!(GOAL_PERIODS as readonly string[]).includes(row.period)) {
    return emptyProgress('unavailable', '目标周期类型无效，暂时无法计算进度。');
  }
  const period = row.period as GoalPeriod;
  const comparator = (GOAL_COMPARATORS as readonly string[]).includes(row.comparator)
    ? (row.comparator as GoalComparator)
    : null;
  if (!comparator) {
    return emptyProgress('unavailable', '目标比较方式无效，暂时无法计算进度。');
  }
  const rawPeriods = buildPeriods(startDay, endDay, period);
  if (today < startDay) {
    const progress = emptyProgress('not_started', '目标尚未开始。');
    progress.periods = rawPeriods.map((raw) => ({
      startDay: raw.startDay,
      endDay: raw.endDay,
      expectedDays: 0,
      observedDays: 0,
      sampleCount: 0,
      coveragePercent: null,
      sampleStatus: null,
      value: null,
      targetMet: null,
      status: 'upcoming',
    }));
    progress.upcomingPeriods = progress.periods.length;
    return progress;
  }

  const phase: GoalPhase = today > endDay ? 'completed' : 'in_progress';
  const evalEndDay = today > endDay ? endDay : today;
  const daily = loadDailySeries(db, timeZone, concept, startDay, evalEndDay, priorities);
  const elapsedDays = daysBetween(startDay, evalEndDay) + 1;
  let overallObservedDays = 0;
  let overallSampleCount = 0;
  for (const point of daily.values()) {
    if (point.day >= startDay && point.day <= evalEndDay) {
      overallObservedDays += 1;
      overallSampleCount += point.sampleCount;
    }
  }
  const overallSampleStatus = sampleStatusFor(overallObservedDays, elapsedDays);
  const dataCoverage: GoalDataCoverage = {
    elapsedDays,
    observedDays: overallObservedDays,
    missingDays: elapsedDays - overallObservedDays,
    coveragePercent: coveragePercentFor(overallObservedDays, elapsedDays),
    sampleCount: overallSampleCount,
    sampleStatus: overallSampleStatus,
  };

  const periods: GoalPeriodProgress[] = [];
  let currentPeriod: GoalPeriodProgress | null = null;
  for (const raw of rawPeriods) {
    const isUpcoming = raw.startDay > today;
    if (isUpcoming) {
      periods.push({
        startDay: raw.startDay,
        endDay: raw.endDay,
        expectedDays: 0,
        observedDays: 0,
        sampleCount: 0,
        coveragePercent: null,
        sampleStatus: null,
        value: null,
        targetMet: null,
        status: 'upcoming',
      });
      continue;
    }
    const isCurrent = raw.endDay >= today;
    const evaluationEnd = isCurrent ? today : raw.endDay;
    const expectedDays = daysBetween(raw.startDay, evaluationEnd) + 1;
    const values: number[] = [];
    let observedDays = 0;
    let sampleCount = 0;
    let cursor = raw.startDay;
    while (cursor <= evaluationEnd) {
      const point = daily.get(cursor);
      if (point) {
        observedDays += 1;
        sampleCount += point.sampleCount;
        values.push(point.value);
      }
      cursor = addDays(cursor, 1);
    }
    const sampleStatus = sampleStatusFor(observedDays, expectedDays);
    const value = aggregateDailyValues(concept.agg, values);
    const targetMet =
      value !== null && sampleStatus === 'sufficient'
        ? meetsTarget(comparator, value, Number(row.target_value), numberOrNull(row.target_value_max))
        : null;
    let status: GoalPeriodStatus;
    if (isCurrent) {
      status = 'in_progress';
    } else if (sampleStatus === 'no_data') {
      status = 'no_data';
    } else if (sampleStatus === 'insufficient') {
      status = 'insufficient';
    } else {
      status = targetMet ? 'met' : 'not_met';
    }
    const progressPeriod: GoalPeriodProgress = {
      startDay: raw.startDay,
      endDay: raw.endDay,
      expectedDays,
      observedDays,
      sampleCount,
      coveragePercent: coveragePercentFor(observedDays, expectedDays),
      sampleStatus,
      value,
      targetMet,
      status,
    };
    periods.push(progressPeriod);
    if (isCurrent) currentPeriod = progressPeriod;
  }

  const completed = periods.filter(
    (item) =>
      item.status === 'met' ||
      item.status === 'not_met' ||
      item.status === 'insufficient' ||
      item.status === 'no_data',
  );
  const metPeriods = completed.filter((item) => item.status === 'met').length;
  const notMetPeriods = completed.filter((item) => item.status === 'not_met').length;
  const insufficientPeriods = completed.filter((item) => item.status === 'insufficient').length;
  const missingPeriods = completed.filter((item) => item.status === 'no_data').length;
  let message: string | null = null;
  if (overallSampleStatus === 'no_data') {
    message = '观察范围内还没有可用数据；缺失日不按 0 计算。';
  } else if (overallSampleStatus === 'insufficient') {
    message = `样本不足：观察日覆盖率 ${dataCoverage.coveragePercent}% 低于 ${Math.round(GOAL_MIN_COVERAGE * 100)}%，达成判断仅供参考。`;
  }
  return {
    status: phase,
    periods,
    completedPeriods: completed.length,
    metPeriods,
    notMetPeriods,
    insufficientPeriods,
    missingPeriods,
    upcomingPeriods: periods.filter((item) => item.status === 'upcoming').length,
    currentPeriod,
    dataCoverage,
    message,
  };
}

function rowToDto(
  db: DatabaseSync,
  row: GoalRow,
  today: string,
  timeZone: string,
  priorities: Map<string, number>,
): GoalDto {
  const concept = getConcept(db, row.metric_ref);
  const comparator = (GOAL_COMPARATORS as readonly string[]).includes(row.comparator)
    ? (row.comparator as GoalComparator)
    : 'gte';
  const period = (GOAL_PERIODS as readonly string[]).includes(row.period)
    ? (row.period as GoalPeriod)
    : 'custom';
  const status = (GOAL_STATUSES as readonly string[]).includes(row.status)
    ? (row.status as GoalStatus)
    : 'active';
  const base: Omit<GoalDto, 'metricName' | 'metricUnit' | 'metricAgg' | 'progress'> = {
    id: Number(row.id),
    title: row.title,
    domain: row.domain,
    metricRef: row.metric_ref,
    comparator,
    targetValue: Number(row.target_value),
    targetValueMax: numberOrNull(row.target_value_max),
    unit: row.unit ?? concept?.unit ?? null,
    period,
    startDay: row.start_day ?? null,
    endDay: row.end_day ?? null,
    status,
    source: row.source,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (!concept) {
    return {
      ...base,
      metricName: null,
      metricUnit: null,
      metricAgg: null,
      progress: emptyProgress('unavailable', '目标指标不存在，暂时无法计算进度。'),
    };
  }
  return {
    ...base,
    metricName: concept.name,
    metricUnit: concept.unit,
    metricAgg: concept.agg,
    progress: computeGoalProgress(db, timeZone, row, concept, today, priorities),
  };
}

function getGoalRow(db: DatabaseSync, id: number): GoalRow | undefined {
  return db.prepare(`${GOAL_SELECT} WHERE id = ?`).get(id) as GoalRow | undefined;
}

function readGoalRow(db: DatabaseSync, id: unknown): GoalRow {
  const goalId = requireGoalId(id);
  const row = getGoalRow(db, goalId);
  if (!row) throw new BusinessError('goal-not-found', '目标不存在', 404);
  return row;
}

function parseStatus(value: unknown, fallback: GoalStatus): GoalStatus {
  if (value === undefined) return fallback;
  if (!isEnumValue(value, GOAL_STATUSES)) {
    throw new BusinessError('invalid-status', `目标状态应为：${GOAL_STATUSES.join('/')}`);
  }
  return value;
}

function parseGoalInput(
  db: DatabaseSync,
  payload: unknown,
  existing: GoalRow | undefined,
): {
  title: string;
  metricRef: string;
  comparator: GoalComparator;
  targetValue: number;
  targetValueMax: number | null;
  period: GoalPeriod;
  startDay: string;
  endDay: string;
  status: GoalStatus;
  notes: string | null;
} {
  const record = asRecord(payload, '目标');
  const existingValues: Record<string, unknown> | undefined = existing
    ? {
        title: existing.title,
        metricRef: existing.metric_ref,
        comparator: existing.comparator,
        targetValue: Number(existing.target_value),
        targetValueMax: numberOrNull(existing.target_value_max),
        period: existing.period,
        startDay: existing.start_day,
        endDay: existing.end_day,
        status: existing.status,
        notes: existing.notes,
      }
    : undefined;
  const pick = (key: string): unknown =>
    hasField(record, key) ? record[key] : existingValues?.[key];
  const comparatorRaw = pick('comparator');
  if (!isEnumValue(comparatorRaw, GOAL_COMPARATORS)) {
    throw new BusinessError('invalid-comparator', `比较方式应为：${GOAL_COMPARATORS.join('/')}`);
  }
  const comparator = comparatorRaw;
  const periodRaw = pick('period');
  if (!isEnumValue(periodRaw, GOAL_PERIODS)) {
    throw new BusinessError('invalid-period', `目标周期应为：${GOAL_PERIODS.join('/')}`);
  }
  const period = periodRaw;
  const title = textField(pick('title'), '目标标题', GOAL_TITLE_MAX_LENGTH);
  if (typeof pick('metricRef') !== 'string' || (pick('metricRef') as string).trim().length === 0) {
    throw new BusinessError('metric-required', '目标指标必填');
  }
  const metricRef = (pick('metricRef') as string).trim();
  const concept = getConcept(db, metricRef);
  if (!concept) throw new BusinessError('unknown-metric', `指标不存在：${metricRef}`);
  const metricChanged = existing ? existing.metric_ref !== metricRef : true;
  if (metricChanged && concept.status !== 'active') {
    throw new BusinessError('metric-not-active', `指标尚未启用或已停用：${metricRef}`);
  }
  const startDay = ensureDay(
    typeof pick('startDay') === 'string' ? (pick('startDay') as string) : null,
    '开始日期',
  );
  const endDay = ensureDay(
    typeof pick('endDay') === 'string' ? (pick('endDay') as string) : null,
    '结束日期',
  );
  if (startDay > endDay) throw new BusinessError('invalid-range', '开始日期不能晚于结束日期');
  if (daysBetween(startDay, endDay) + 1 > GOAL_MAX_RANGE_DAYS) {
    throw new BusinessError(
      'range-too-long',
      `目标日期范围不能超过 ${GOAL_MAX_RANGE_DAYS} 天`,
    );
  }
  const targetValue = finiteNumber(pick('targetValue'), '目标值');
  let targetValueMax: number | null = null;
  if (comparator === 'between') {
    const maxRaw = pick('targetValueMax');
    if (maxRaw === undefined || maxRaw === null) {
      throw new BusinessError('target-max-required', '区间目标必须填写目标上限');
    }
    targetValueMax = optionNumber(maxRaw, '目标上限');
    if (targetValueMax === null || targetValueMax < targetValue) {
      throw new BusinessError('invalid-target-max', '目标上限不能小于目标值');
    }
  } else {
    targetValueMax = null;
  }
  const notes = optionalTextField(
    hasField(record, 'notes') ? record.notes : existing?.notes,
    '目标备注',
    GOAL_NOTES_MAX_LENGTH,
  );
  const status = parseStatus(
    hasField(record, 'status') ? record.status : existing?.status,
    'active',
  );
  return {
    title,
    metricRef,
    comparator,
    targetValue,
    targetValueMax,
    period,
    startDay,
    endDay,
    status,
    notes,
  };
}

export function listGoals(
  db: DatabaseSync,
  timeZone: string,
  statusFilter?: string,
): GoalListResult {
  let status: GoalStatus | undefined;
  if (statusFilter !== undefined && statusFilter !== '') {
    if (!isEnumValue(statusFilter, GOAL_STATUSES)) {
      throw new BusinessError('invalid-status', `目标状态应为：${GOAL_STATUSES.join('/')}`);
    }
    status = statusFilter;
  }
  const today = currentLocalDay(timeZone);
  const priorities = readSourcePriorities(db);
  const rows = (
    status
      ? db
          .prepare(
            `${GOAL_SELECT} WHERE status = ? ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END, id DESC`,
          )
          .all(status)
      : db
          .prepare(
            `${GOAL_SELECT} ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END, id DESC`,
          )
          .all()
  ) as unknown as GoalRow[];
  const goals = rows.map((row) => rowToDto(db, row, today, timeZone, priorities));
  return { timezone: timeZone, today, count: goals.length, goals };
}

/** Validate a draft with the same rules used by the real goal write path. */
export function validateGoalInput(db: DatabaseSync, payload: unknown): unknown {
  return parseGoalInput(db, payload, undefined);
}

export function createGoal(
  db: DatabaseSync,
  timeZone: string,
  payload: unknown,
  source: string,
): GoalDto {
  if (!hasSource(db, source)) throw new BusinessError('unknown-source', `数据来源不存在：${source}`);
  const goal = parseGoalInput(db, payload, undefined);
  const concept = getConcept(db, goal.metricRef);
  if (!concept) throw new BusinessError('unknown-metric', `指标不存在：${goal.metricRef}`);
  const now = nowIso();
  const result = db
    .prepare(
      `INSERT INTO goals
         (title, domain, metric_ref, comparator, target_value, target_value_max, unit, period,
          start_day, end_day, status, source, batch_id, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
    )
    .run(
      goal.title,
      concept.domain,
      goal.metricRef,
      goal.comparator,
      goal.targetValue,
      goal.targetValueMax,
      concept.unit,
      goal.period,
      goal.startDay,
      goal.endDay,
      goal.status,
      source,
      goal.notes,
      now,
      now,
    );
  const row = getGoalRow(db, Number(result.lastInsertRowid));
  if (!row) throw new BusinessError('goal-not-found', '创建后无法读取目标', 500);
  return rowToDto(
    db,
    row,
    currentLocalDay(timeZone),
    timeZone,
    readSourcePriorities(db),
  );
}

export function updateGoal(
  db: DatabaseSync,
  timeZone: string,
  id: unknown,
  payload: unknown,
): GoalDto {
  const existing = readGoalRow(db, id);
  const goal = parseGoalInput(db, payload, existing);
  const concept = getConcept(db, goal.metricRef);
  if (!concept) throw new BusinessError('unknown-metric', `指标不存在：${goal.metricRef}`);
  db.prepare(
    `UPDATE goals
     SET title = ?, domain = ?, metric_ref = ?, comparator = ?, target_value = ?,
         target_value_max = ?, unit = ?, period = ?, start_day = ?, end_day = ?,
         status = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    goal.title,
    concept.domain,
    goal.metricRef,
    goal.comparator,
    goal.targetValue,
    goal.targetValueMax,
    concept.unit,
    goal.period,
    goal.startDay,
    goal.endDay,
    goal.status,
    goal.notes,
    nowIso(),
    Number(existing.id),
  );
  return rowToDto(
    db,
    readGoalRow(db, Number(existing.id)),
    currentLocalDay(timeZone),
    timeZone,
    readSourcePriorities(db),
  );
}

export function deleteGoal(db: DatabaseSync, id: unknown): { id: number } {
  const row = readGoalRow(db, id);
  db.prepare('DELETE FROM goals WHERE id = ?').run(Number(row.id));
  return { id: Number(row.id) };
}
