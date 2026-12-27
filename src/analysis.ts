import type { DatabaseSync } from 'node:sqlite';
import { addDays, currentLocalDay, dayStartEpoch, isValidDay } from './business/time.js';
import { getConcept, listSources, type ConceptRow } from './db.js';
import { localDay } from './source-merge.js';
import type { ResolvedConfig } from './types.js';

/**
 * PHA interpretation layer, Stage 1 (read-only, DS-lite).
 *
 * All analysis is derived from numeric observations in `observations` using the
 * same daily aggregation and per-day source-priority rules as the existing
 * trend endpoint. Nothing is written to the database and no derived
 * observations are materialized.
 *
 * Data-quality rules:
 * - The unit of observation is a local calendar day.
 * - Missing days are never imputed as zero.
 * - The minimum sample for descriptive inference is 7 observed/paired days.
 * - Between 7 and 29 days the result is marked "limited"; 30+ is "adequate".
 * - A correlation pairs two metrics only when both have a value from the same
 *   source on the same local day, then chooses the highest-priority common
 *   source. This avoids mixing numerator and denominator sources for derived
 *   metrics and reduces device-switch confounding.
 */

export const ANALYSIS_MIN_OBSERVED_DAYS = 7;
export const ANALYSIS_ADEQUATE_OBSERVED_DAYS = 30;
export const ANALYSIS_MAX_RANGE_DAYS = 366;
export const ANALYSIS_MIN_WEEKDAY_OBSERVATIONS = 3;
export const ANALYSIS_DERIVED_METRIC_IDS = ['sleep_deep_ratio'] as const;

export type AnalysisDataSufficiencyStatus = 'insufficient' | 'limited' | 'adequate';
export type AnalysisSourcePolicyMode =
  | 'highest-priority-per-day'
  | 'same-source-per-day'
  | 'single-source';

export interface AnalysisRange {
  from: string;
  to: string;
  timezone: string;
  calendarDays: number;
  includesToday: boolean;
  extendsBeyondToday: boolean;
  today: string;
}

export interface AnalysisDataSufficiency {
  status: AnalysisDataSufficiencyStatus;
  observed: number;
  unit: 'observed days' | 'paired days';
  minimum: number;
  adequate: number;
  message: string;
  weekdayMinimum?: number;
  weekdaysBelowMinimum?: string[];
}

export interface AnalysisReference {
  id: string;
  label: string;
  period: 'day' | 'week' | 'measurement';
  unit: string;
  min?: number;
  max?: number;
  source: string;
  url?: string;
  note?: string;
}

export interface AnalysisMetric {
  id: string;
  name: string;
  unit: string;
  agg: string;
  domain: string | null;
  valueKind: string | null;
  status: string | null;
  derived: boolean;
  formula?: string;
  components?: string[];
  description?: string;
}

export interface AnalysisSourcePolicy {
  mode: AnalysisSourcePolicyMode;
  source: string | null;
  note: string;
}

export interface AnalysisSourceDay {
  source: string;
  days: number;
}

export interface AnalysisStatsSummary {
  mean: number | null;
  median: number | null;
  standardDeviation: number | null;
  min: number | null;
  max: number | null;
}

export interface AnalysisTrend {
  slopePerDay: number | null;
  slopePerWeek: number | null;
  rSquared: number | null;
}

export interface AnalysisHalfRange {
  splitDay: string;
  firstHalf: { from: string; to: string; observedDays: number; mean: number | null };
  secondHalf: { from: string; to: string; observedDays: number; mean: number | null };
  changePercent: number | null;
  note: string;
}

export interface MetricStatsResult {
  ok: true;
  kind: 'metric_stats';
  metric: AnalysisMetric;
  range: AnalysisRange;
  sourcePolicy: AnalysisSourcePolicy;
  observedDays: number;
  rawRows: number;
  missingDays: number;
  coveragePercent: number;
  firstObservedDay: string | null;
  lastObservedDay: string | null;
  longestMissingRunDays: number;
  summary: AnalysisStatsSummary | null;
  trend: AnalysisTrend | null;
  halfRangeComparison: AnalysisHalfRange | null;
  dataSufficiency: AnalysisDataSufficiency;
  sources: AnalysisSourceDay[];
  references: AnalysisReference[];
  warnings: string[];
}

export interface AnalysisGroupMean {
  n: number;
  meanMetricA: number | null;
  meanMetricB: number | null;
}

export interface AnalysisGroupedMeans {
  splitBy: 'metric_a_median';
  medianA: number | null;
  lowerOrEqualMedian: AnalysisGroupMean;
  aboveMedian: AnalysisGroupMean;
}

export interface AnalysisSourceCorrelation {
  source: string;
  pairedDays: number;
  pearsonR: number | null;
  ci95: [number, number] | null;
  notComputedReason: string | null;
  dataSufficiency: AnalysisDataSufficiency;
}

export interface MetricCorrelationResult {
  ok: true;
  kind: 'metric_correlation';
  metrics: { a: AnalysisMetric; b: AnalysisMetric };
  range: AnalysisRange;
  sourcePolicy: AnalysisSourcePolicy;
  observedDaysA: number;
  observedDaysB: number;
  pairedDays: number;
  missingCalendarDays: number;
  coveragePercent: number;
  pearsonR: number | null;
  ci95: [number, number] | null;
  notComputedReason: string | null;
  groupedMeans: AnalysisGroupedMeans | null;
  bySource: AnalysisSourceCorrelation[];
  dataSufficiency: AnalysisDataSufficiency;
  sources: AnalysisSourceDay[];
  references: { a: AnalysisReference[]; b: AnalysisReference[] };
  warnings: string[];
}

export interface AnalysisWeekdayGroup {
  weekday: number;
  name: string;
  n: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

export interface AnalysisWeekdayWeekend {
  weekday: { n: number; mean: number | null; median: number | null };
  weekend: { n: number; mean: number | null; median: number | null };
  weekendMinusWeekdayMean: number | null;
}

export interface WeekdayPatternResult {
  ok: true;
  kind: 'weekday_pattern';
  metric: AnalysisMetric;
  range: AnalysisRange;
  sourcePolicy: AnalysisSourcePolicy;
  observedDays: number;
  rawRows: number;
  missingDays: number;
  coveragePercent: number;
  weekdays: AnalysisWeekdayGroup[];
  weekdayWeekend: AnalysisWeekdayWeekend;
  dataSufficiency: AnalysisDataSufficiency;
  sources: AnalysisSourceDay[];
  references: AnalysisReference[];
  warnings: string[];
}

interface DerivedMetricDefinition {
  id: string;
  name: string;
  unit: string;
  agg: string;
  domain: string;
  formula: string;
  components: [string, string];
  description: string;
}

const DERIVED_METRICS = new Map<string, DerivedMetricDefinition>([
  [
    'sleep_deep_ratio',
    {
      id: 'sleep_deep_ratio',
      name: '深睡眠占比',
      unit: '%',
      agg: 'ratio',
      domain: 'sleep',
      formula: 'sleep_deep / sleep_asleep * 100',
      components: ['sleep_deep', 'sleep_asleep'],
      description:
        'Derived metric: deep-sleep minutes divided by total asleep minutes, times 100, using the same local day and source.',
    },
  ],
]);

const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

interface RawObservation {
  id: number;
  ts: number;
  value: number;
  source: string;
}

interface DailyAggregate {
  value: number;
  rows: number;
}

type DailySourceMap = Map<string, Map<string, DailyAggregate>>;

interface LoadedBaseData {
  daily: Map<string, DailySourceMap>;
  concepts: Map<string, ConceptRow>;
}

interface MetricSeriesPoint {
  day: string;
  value: number;
  source: string;
  rows: number;
}

interface PairedPoint {
  day: string;
  source: string;
  a: number;
  b: number;
}

interface PearsonOutcome {
  value: number | null;
  reason: string | null;
}

/**
 * Built-in population / screening references. These are context for the
 * assistant, not diagnoses and not personalized treatment targets. Every rule
 * names its source and carries a cautionary note.
 */
const BUILT_IN_REFERENCES = new Map<string, AnalysisReference[]>([
  [
    'steps',
    [
      {
        id: 'cn-dietary-guidelines-2022-activity',
        label: 'Adult daily activity reference (steps)',
        period: 'day',
        unit: '步',
        min: 6000,
        source: '《中国居民膳食指南（2022）》准则二',
        url: 'https://en.chinacdc.cn/health_topics/nutrition_health/202206/t20220616_259702.html',
        note: 'The guideline says active physical activity is preferably 6,000 steps per day (“主动身体活动最好每天6,000步”). It is population guidance, not a hard cutoff or individualized prescription; device counting methods vary.',
      },
    ],
  ],
  [
    'sleep_asleep',
    [
      {
        id: 'aasm-srs-2015-sleep-duration',
        label: 'Adult sleep duration (7-9 hours)',
        period: 'day',
        unit: '分钟',
        min: 420,
        max: 540,
        source: 'AASM/SRS 2015 adult sleep duration consensus',
        url: 'https://aasm.org/resources/pdf/pressroom/adult-sleep-duration-consensus.pdf',
        note: 'Recommendation for healthy adults; individual sleep needs vary with age, health, and circumstances. Consumer sleep tracking is an estimate.',
      },
    ],
  ],
  [
    'sleep_deep_ratio',
    [
      {
        id: 'project-deep-sleep-share',
        label: 'Deep sleep share reference (project-level)',
        period: 'day',
        unit: '%',
        min: 20,
        max: 25,
        source: 'Angelica PHA design reference (project-level)',
        note: 'Project reference range of 20-25% of total sleep; not a clinical diagnostic threshold. Consumer wearables differ in sleep staging, so compare trends and source consistency rather than treating a single night as meaningful.',
      },
    ],
  ],
  [
    'exercise_time',
    [
      {
        id: 'cn-dietary-guidelines-2022-exercise',
        label: 'Adult physical activity (weekly)',
        period: 'week',
        unit: '分钟',
        min: 150,
        source: '《中国居民膳食指南（2022）》准则二',
        url: 'https://en.chinacdc.cn/health_topics/nutrition_health/202206/t20220616_259702.html',
        note: 'At least five days of moderate-intensity activity per week, accumulating at least 150 minutes (or equivalent-intensity activity). The analysis tool returns daily values; sum complete days for a week before comparing with this weekly reference.',
      },
    ],
  ],
  [
    'body_mass_index',
    [
      {
        id: 'cn-adult-bmi-screening',
        label: 'Chinese adult BMI screening range',
        period: 'measurement',
        unit: 'kg/m²',
        min: 18.5,
        max: 23.9,
        source: 'WS/T 428-2013《成人体重判定》',
        note: 'Chinese adult screening bands: <18.5 偏低, 18.5-23.9 正常, 24.0-27.9 超重, >=28.0 肥胖. BMI is a screening measure, not a diagnosis; body composition and individual context matter.',
      },
    ],
  ],
]);

function round(value: number | null, digits = 4): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  const result = Math.round((value + Number.EPSILON) * factor) / factor;
  return result === 0 ? 0 : result;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? null;
  const lower = sorted[middle - 1];
  const upper = sorted[middle];
  if (lower === undefined || upper === undefined) return null;
  return (lower + upper) / 2;
}

function sampleStandardDeviation(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = average(values);
  if (mean === null) return null;
  const variance =
    values.reduce((total, value) => total + (value - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function dayOrdinal(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, date) / 86400000);
}

function weekdayIndex(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  const utcDay = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return (utcDay + 6) % 7;
}

function validateRange(fromInput: string, toInput: string, timezone: string): AnalysisRange {
  const from = fromInput.trim();
  const to = toInput.trim();
  if (!isValidDay(from)) throw new Error('from must be a valid YYYY-MM-DD date');
  if (!isValidDay(to)) throw new Error('to must be a valid YYYY-MM-DD date');
  if (from > to) throw new Error('from must be on or before to');
  const calendarDays = dayOrdinal(to) - dayOrdinal(from) + 1;
  if (calendarDays > ANALYSIS_MAX_RANGE_DAYS) {
    throw new Error(`date range is too large: maximum ${ANALYSIS_MAX_RANGE_DAYS} calendar days`);
  }
  const today = currentLocalDay(timezone);
  return {
    from,
    to,
    timezone,
    calendarDays,
    includesToday: from <= today && today <= to,
    extendsBeyondToday: to > today,
    today,
  };
}

function normalizeSource(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function loadSourcePriorities(db: DatabaseSync): Map<string, number> {
  const priorities = new Map<string, number>();
  for (const source of listSources(db)) {
    priorities.set(source.id, Number(source.source_priority));
  }
  return priorities;
}

function assertKnownSource(source: string | undefined, priorities: Map<string, number>): void {
  if (source !== undefined && !priorities.has(source)) {
    throw new Error(`unknown source: ${source}`);
  }
}

function metricFromConcept(concept: ConceptRow): AnalysisMetric {
  return {
    id: concept.id,
    name: concept.name,
    unit: concept.unit,
    agg: concept.agg,
    domain: concept.domain,
    valueKind: concept.value_kind,
    status: concept.status,
    derived: false,
  };
}

function resolveMetric(db: DatabaseSync, metricInput: string): AnalysisMetric {
  const id = metricInput.trim();
  if (id.length === 0) throw new Error('metric must not be empty');
  const concept = getConcept(db, id);
  if (concept) return metricFromConcept(concept);
  const derived = DERIVED_METRICS.get(id);
  if (derived) {
    return {
      id: derived.id,
      name: derived.name,
      unit: derived.unit,
      agg: derived.agg,
      domain: derived.domain,
      valueKind: 'continuous',
      status: null,
      derived: true,
      formula: derived.formula,
      components: [...derived.components],
      description: derived.description,
    };
  }
  const derivedList = ANALYSIS_DERIVED_METRIC_IDS.join(', ');
  throw new Error(
    `unknown metric: ${id}; use angelica_list_concepts to find concept ids; derived metrics available: ${derivedList}`,
  );
}

function collectBaseMetricIds(metrics: AnalysisMetric[]): string[] {
  const ids = new Set<string>();
  for (const metric of metrics) {
    if (metric.derived) {
      for (const component of metric.components ?? []) ids.add(component);
    } else {
      ids.add(metric.id);
    }
  }
  return [...ids];
}

function aggregateRows(rows: RawObservation[], agg: string): DailyAggregate {
  if (agg === 'last') {
    return { value: rows[rows.length - 1]?.value ?? 0, rows: rows.length };
  }
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (agg === 'sum') return { value: total, rows: rows.length };
  return { value: rows.length > 0 ? total / rows.length : 0, rows: rows.length };
}

function loadBaseDaily(
  db: DatabaseSync,
  config: ResolvedConfig,
  baseIds: string[],
  range: AnalysisRange,
  sourceFilter: string | undefined,
): LoadedBaseData {
  const start = dayStartEpoch(range.from, config.timezone);
  const end = dayStartEpoch(addDays(range.to, 1), config.timezone);
  const concepts = new Map<string, ConceptRow>();
  const daily = new Map<string, DailySourceMap>();

  for (const id of baseIds) {
    const concept = getConcept(db, id);
    if (!concept) throw new Error(`metric component not found: ${id}`);
    concepts.set(id, concept);

    const params: Array<string | number> = [id, start, end];
    let where =
      'concept_id = ? AND superseded = 0 AND value IS NOT NULL AND ts >= ? AND ts < ?';
    if (sourceFilter !== undefined) {
      where += ' AND source = ?';
      params.push(sourceFilter);
    }
    const rawRows = db
      .prepare(
        `SELECT id, ts, value, source
         FROM observations
         WHERE ${where}
         ORDER BY ts ASC, id ASC`,
      )
      .all(...params) as unknown as Array<{
      id: number | bigint;
      ts: number | bigint;
      value: number | bigint;
      source: string;
    }>;

    const byDay = new Map<string, Map<string, RawObservation[]>>();
    for (const raw of rawRows) {
      const ts = Number(raw.ts);
      const value = Number(raw.value);
      if (!Number.isFinite(ts) || !Number.isFinite(value)) continue;
      const day = localDay(ts, config.timezone);
      if (day < range.from || day > range.to) continue;
      const source = String(raw.source);
      let sourceMap = byDay.get(day);
      if (!sourceMap) {
        sourceMap = new Map();
        byDay.set(day, sourceMap);
      }
      const list = sourceMap.get(source) ?? [];
      list.push({ id: Number(raw.id), ts, value, source });
      sourceMap.set(source, list);
    }

    const dayMap: DailySourceMap = new Map();
    for (const day of [...byDay.keys()].sort()) {
      const sourceMap = byDay.get(day);
      if (!sourceMap) continue;
      const out = new Map<string, DailyAggregate>();
      for (const [source, sourceRows] of sourceMap) {
        out.set(source, aggregateRows(sourceRows, concept.agg));
      }
      dayMap.set(day, out);
    }
    daily.set(id, dayMap);
  }

  return { daily, concepts };
}

function buildDerivedDaily(
  definition: DerivedMetricDefinition,
  baseDaily: Map<string, DailySourceMap>,
): DailySourceMap {
  const numeratorId = definition.components[0];
  const denominatorId = definition.components[1];
  const numeratorDaily = baseDaily.get(numeratorId);
  const denominatorDaily = baseDaily.get(denominatorId);
  const result: DailySourceMap = new Map();
  if (!numeratorDaily || !denominatorDaily) return result;

  for (const [day, numeratorSources] of numeratorDaily) {
    const denominatorSources = denominatorDaily.get(day);
    if (!denominatorSources) continue;
    const values = new Map<string, DailyAggregate>();
    for (const [source, numerator] of numeratorSources) {
      const denominator = denominatorSources.get(source);
      if (!denominator || !(denominator.value > 0)) continue;
      const ratio = (numerator.value / denominator.value) * 100;
      if (!Number.isFinite(ratio)) continue;
      values.set(source, { value: ratio, rows: numerator.rows + denominator.rows });
    }
    if (values.size > 0) result.set(day, values);
  }
  return result;
}

function metricDaily(
  metric: AnalysisMetric,
  loaded: LoadedBaseData,
): DailySourceMap {
  if (!metric.derived) {
    const map = loaded.daily.get(metric.id);
    if (!map) throw new Error(`metric data not loaded: ${metric.id}`);
    return map;
  }
  const definition = DERIVED_METRICS.get(metric.id);
  if (!definition) throw new Error(`unknown derived metric: ${metric.id}`);
  return buildDerivedDaily(definition, loaded.daily);
}

function selectDailySeries(
  daily: DailySourceMap,
  priorities: Map<string, number>,
  sourceFilter: string | undefined,
): MetricSeriesPoint[] {
  const result: MetricSeriesPoint[] = [];
  for (const day of [...daily.keys()].sort()) {
    const sources = daily.get(day);
    if (!sources) continue;
    let chosen: { source: string; aggregate: DailyAggregate } | null = null;
    if (sourceFilter !== undefined) {
      const aggregate = sources.get(sourceFilter);
      if (aggregate) chosen = { source: sourceFilter, aggregate };
    } else {
      for (const [source, aggregate] of sources) {
        if (!chosen) {
          chosen = { source, aggregate };
          continue;
        }
        const priority = priorities.get(source) ?? 0;
        const bestPriority = priorities.get(chosen.source) ?? 0;
        if (priority > bestPriority || (priority === bestPriority && source < chosen.source)) {
          chosen = { source, aggregate };
        }
      }
    }
    if (chosen) {
      result.push({
        day,
        value: chosen.aggregate.value,
        source: chosen.source,
        rows: chosen.aggregate.rows,
      });
    }
  }
  return result;
}

function pairDailySeries(
  aDaily: DailySourceMap,
  bDaily: DailySourceMap,
  priorities: Map<string, number>,
  sourceFilter: string | undefined,
): PairedPoint[] {
  const days = new Set<string>([...aDaily.keys(), ...bDaily.keys()]);
  const pairs: PairedPoint[] = [];
  for (const day of [...days].sort()) {
    const aSources = aDaily.get(day);
    const bSources = bDaily.get(day);
    if (!aSources || !bSources) continue;
    let chosen: { source: string; a: DailyAggregate; b: DailyAggregate } | null = null;
    if (sourceFilter !== undefined) {
      const a = aSources.get(sourceFilter);
      const b = bSources.get(sourceFilter);
      if (a && b) chosen = { source: sourceFilter, a, b };
    } else {
      for (const [source, a] of aSources) {
        const b = bSources.get(source);
        if (!b) continue;
        if (!chosen) {
          chosen = { source, a, b };
          continue;
        }
        const priority = priorities.get(source) ?? 0;
        const bestPriority = priorities.get(chosen.source) ?? 0;
        if (priority > bestPriority || (priority === bestPriority && source < chosen.source)) {
          chosen = { source, a, b };
        }
      }
    }
    if (chosen) {
      pairs.push({
        day,
        source: chosen.source,
        a: chosen.a.value,
        b: chosen.b.value,
      });
    }
  }
  return pairs;
}

function countBySource(items: Array<{ source: string }>): AnalysisSourceDay[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.source, (counts.get(item.source) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([source, days]) => ({ source, days }))
    .sort((a, b) => b.days - a.days || a.source.localeCompare(b.source));
}

function rangeWarnings(range: AnalysisRange, sampleDays: number): string[] {
  const warnings: string[] = [];
  if (range.includesToday) {
    warnings.push(
      `The requested range includes today (${range.today}, ${range.timezone}); today's daily aggregate may be incomplete.`,
    );
  }
  if (range.extendsBeyondToday) {
    warnings.push(
      `The requested range extends beyond today (${range.today}); future dates have no observations.`,
    );
  }
  if (
    sampleDays > 0 &&
    sampleDays < range.calendarDays &&
    sampleDays / range.calendarDays < 0.5
  ) {
    warnings.push(
      'The observed sample covers less than 50% of the requested calendar days; missing days are excluded from statistics, not treated as zero.',
    );
  }
  return warnings;
}

function sourceWarnings(sources: AnalysisSourceDay[]): string[] {
  if (sources.length <= 1) return [];
  const detail = sources.map((source) => `${source.source}: ${source.days}`).join(', ');
  return [
    `Selected daily values use multiple sources (${detail}); source changes can confound comparisons. Use the optional source argument to isolate one source.`,
  ];
}

function sourcePolicy(
  mode: AnalysisSourcePolicyMode,
  source: string | undefined,
  note: string,
): AnalysisSourcePolicy {
  return { mode, source: source ?? null, note };
}

function buildDaySufficiency(
  observed: number,
  unit: 'observed days' | 'paired days',
): AnalysisDataSufficiency {
  let status: AnalysisDataSufficiencyStatus;
  if (observed < ANALYSIS_MIN_OBSERVED_DAYS) status = 'insufficient';
  else if (observed < ANALYSIS_ADEQUATE_OBSERVED_DAYS) status = 'limited';
  else status = 'adequate';
  const message =
    status === 'insufficient'
      ? `Insufficient sample: ${observed} ${unit} (minimum ${ANALYSIS_MIN_OBSERVED_DAYS}). Do not draw conclusions from this result.`
      : status === 'limited'
        ? `Limited sample: ${observed} ${unit} (fewer than ${ANALYSIS_ADEQUATE_OBSERVED_DAYS}). Estimates may be unstable; treat this as exploratory.`
        : `Adequate sample size for descriptive analysis: ${observed} ${unit}.`;
  return {
    status,
    observed,
    unit,
    minimum: ANALYSIS_MIN_OBSERVED_DAYS,
    adequate: ANALYSIS_ADEQUATE_OBSERVED_DAYS,
    message,
  };
}

function buildWeekdaySufficiency(
  observed: number,
  weekdaysBelowMinimum: string[],
): AnalysisDataSufficiency {
  let status: AnalysisDataSufficiencyStatus;
  if (observed < ANALYSIS_MIN_OBSERVED_DAYS) status = 'insufficient';
  else if (observed < ANALYSIS_ADEQUATE_OBSERVED_DAYS || weekdaysBelowMinimum.length > 0) {
    status = 'limited';
  } else status = 'adequate';
  const message =
    status === 'insufficient'
      ? `Insufficient sample: ${observed} observed days (minimum ${ANALYSIS_MIN_OBSERVED_DAYS}). Do not draw conclusions from this result.`
      : status === 'limited'
        ? `Limited sample for a weekday pattern: ${observed} observed days or fewer than ${ANALYSIS_MIN_WEEKDAY_OBSERVATIONS} observations in at least one weekday. Treat weekday differences as exploratory.`
        : `Adequate sample for a descriptive weekday pattern: ${observed} observed days with at least ${ANALYSIS_MIN_WEEKDAY_OBSERVATIONS} observations per weekday.`;
  return {
    status,
    observed,
    unit: 'observed days',
    minimum: ANALYSIS_MIN_OBSERVED_DAYS,
    adequate: ANALYSIS_ADEQUATE_OBSERVED_DAYS,
    message,
    weekdayMinimum: ANALYSIS_MIN_WEEKDAY_OBSERVATIONS,
    weekdaysBelowMinimum,
  };
}

function buildReferences(metric: AnalysisMetric, concept: ConceptRow | undefined): AnalysisReference[] {
  const references = [...(BUILT_IN_REFERENCES.get(metric.id) ?? [])];
  if (concept?.ref_range) {
    try {
      const parsed = JSON.parse(concept.ref_range) as Record<string, unknown>;
      const low = typeof parsed.low === 'number' && Number.isFinite(parsed.low) ? parsed.low : undefined;
      const high =
        typeof parsed.high === 'number' && Number.isFinite(parsed.high) ? parsed.high : undefined;
      if (low !== undefined || high !== undefined) {
        references.push({
          id: 'concept-ref-range',
          label: 'Concept reference range (user-supplied)',
          period: 'measurement',
          unit: concept.unit,
          ...(low !== undefined ? { min: low } : {}),
          ...(high !== undefined ? { max: high } : {}),
          source: 'concept.ref_range',
          note: 'Reference range stored on the concept row; interpret in the context in which it was entered.',
        });
      }
    } catch {
      // Invalid stored JSON is ignored in analysis output rather than failing the tool.
    }
  }
  return references;
}

function summarizeValues(values: number[]): AnalysisStatsSummary | null {
  if (values.length === 0) return null;
  const sd = sampleStandardDeviation(values);
  return {
    mean: round(average(values)),
    median: round(medianOf(values)),
    standardDeviation: round(sd),
    min: round(Math.min(...values)),
    max: round(Math.max(...values)),
  };
}

function linearTrend(points: MetricSeriesPoint[], from: string): AnalysisTrend | null {
  const n = points.length;
  if (n < 3) return null;
  const base = dayOrdinal(from);
  const xs = points.map((point) => dayOrdinal(point.day) - base);
  const ys = points.map((point) => point.value);
  const meanX = average(xs);
  const meanY = average(ys);
  if (meanX === null || meanY === null) return null;
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (let index = 0; index < n; index += 1) {
    const dx = (xs[index] ?? 0) - meanX;
    const dy = (ys[index] ?? 0) - meanY;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }
  if (varianceX <= 0) return null;
  const slope = covariance / varianceX;
  const rSquared = varianceY > 0 ? (covariance * covariance) / (varianceX * varianceY) : null;
  return {
    slopePerDay: round(slope),
    slopePerWeek: round(slope * 7),
    rSquared: round(rSquared),
  };
}

function compareHalves(points: MetricSeriesPoint[], range: AnalysisRange): AnalysisHalfRange | null {
  if (range.calendarDays < 2) return null;
  const half = Math.floor(range.calendarDays / 2);
  if (half < 1) return null;
  const splitDay = addDays(range.from, half);
  const first = points.filter((point) => point.day < splitDay);
  const second = points.filter((point) => point.day >= splitDay);
  if (first.length === 0 || second.length === 0) return null;
  const firstMean = average(first.map((point) => point.value));
  const secondMean = average(second.map((point) => point.value));
  if (firstMean === null || secondMean === null) return null;
  return {
    splitDay,
    firstHalf: {
      from: range.from,
      to: addDays(splitDay, -1),
      observedDays: first.length,
      mean: round(firstMean),
    },
    secondHalf: {
      from: splitDay,
      to: range.to,
      observedDays: second.length,
      mean: round(secondMean),
    },
    changePercent:
      firstMean === 0
        ? null
        : round(((secondMean - firstMean) / Math.abs(firstMean)) * 100, 2),
    note: 'Descriptive comparison of the first and second halves of the requested range; not month-over-month or year-over-year.',
  };
}

function longestMissingRun(range: AnalysisRange, points: MetricSeriesPoint[]): number {
  const observed = new Set(points.map((point) => point.day));
  let current = 0;
  let longest = 0;
  for (let offset = 0; offset < range.calendarDays; offset += 1) {
    if (observed.has(addDays(range.from, offset))) {
      current = 0;
    } else {
      current += 1;
      if (current > longest) longest = current;
    }
  }
  return longest;
}

function pearson(pairs: PairedPoint[]): PearsonOutcome {
  const n = pairs.length;
  if (n < 3) return { value: null, reason: 'too few paired days' };
  const xs = pairs.map((pair) => pair.a);
  const ys = pairs.map((pair) => pair.b);
  const meanX = average(xs);
  const meanY = average(ys);
  if (meanX === null || meanY === null) return { value: null, reason: 'no paired data' };
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (let index = 0; index < n; index += 1) {
    const dx = (xs[index] ?? 0) - meanX;
    const dy = (ys[index] ?? 0) - meanY;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }
  if (varianceX <= 0 || varianceY <= 0) {
    return { value: null, reason: 'zero variance' };
  }
  const r = covariance / Math.sqrt(varianceX * varianceY);
  return { value: Math.max(-1, Math.min(1, r)), reason: null };
}

function fisherCi(r: number, n: number): [number, number] | null {
  if (n <= 3) return null;
  const z = Math.atanh(Math.max(-0.999999, Math.min(0.999999, r)));
  const standardError = 1 / Math.sqrt(n - 3);
  const lower = Math.tanh(z - 1.959963984540054 * standardError);
  const upper = Math.tanh(z + 1.959963984540054 * standardError);
  return [round(lower) ?? lower, round(upper) ?? upper];
}

function groupedMeans(pairs: PairedPoint[]): AnalysisGroupedMeans | null {
  if (pairs.length === 0) return null;
  const medianA = medianOf(pairs.map((pair) => pair.a));
  if (medianA === null) return null;
  const lowerOrEqual = pairs.filter((pair) => pair.a <= medianA);
  const above = pairs.filter((pair) => pair.a > medianA);
  return {
    splitBy: 'metric_a_median',
    medianA: round(medianA),
    lowerOrEqualMedian: {
      n: lowerOrEqual.length,
      meanMetricA: round(average(lowerOrEqual.map((pair) => pair.a))),
      meanMetricB: round(average(lowerOrEqual.map((pair) => pair.b))),
    },
    aboveMedian: {
      n: above.length,
      meanMetricA: round(average(above.map((pair) => pair.a))),
      meanMetricB: round(average(above.map((pair) => pair.b))),
    },
  };
}

function weekdaySummary(points: MetricSeriesPoint[]): {
  weekdays: AnalysisWeekdayGroup[];
  weekdayWeekend: AnalysisWeekdayWeekend;
  belowMinimum: string[];
} {
  const grouped = WEEKDAY_NAMES.map(() => [] as number[]);
  for (const point of points) {
    grouped[weekdayIndex(point.day)]?.push(point.value);
  }
  const weekdays = WEEKDAY_NAMES.map((name, index) => {
    const values = grouped[index] ?? [];
    return {
      weekday: index + 1,
      name,
      n: values.length,
      mean: round(average(values)),
      median: round(medianOf(values)),
      min: values.length > 0 ? round(Math.min(...values)) : null,
      max: values.length > 0 ? round(Math.max(...values)) : null,
    };
  });
  const weekdayValues = [0, 1, 2, 3, 4].flatMap((index) => grouped[index] ?? []);
  const weekendValues = [5, 6].flatMap((index) => grouped[index] ?? []);
  const weekdayMean = average(weekdayValues);
  const weekendMean = average(weekendValues);
  const belowMinimum = weekdays
    .filter((group) => group.n > 0 && group.n < ANALYSIS_MIN_WEEKDAY_OBSERVATIONS)
    .map((group) => group.name);
  return {
    weekdays,
    weekdayWeekend: {
      weekday: {
        n: weekdayValues.length,
        mean: round(weekdayMean),
        median: round(medianOf(weekdayValues)),
      },
      weekend: {
        n: weekendValues.length,
        mean: round(weekendMean),
        median: round(medianOf(weekendValues)),
      },
      weekendMinusWeekdayMean:
        weekdayMean !== null && weekendMean !== null ? round(weekendMean - weekdayMean) : null,
    },
    belowMinimum,
  };
}

function assertDifferentMetrics(metricA: string, metricB: string): void {
  if (metricA.trim() === metricB.trim()) {
    throw new Error('metric_a and metric_b must be different metrics');
  }
}

function baseDataForMetrics(
  db: DatabaseSync,
  config: ResolvedConfig,
  metrics: AnalysisMetric[],
  range: AnalysisRange,
  sourceFilter: string | undefined,
): LoadedBaseData {
  const baseIds = collectBaseMetricIds(metrics);
  return loadBaseDaily(db, config, baseIds, range, sourceFilter);
}

export function analyzeMetricStats(
  db: DatabaseSync,
  config: ResolvedConfig,
  input: { metric: string; from: string; to: string; source?: string },
): MetricStatsResult {
  const range = validateRange(input.from, input.to, config.timezone);
  const sourceFilter = normalizeSource(input.source);
  const priorities = loadSourcePriorities(db);
  assertKnownSource(sourceFilter, priorities);
  const metric = resolveMetric(db, input.metric);
  const loaded = baseDataForMetrics(db, config, [metric], range, sourceFilter);
  const daily = metricDaily(metric, loaded);
  const points = selectDailySeries(daily, priorities, sourceFilter);
  const sources = countBySource(points);
  const values = points.map((point) => point.value);
  const observedDays = points.length;
  const missingDays = range.calendarDays - observedDays;
  const warnings = rangeWarnings(range, observedDays);
  if (observedDays === 0) {
    warnings.push('No numeric observations were found for this metric/source/range.');
  }
  warnings.push(...sourceWarnings(sources));
  return {
    ok: true,
    kind: 'metric_stats',
    metric,
    range,
    sourcePolicy: sourcePolicy(
      sourceFilter !== undefined ? 'single-source' : 'highest-priority-per-day',
      sourceFilter,
      sourceFilter !== undefined
        ? `Only source "${sourceFilter}" is used.`
        : 'For each local day, use the highest-priority source with data (ties are resolved by source id); source changes can reduce comparability.',
    ),
    observedDays,
    rawRows: points.reduce((total, point) => total + point.rows, 0),
    missingDays,
    coveragePercent: round((observedDays / range.calendarDays) * 100, 1) ?? 0,
    firstObservedDay: points[0]?.day ?? null,
    lastObservedDay: points[points.length - 1]?.day ?? null,
    longestMissingRunDays: longestMissingRun(range, points),
    summary: summarizeValues(values),
    trend: linearTrend(points, range.from),
    halfRangeComparison: compareHalves(points, range),
    dataSufficiency: buildDaySufficiency(observedDays, 'observed days'),
    sources,
    references: buildReferences(metric, loaded.concepts.get(metric.id)),
    warnings,
  };
}

export function analyzeMetricCorrelation(
  db: DatabaseSync,
  config: ResolvedConfig,
  input: { metricA: string; metricB: string; from: string; to: string; source?: string },
): MetricCorrelationResult {
  assertDifferentMetrics(input.metricA, input.metricB);
  const range = validateRange(input.from, input.to, config.timezone);
  const sourceFilter = normalizeSource(input.source);
  const priorities = loadSourcePriorities(db);
  assertKnownSource(sourceFilter, priorities);
  const metricA = resolveMetric(db, input.metricA);
  const metricB = resolveMetric(db, input.metricB);
  const loaded = baseDataForMetrics(db, config, [metricA, metricB], range, sourceFilter);
  const dailyA = metricDaily(metricA, loaded);
  const dailyB = metricDaily(metricB, loaded);
  const pairs = pairDailySeries(dailyA, dailyB, priorities, sourceFilter);
  const observedA = selectDailySeries(dailyA, priorities, sourceFilter).length;
  const observedB = selectDailySeries(dailyB, priorities, sourceFilter).length;
  const sources = countBySource(pairs);
  const pairedDays = pairs.length;
  const outcome = pearson(pairs);
  const canCompute = pairedDays >= ANALYSIS_MIN_OBSERVED_DAYS && outcome.value !== null;
  const pearsonR = canCompute ? round(outcome.value) : null;
  const ci95 = canCompute && outcome.value !== null ? fisherCi(outcome.value, pairedDays) : null;
  let notComputedReason: string | null = null;
  if (pearsonR === null) {
    if (pairedDays < ANALYSIS_MIN_OBSERVED_DAYS) {
      notComputedReason = `Insufficient paired days (${pairedDays} < ${ANALYSIS_MIN_OBSERVED_DAYS}); correlation not computed.`;
    } else {
      notComputedReason = outcome.reason ?? 'correlation could not be computed';
    }
  }
  const bySource: AnalysisSourceCorrelation[] =
    sources.length > 1
      ? sources.map((source) => {
          const subset = pairs.filter((pair) => pair.source === source.source);
          const sourceOutcome = pearson(subset);
          const sourceCanCompute =
            subset.length >= ANALYSIS_MIN_OBSERVED_DAYS && sourceOutcome.value !== null;
          return {
            source: source.source,
            pairedDays: subset.length,
            pearsonR: sourceCanCompute ? round(sourceOutcome.value) : null,
            ci95:
              sourceCanCompute && sourceOutcome.value !== null
                ? fisherCi(sourceOutcome.value, subset.length)
                : null,
            notComputedReason:
              sourceCanCompute
                ? null
                : subset.length < ANALYSIS_MIN_OBSERVED_DAYS
                  ? `Insufficient paired days (${subset.length} < ${ANALYSIS_MIN_OBSERVED_DAYS}).`
                  : (sourceOutcome.reason ?? 'correlation could not be computed'),
            dataSufficiency: buildDaySufficiency(subset.length, 'paired days'),
          };
        })
      : [];

  const warnings = rangeWarnings(range, pairedDays);
  if (observedA === 0 || observedB === 0) {
    warnings.push('No numeric observations were found for one or both metrics/source/range.');
  } else if (pairedDays === 0) {
    warnings.push('No local day has values for both metrics from the same source in this range.');
  }
  if (notComputedReason !== null && pairedDays > 0) warnings.push(notComputedReason);
  warnings.push(...sourceWarnings(sources));
  warnings.push(
    'Pearson correlation is a descriptive association, not causation. Daily health data may be autocorrelated and confounded by trends, seasons, and source changes; the Fisher confidence interval is exploratory.',
  );
  return {
    ok: true,
    kind: 'metric_correlation',
    metrics: { a: metricA, b: metricB },
    range,
    sourcePolicy: sourcePolicy(
      sourceFilter !== undefined ? 'single-source' : 'same-source-per-day',
      sourceFilter,
      sourceFilter !== undefined
        ? `Only source "${sourceFilter}" is used for both metrics.`
        : 'For each local day, use only sources that have both metrics, then choose the highest-priority common source (ties are resolved by source id).',
    ),
    observedDaysA: observedA,
    observedDaysB: observedB,
    pairedDays,
    missingCalendarDays: range.calendarDays - pairedDays,
    coveragePercent: round((pairedDays / range.calendarDays) * 100, 1) ?? 0,
    pearsonR,
    ci95,
    notComputedReason,
    groupedMeans: groupedMeans(pairs),
    bySource,
    dataSufficiency: buildDaySufficiency(pairedDays, 'paired days'),
    sources,
    references: {
      a: buildReferences(metricA, loaded.concepts.get(metricA.id)),
      b: buildReferences(metricB, loaded.concepts.get(metricB.id)),
    },
    warnings,
  };
}

export function analyzeWeekdayPattern(
  db: DatabaseSync,
  config: ResolvedConfig,
  input: { metric: string; from: string; to: string; source?: string },
): WeekdayPatternResult {
  const range = validateRange(input.from, input.to, config.timezone);
  const sourceFilter = normalizeSource(input.source);
  const priorities = loadSourcePriorities(db);
  assertKnownSource(sourceFilter, priorities);
  const metric = resolveMetric(db, input.metric);
  const loaded = baseDataForMetrics(db, config, [metric], range, sourceFilter);
  const daily = metricDaily(metric, loaded);
  const points = selectDailySeries(daily, priorities, sourceFilter);
  const sources = countBySource(points);
  const observedDays = points.length;
  const { weekdays, weekdayWeekend, belowMinimum } = weekdaySummary(points);
  const warnings = rangeWarnings(range, observedDays);
  if (observedDays === 0) {
    warnings.push('No numeric observations were found for this metric/source/range.');
  }
  if (belowMinimum.length > 0) {
    warnings.push(
      `These weekdays have fewer than ${ANALYSIS_MIN_WEEKDAY_OBSERVATIONS} observations: ${belowMinimum.join(', ')}. Their means are unstable.`,
    );
  }
  warnings.push(...sourceWarnings(sources));
  warnings.push(
    'Weekday patterns are descriptive; month, season, and changing data sources can confound comparisons between weekdays.',
  );
  return {
    ok: true,
    kind: 'weekday_pattern',
    metric,
    range,
    sourcePolicy: sourcePolicy(
      sourceFilter !== undefined ? 'single-source' : 'highest-priority-per-day',
      sourceFilter,
      sourceFilter !== undefined
        ? `Only source "${sourceFilter}" is used.`
        : 'For each local day, use the highest-priority source with data (ties are resolved by source id); source changes can reduce comparability.',
    ),
    observedDays,
    rawRows: points.reduce((total, point) => total + point.rows, 0),
    missingDays: range.calendarDays - observedDays,
    coveragePercent: round((observedDays / range.calendarDays) * 100, 1) ?? 0,
    weekdays,
    weekdayWeekend,
    dataSufficiency: buildWeekdaySufficiency(observedDays, belowMinimum),
    sources,
    references: buildReferences(metric, loaded.concepts.get(metric.id)),
    warnings,
  };
}
