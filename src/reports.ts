import type { DatabaseSync } from 'node:sqlite';
import {
  ANALYSIS_MIN_OBSERVED_DAYS,
  analyzeMetricCorrelation,
  analyzeMetricStats,
  type AnalysisDataSufficiencyStatus,
  type AnalysisSourceDay,
  type AnalysisStatsSummary,
} from './analysis.js';
import { BusinessError } from './business/errors.js';
import { getDietDay, type NutritionTotals } from './business/diet.js';
import { getTrainingSummary, type TrainingSummaryResult } from './business/training.js';
import {
  listGoals,
  type GoalComparator,
  type GoalPeriod,
  type GoalPeriodProgress,
  type GoalPeriodStatus,
} from './business/goals.js';
import { addDays, currentLocalDay, dayStartEpoch, isValidDay } from './business/time.js';
import { getConcept } from './db.js';
import { listMemoryEntries, type MemoryCategory, type MemorySource } from './memory.js';
import { selectHighestPrioritySourcePerDay } from './source-merge.js';
import type { ResolvedConfig } from './types.js';

export const PHA_WEEKLY_REPORT_SCHEMA_VERSION = 3;
export const PHA_WEEKLY_REPORT_SUPPORTED_SCHEMA_VERSIONS = [1, 2, 3] as const;
export const PHA_REPORT_KINDS = ['weekly'] as const;
export type PhaReportKind = (typeof PHA_REPORT_KINDS)[number];
export const PHA_REPORT_SOURCES = ['manual', 'agent'] as const;
export type PhaReportSource = (typeof PHA_REPORT_SOURCES)[number];

/** Curated health metrics for the first weekly report. Order is the display order. */
export const PHA_WEEKLY_REPORT_METRICS = [
  'steps',
  'sleep_asleep',
  'sleep_deep_ratio',
  'resting_heart_rate',
  'heart_rate',
  'exercise_time',
  'active_energy',
  'body_mass',
] as const;

export const PHA_REPORT_DEFAULT_LIMIT = 20;
export const PHA_REPORT_MAX_LIMIT = 100;
export const PHA_REPORT_MAX_MEMORIES = 10;

export interface WeeklyReportMetric {
  conceptId: string;
  name: string;
  unit: string;
  domain: string | null;
  aggregation: string;
  /** Raw selected observations before daily aggregation. Optional in V1/V2 snapshots. */
  sampleCount?: number;
  observedDays: number;
  expectedDays: number;
  missingDays: number;
  coveragePercent: number;
  sampleStatus: AnalysisDataSufficiencyStatus;
  summary: AnalysisStatsSummary | null;
  sources: AnalysisSourceDay[];
  previousWeek: {
    observedDays: number;
    mean: number | null;
  };
  changePercent: number | null;
}

export interface WeeklyReportGoalCounts {
  total: number;
  met: number;
  notMet: number;
  insufficient: number;
  noData: number;
  inProgress: number;
  upcoming: number;
}

export interface WeeklyReportGoal {
  id: number;
  title: string;
  metricRef: string;
  metricName: string | null;
  unit: string | null;
  period: GoalPeriod;
  comparator: GoalComparator;
  targetValue: number;
  targetValueMax: number | null;
  counts: WeeklyReportGoalCounts;
  periods: GoalPeriodProgress[];
}

export interface WeeklyReportMemory {
  id: number;
  category: MemoryCategory;
  summary: string;
  details: string | null;
  source: MemorySource;
  expiresAt: string;
  updatedAt: string;
}

export interface WeeklyReportDay {
  day: string;
  steps: number | null;
  sleepMinutes: number | null;
  activeEnergyKcal: number | null;
  dietEnergyKcal: number | null;
  trainingMinutes: number | null;
}

export interface WeeklyReportDiet {
  recordedDays: number;
  mealCount: number;
  itemCount: number;
  dailyAverages: NutritionTotals;
  previousWeek: {
    recordedDays: number;
    mealCount: number;
    dailyEnergyKcal: number | null;
  };
}

export interface WeeklyReportTraining {
  activeDays: number;
  sessionCount: number;
  totalDurationMinutes: number | null;
  totalEnergyKcal: number | null;
  byType: TrainingSummaryResult['byType'];
  previousWeek: {
    sessionCount: number;
    totalDurationMinutes: number | null;
    totalEnergyKcal: number | null;
  };
}

export interface WeeklyReportClue {
  id: string;
  category: 'week_over_week' | 'same_day_correlation' | 'training_alignment';
  title: string;
  statement: string;
  metricRefs: string[];
  observedDays: number;
  pairedDays?: number;
  changePercent?: number | null;
  pearsonR?: number | null;
  ci95?: [number, number] | null;
  caution: string;
}

export interface WeeklyReportAppendix {
  startTs: number;
  endTs: number;
  metrics: WeeklyReportMetric[];
  notes: string[];
}

export interface WeeklyReportContent {
  schemaVersion: number;
  kind: 'weekly';
  period: {
    startDay: string;
    endDay: string;
    timezone: string;
    days: number;
  };
  coverage: {
    metricsCount: number;
    metricsWithData: number;
    goalCount: number;
    memoryCount: number;
    dietDays?: number;
    trainingDays?: number;
    appendixMetricsCount?: number;
  };
  metrics: WeeklyReportMetric[];
  /** Optional for reading V1 reports; V2+ reports include these fields. */
  daily?: WeeklyReportDay[];
  diet?: WeeklyReportDiet;
  training?: WeeklyReportTraining;
  /** V3+: deterministic clues and a complete observed-metric appendix. */
  clues?: WeeklyReportClue[];
  appendix?: WeeklyReportAppendix;
  goals: WeeklyReportGoal[];
  memories: WeeklyReportMemory[];
  highlights: string[];
  limitations: string[];
}

export interface PhaReportSummary {
  id: number;
  kind: PhaReportKind;
  title: string;
  periodStart: string;
  periodEnd: string;
  timezone: string;
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
  generatedBy: PhaReportSource;
  revision: number;
  metricsWithData: number;
  metricsCount: number;
  goalCount: number;
  memoryCount: number;
}

export interface PhaReport {
  id: number;
  kind: PhaReportKind;
  title: string;
  periodStart: string;
  periodEnd: string;
  timezone: string;
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
  generatedBy: PhaReportSource;
  revision: number;
  content: WeeklyReportContent;
}

interface ReportRow {
  id: number;
  kind: string;
  title: string;
  period_start: string;
  period_end: string;
  timezone: string;
  content: string;
  source: string;
  revision: number | bigint;
  created_at: string;
  updated_at: string;
}

interface ReportSourceRow {
  id: number;
  created_at: string;
}

const REPORT_COLUMNS =
  'id, kind, title, period_start, period_end, timezone, content, source, revision, created_at, updated_at';

function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function formatReportNumber(value: number, digits = 1): string {
  const rounded = roundTo(value, digits);
  return new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(rounded);
}

function formatSignedPercent(value: number): string {
  const rounded = roundTo(value, 1);
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${formatReportNumber(rounded, 1)}%`;
}

function isoWeekday(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export interface ResolvedReportWeek {
  startDay: string;
  endDay: string;
}

/**
 * Resolve a completed ISO week (Monday-Sunday) in the configured time zone.
 * Without an explicit start day, the week is the last completed calendar week.
 */
export function resolveReportWeek(
  timeZone: string,
  weekStart?: string,
  nowMs = Date.now(),
): ResolvedReportWeek {
  const today = currentLocalDay(timeZone, nowMs);
  if (weekStart !== undefined) {
    if (!isValidDay(weekStart)) {
      throw new BusinessError('invalid-week-start', '周起始日期必须是 YYYY-MM-DD。');
    }
    if (isoWeekday(weekStart) !== 1) {
      throw new BusinessError('invalid-week-start', '周起始日期必须是周一。');
    }
    const endDay = addDays(weekStart, 6);
    if (endDay >= today) {
      throw new BusinessError('week-not-complete', '只能生成已经结束的完整自然周。');
    }
    return { startDay: weekStart, endDay };
  }
  const weekday = isoWeekday(today);
  const currentMonday = addDays(today, -(weekday - 1));
  const startDay = addDays(currentMonday, -7);
  return { startDay, endDay: addDays(startDay, 6) };
}

function readReportContent(raw: string): WeeklyReportContent {
  const parsed = JSON.parse(raw) as WeeklyReportContent;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !(PHA_WEEKLY_REPORT_SUPPORTED_SCHEMA_VERSIONS as readonly number[]).includes(parsed.schemaVersion)
  ) {
    throw new Error('Stored PHA report content is not supported.');
  }
  return parsed;
}

function assertReportKind(value: string): PhaReportKind {
  if (!(PHA_REPORT_KINDS as readonly string[]).includes(value)) {
    throw new Error(`Unsupported stored PHA report kind: ${value}`);
  }
  return value as PhaReportKind;
}

function assertReportSource(value: string): PhaReportSource {
  if (!(PHA_REPORT_SOURCES as readonly string[]).includes(value)) {
    throw new Error(`Unsupported stored PHA report source: ${value}`);
  }
  return value as PhaReportSource;
}

function toReport(row: ReportRow): PhaReport {
  return {
    id: row.id,
    kind: assertReportKind(row.kind),
    title: row.title,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    timezone: row.timezone,
    generatedAt: row.updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    generatedBy: assertReportSource(row.source),
    revision: Number(row.revision),
    content: readReportContent(row.content),
  };
}

function toReportSummary(report: PhaReport): PhaReportSummary {
  return {
    id: report.id,
    kind: report.kind,
    title: report.title,
    periodStart: report.periodStart,
    periodEnd: report.periodEnd,
    timezone: report.timezone,
    generatedAt: report.generatedAt,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    generatedBy: report.generatedBy,
    revision: report.revision,
    metricsWithData: report.content.coverage.metricsWithData,
    metricsCount: report.content.coverage.metricsCount,
    goalCount: report.content.coverage.goalCount,
    memoryCount: report.content.coverage.memoryCount,
  };
}

function buildWeeklyMetric(
  conceptId: string,
  current: ReturnType<typeof analyzeMetricStats>,
  previous: ReturnType<typeof analyzeMetricStats>,
): WeeklyReportMetric {
  const currentMean = current.summary?.mean ?? null;
  const previousMean = previous.summary?.mean ?? null;
  const comparable =
    current.dataSufficiency.status !== 'insufficient' &&
    previous.dataSufficiency.status !== 'insufficient' &&
    currentMean !== null &&
    previousMean !== null &&
    previousMean !== 0;
  const changePercent = comparable
    ? roundTo(((currentMean - previousMean) / Math.abs(previousMean)) * 100, 1)
    : null;
  return {
    conceptId,
    name: current.metric.name,
    unit: current.metric.unit,
    domain: current.metric.domain,
    aggregation: current.metric.agg,
    sampleCount: current.rawRows,
    observedDays: current.observedDays,
    expectedDays: current.range.calendarDays,
    missingDays: current.missingDays,
    coveragePercent: current.coveragePercent,
    sampleStatus: current.dataSufficiency.status,
    summary: current.summary,
    sources: current.sources,
    previousWeek: {
      observedDays: previous.observedDays,
      mean: previousMean,
    },
    changePercent,
  };
}

function summarizeGoalPeriods(periods: GoalPeriodProgress[]): WeeklyReportGoalCounts {
  const counts: WeeklyReportGoalCounts = {
    total: periods.length,
    met: 0,
    notMet: 0,
    insufficient: 0,
    noData: 0,
    inProgress: 0,
    upcoming: 0,
  };
  for (const period of periods) {
    switch (period.status as GoalPeriodStatus) {
      case 'met':
        counts.met += 1;
        break;
      case 'not_met':
        counts.notMet += 1;
        break;
      case 'insufficient':
        counts.insufficient += 1;
        break;
      case 'no_data':
        counts.noData += 1;
        break;
      case 'in_progress':
        counts.inProgress += 1;
        break;
      case 'upcoming':
        counts.upcoming += 1;
        break;
      default:
        break;
    }
  }
  return counts;
}

function buildWeeklyGoals(
  db: DatabaseSync,
  timeZone: string,
  startDay: string,
  endDay: string,
): WeeklyReportGoal[] {
  const listed = listGoals(db, timeZone);
  const goals: WeeklyReportGoal[] = [];
  for (const goal of listed.goals) {
    if (goal.status !== 'active') continue;
    if (goal.period !== 'day' && goal.period !== 'week') continue;
    const periods = goal.progress.periods.filter(
      (period) => period.startDay <= endDay && period.endDay >= startDay,
    );
    if (periods.length === 0) continue;
    goals.push({
      id: goal.id,
      title: goal.title,
      metricRef: goal.metricRef,
      metricName: goal.metricName,
      unit: goal.unit,
      period: goal.period,
      comparator: goal.comparator,
      targetValue: goal.targetValue,
      targetValueMax: goal.targetValueMax,
      counts: summarizeGoalPeriods(periods),
      periods,
    });
  }
  return goals;
}

function goalHighlight(goal: WeeklyReportGoal): string {
  if (goal.period === 'week' && goal.periods.length === 1) {
    const period = goal.periods[0];
    const statusText =
      period.status === 'met'
        ? '已达标'
        : period.status === 'not_met'
          ? '未达标'
          : period.status === 'insufficient'
            ? '样本不足，无法判定'
            : period.status === 'no_data'
              ? '无数据'
              : period.status === 'upcoming'
                ? '尚未开始'
                : '进行中';
    return `目标「${goal.title}」：本周${statusText}`;
  }
  const parts = [`达标 ${goal.counts.met} 个周期`];
  if (goal.counts.notMet > 0) parts.push(`未达标 ${goal.counts.notMet} 个`);
  if (goal.counts.insufficient > 0) parts.push(`样本不足 ${goal.counts.insufficient} 个`);
  if (goal.counts.noData > 0) parts.push(`无数据 ${goal.counts.noData} 个`);
  return `目标「${goal.title}」：本周 ${parts.join('，')}`;
}

const REPORT_NUTRITION_KEYS = [
  'energyKcal',
  'proteinG',
  'fatG',
  'carbG',
  'fiberG',
  'sodiumMg',
] as const;

function emptyReportNutrition(): NutritionTotals {
  return {
    energyKcal: null,
    proteinG: null,
    fatG: null,
    carbG: null,
    fiberG: null,
    sodiumMg: null,
  };
}

function buildDietPeriod(
  db: DatabaseSync,
  timeZone: string,
  startDay: string,
  endDay: string,
): Omit<WeeklyReportDiet, 'previousWeek'> & { energyByDay: Map<string, number | null> } {
  const totals = emptyReportNutrition();
  const energyByDay = new Map<string, number | null>();
  let recordedDays = 0;
  let mealCount = 0;
  let itemCount = 0;
  for (let day = startDay; day <= endDay; day = addDays(day, 1)) {
    const result = getDietDay(db, timeZone, day);
    if (result.entries.length > 0) recordedDays += 1;
    mealCount += result.entries.length;
    itemCount += result.entries.reduce((count, entry) => count + entry.items.length, 0);
    energyByDay.set(day, result.totals.energyKcal);
    for (const key of REPORT_NUTRITION_KEYS) {
      const value = result.totals[key];
      if (value !== null) totals[key] = roundTo((totals[key] ?? 0) + value);
    }
  }
  const dailyAverages = emptyReportNutrition();
  if (recordedDays > 0) {
    for (const key of REPORT_NUTRITION_KEYS) {
      const value = totals[key];
      dailyAverages[key] = value === null ? null : roundTo(value / recordedDays);
    }
  }
  return { recordedDays, mealCount, itemCount, dailyAverages, energyByDay };
}

function buildTrainingPeriod(
  db: DatabaseSync,
  timeZone: string,
  startDay: string,
  endDay: string,
): {
  summary: TrainingSummaryResult;
  activeDays: number;
  minutesByDay: Map<string, number | null>;
} {
  const summary = getTrainingSummary(db, timeZone, startDay, endDay);
  const minutesByDay = new Map<string, number | null>();
  let activeDays = 0;
  for (let day = startDay; day <= endDay; day = addDays(day, 1)) {
    const daily = getTrainingSummary(db, timeZone, day, day);
    if (daily.sessionCount > 0) activeDays += 1;
    minutesByDay.set(day, daily.totalDurationMinutes);
  }
  return { summary, activeDays, minutesByDay };
}

function buildDailyObservationValues(
  db: DatabaseSync,
  config: ResolvedConfig,
  startDay: string,
  endDay: string,
): Record<'steps' | 'sleep_asleep' | 'active_energy', Map<string, number>> {
  const result = {
    steps: new Map<string, number>(),
    sleep_asleep: new Map<string, number>(),
    active_energy: new Map<string, number>(),
  };
  const start = dayStartEpoch(startDay, config.timezone);
  const end = dayStartEpoch(addDays(endDay, 1), config.timezone);
  for (const conceptId of Object.keys(result) as Array<keyof typeof result>) {
    const concept = getConcept(db, conceptId);
    if (!concept) continue;
    const rows = db
      .prepare(
        `SELECT o.ts, o.value, o.source, COALESCE(s.source_priority, 0) AS source_priority
         FROM observations o
         LEFT JOIN sources s ON s.id = o.source
         WHERE o.concept_id = ? AND o.superseded = 0 AND o.value IS NOT NULL
           AND o.ts >= ? AND o.ts < ?
         ORDER BY o.ts ASC`,
      )
      .all(conceptId, start, end) as unknown as Array<{
      ts: number | bigint;
      value: number | bigint;
      source: string;
      source_priority: number | bigint;
    }>;
    const priorities = new Map<string, number>();
    const observations = rows.map((row) => {
      priorities.set(row.source, Number(row.source_priority));
      return { ts: Number(row.ts), value: Number(row.value), source: row.source };
    });
    const selectedDays = selectHighestPrioritySourcePerDay(observations, priorities, config.timezone);
    for (const day of selectedDays) {
      let sum = 0;
      let lastValue = 0;
      let lastTs = -Infinity;
      for (const observation of day.rows) {
        sum += observation.value;
        if (observation.ts >= lastTs) {
          lastValue = observation.value;
          lastTs = observation.ts;
        }
      }
      const value =
        concept.agg === 'sum'
          ? sum
          : concept.agg === 'last'
            ? lastValue
            : sum / day.rows.length;
      result[conceptId].set(day.day, roundTo(value));
    }
  }
  return result;
}

function buildWeeklyHighlights(
  metrics: WeeklyReportMetric[],
  goals: WeeklyReportGoal[],
  diet: Omit<WeeklyReportDiet, 'previousWeek'>,
  training: WeeklyReportTraining,
): string[] {
  const highlights: string[] = [];
  const withData = metrics.filter(
    (metric) => metric.observedDays > 0 && metric.summary?.mean !== null && metric.summary?.mean !== undefined,
  );
  const comparable = withData
    .filter((metric) => metric.changePercent !== null)
    .sort((left, right) => Math.abs(right.changePercent ?? 0) - Math.abs(left.changePercent ?? 0));
  const featuredMetrics = (comparable.length > 0 ? comparable : withData).slice(0, 2);
  for (const metric of featuredMetrics) {
    const mean = metric.summary?.mean;
    if (metric.observedDays === 0 || mean === null || mean === undefined) continue;
    const aggregationLabel = metric.aggregation === 'sum' ? '日均' : '平均';
    const unit = metric.unit ? ` ${metric.unit}` : '';
    let line = `${metric.name}：${aggregationLabel} ${formatReportNumber(mean)}${unit}（${metric.observedDays}/${metric.expectedDays} 天有记录）`;
    if (metric.changePercent !== null) {
      line += `，较前一周 ${formatSignedPercent(metric.changePercent)}`;
    }
    highlights.push(line);
  }
  for (const goal of goals.slice(0, 2)) {
    highlights.push(goalHighlight(goal));
  }
  if (diet.recordedDays > 0) {
    const energy = diet.dailyAverages.energyKcal;
    highlights.push(
      `饮食记录：${diet.recordedDays}/7 天，共 ${diet.mealCount} 餐${
        energy === null ? '' : `，有记录日平均能量 ${formatReportNumber(energy)} kcal`
      }`,
    );
  }
  if (training.sessionCount > 0) {
    highlights.push(
      `训练记录：${training.activeDays}/7 天，共 ${training.sessionCount} 次${
        training.totalDurationMinutes === null
          ? ''
          : `，已记录时长 ${formatReportNumber(training.totalDurationMinutes)} 分钟`
      }`,
    );
  }
  return highlights;
}

function buildWeeklyLimitations(metrics: WeeklyReportMetric[]): string[] {
  const limitations = [
    '报告按生成时的本地记录计算，缺失日不补零。',
    '周报为 7 天短周期：少于 7 天记「数据不足」，7 天但不足 30 天记「样本有限」；不据此判断因果或作医疗诊断。',
    '指标按每日最高优先级来源合并，不同来源或设备可能存在口径差异。',
    '目标部分仅回顾当前进行中的按日、按周目标与本周相交的周期；月度、自定义以及已暂停、完成或归档的目标请到目标页查看。',
    '健康记忆展示当前有效条目，不等同于本周新增。',
    '饮食日均按本周有餐次记录的天数计算；单项营养缺失不补零，也不据此推断实际摄入充足。',
    '训练汇总仅统计已保存的训练记录及其已有 duration/energy 字段，不与日常活动观测简单相加。',
  ];
  if (metrics.some((metric) => metric.observedDays === 0)) {
    limitations.push('部分核心指标本周没有记录，已保留在报告指标中并标记为无数据。');
  }
  return limitations;
}

function buildWeeklyClues(
  db: DatabaseSync,
  config: ResolvedConfig,
  startDay: string,
  endDay: string,
  metrics: WeeklyReportMetric[],
  training: WeeklyReportTraining,
): WeeklyReportClue[] {
  const clues: WeeklyReportClue[] = [];
  const comparisons = metrics
    .filter((metric) => metric.changePercent !== null && metric.summary?.mean !== null && metric.summary?.mean !== undefined)
    .sort((left, right) => Math.abs(right.changePercent ?? 0) - Math.abs(left.changePercent ?? 0))
    .slice(0, 3);
  for (const metric of comparisons) {
    const current = metric.summary?.mean;
    const previous = metric.previousWeek.mean;
    if (current === null || current === undefined || previous === null) continue;
    clues.push({
      id: `week-over-week-${metric.conceptId}`,
      category: 'week_over_week',
      title: `${metric.name} · 周环比`,
      statement: `本周${metric.aggregation === 'sum' ? '日均' : '平均'} ${formatReportNumber(current)} ${metric.unit}，前一周 ${formatReportNumber(previous)} ${metric.unit}，变化 ${formatSignedPercent(metric.changePercent ?? 0)}。`,
      metricRefs: [metric.conceptId],
      observedDays: metric.observedDays,
      changePercent: metric.changePercent,
      caution: '这是两周描述性对照；来源变化、记录缺失和生活事件都可能影响差异，不代表因果。',
    });
  }

  const pairs = [
    ['sleep_asleep', 'steps'],
    ['sleep_asleep', 'resting_heart_rate'],
  ] as const;
  for (const [metricA, metricB] of pairs) {
    const a = metrics.find((metric) => metric.conceptId === metricA);
    const b = metrics.find((metric) => metric.conceptId === metricB);
    if (!a || !b || a.observedDays < ANALYSIS_MIN_OBSERVED_DAYS || b.observedDays < ANALYSIS_MIN_OBSERVED_DAYS) continue;
    const result = analyzeMetricCorrelation(db, config, { metricA, metricB, from: startDay, to: endDay });
    if (result.pairedDays < ANALYSIS_MIN_OBSERVED_DAYS || result.pearsonR === null) continue;
    const ci = result.ci95
      ? `，探索性 95% CI ${formatReportNumber(result.ci95[0], 2)} 至 ${formatReportNumber(result.ci95[1], 2)}`
      : '';
    clues.push({
      id: `same-day-${metricA}-${metricB}`,
      category: 'same_day_correlation',
      title: `${a.name} × ${b.name}`,
      statement: `按同日、同来源配对 ${result.pairedDays} 天，Pearson r = ${formatReportNumber(result.pearsonR, 2)}${ci}。`,
      metricRefs: [metricA, metricB],
      observedDays: Math.min(a.observedDays, b.observedDays),
      pairedDays: result.pairedDays,
      pearsonR: result.pearsonR,
      ci95: result.ci95,
      caution: '仅为本周样本内的统计共变；一周最多 7 对，样本有限，相关不等于因果，也不构成医疗判断。',
    });
  }

  const plan = db.prepare(
    `SELECT COUNT(*) AS planned,
            SUM(CASE WHEN i.status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN i.status = 'skipped' THEN 1 ELSE 0 END) AS skipped,
            SUM(CASE WHEN EXISTS (
              SELECT 1 FROM workout_sessions w WHERE w.performed_on = i.day
            ) THEN 1 ELSE 0 END) AS matched
     FROM training_plan_items i
     JOIN training_plans p ON p.id = i.plan_id
     WHERE i.day >= ? AND i.day <= ?`,
  ).get(startDay, endDay) as {
    planned: number | bigint;
    completed: number | bigint | null;
    skipped: number | bigint | null;
    matched: number | bigint | null;
  };
  const planned = Number(plan.planned);
  if (planned > 0) {
    clues.push({
      id: 'training-plan-alignment',
      category: 'training_alignment',
      title: '训练计划 × 实际记录',
      statement: `本周有 ${planned} 个计划项（已标记完成 ${Number(plan.completed ?? 0)}、跳过 ${Number(plan.skipped ?? 0)}）；其中 ${Number(plan.matched ?? 0)} 个计划日期存在训练记录，本周共 ${training.sessionCount} 次训练。`,
      metricRefs: ['training_plan', 'workout_session'],
      observedDays: training.activeDays,
      caution: '仅按计划日期与训练记录日期对应，不推断完成质量、训练效果或因果；计划状态以用户保存为准。',
    });
  }
  return clues;
}

function buildWeeklyAppendix(
  db: DatabaseSync,
  config: ResolvedConfig,
  startDay: string,
  endDay: string,
  previousStart: string,
  previousEnd: string,
  coreMetrics: WeeklyReportMetric[],
): WeeklyReportAppendix {
  const startTs = dayStartEpoch(startDay, config.timezone);
  const endTs = dayStartEpoch(addDays(endDay, 1), config.timezone);
  const rows = db.prepare(
    `SELECT DISTINCT c.id
     FROM concepts c
     JOIN observations o ON o.concept_id = c.id
     WHERE o.superseded = 0 AND o.value IS NOT NULL AND o.ts >= ? AND o.ts < ?
     ORDER BY c.domain, c.name COLLATE NOCASE, c.id`,
  ).all(startTs, endTs) as Array<{ id: string }>;
  const metrics = [...coreMetrics];
  const included = new Set(metrics.map((metric) => metric.conceptId));
  for (const row of rows) {
    if (included.has(row.id)) continue;
    const current = analyzeMetricStats(db, config, { metric: row.id, from: startDay, to: endDay });
    if (current.observedDays === 0) continue;
    const previous = analyzeMetricStats(db, config, { metric: row.id, from: previousStart, to: previousEnd });
    metrics.push(buildWeeklyMetric(row.id, current, previous));
    included.add(row.id);
  }
  return {
    startTs,
    endTs,
    metrics,
    notes: [
      '附录覆盖全部核心指标，以及本周至少有一条有效数值记录的其他指标；无数据的其他概念不堆砌展示。',
      '均值、中位数、范围和环比基于每日聚合值；样本量是每日聚合前选中的原始记录数，缺失日不补零。',
      '环比仅在本周与前一周均达到最小样本要求且前一周均值非零时计算。',
    ],
  };
}

function buildWeeklyContent(
  db: DatabaseSync,
  config: ResolvedConfig,
  startDay: string,
  endDay: string,
): WeeklyReportContent {
  const previousStart = addDays(startDay, -7);
  const previousEnd = addDays(endDay, -7);
  const metrics: WeeklyReportMetric[] = [];
  for (const conceptId of PHA_WEEKLY_REPORT_METRICS) {
    const current = analyzeMetricStats(db, config, {
      metric: conceptId,
      from: startDay,
      to: endDay,
    });
    const previous = analyzeMetricStats(db, config, {
      metric: conceptId,
      from: previousStart,
      to: previousEnd,
    });
    metrics.push(buildWeeklyMetric(conceptId, current, previous));
  }
  const currentDiet = buildDietPeriod(db, config.timezone, startDay, endDay);
  const previousDiet = buildDietPeriod(db, config.timezone, previousStart, previousEnd);
  const currentTraining = buildTrainingPeriod(db, config.timezone, startDay, endDay);
  const previousTraining = getTrainingSummary(db, config.timezone, previousStart, previousEnd);
  const observationValues = buildDailyObservationValues(db, config, startDay, endDay);
  const daily: WeeklyReportDay[] = [];
  for (let day = startDay; day <= endDay; day = addDays(day, 1)) {
    daily.push({
      day,
      steps: observationValues.steps.get(day) ?? null,
      sleepMinutes: observationValues.sleep_asleep.get(day) ?? null,
      activeEnergyKcal: observationValues.active_energy.get(day) ?? null,
      dietEnergyKcal: currentDiet.energyByDay.get(day) ?? null,
      trainingMinutes: currentTraining.minutesByDay.get(day) ?? null,
    });
  }
  const diet: WeeklyReportDiet = {
    recordedDays: currentDiet.recordedDays,
    mealCount: currentDiet.mealCount,
    itemCount: currentDiet.itemCount,
    dailyAverages: currentDiet.dailyAverages,
    previousWeek: {
      recordedDays: previousDiet.recordedDays,
      mealCount: previousDiet.mealCount,
      dailyEnergyKcal: previousDiet.dailyAverages.energyKcal,
    },
  };
  const training: WeeklyReportTraining = {
    activeDays: currentTraining.activeDays,
    sessionCount: currentTraining.summary.sessionCount,
    totalDurationMinutes: currentTraining.summary.totalDurationMinutes,
    totalEnergyKcal: currentTraining.summary.totalEnergyKcal,
    byType: currentTraining.summary.byType,
    previousWeek: {
      sessionCount: previousTraining.sessionCount,
      totalDurationMinutes: previousTraining.totalDurationMinutes,
      totalEnergyKcal: previousTraining.totalEnergyKcal,
    },
  };
  const clues = buildWeeklyClues(db, config, startDay, endDay, metrics, training);
  const appendix = buildWeeklyAppendix(
    db,
    config,
    startDay,
    endDay,
    previousStart,
    previousEnd,
    metrics,
  );
  const goals = buildWeeklyGoals(db, config.timezone, startDay, endDay);
  const memoryEntries = listMemoryEntries(db, { limit: PHA_REPORT_MAX_MEMORIES });
  const memories: WeeklyReportMemory[] = memoryEntries.map((entry) => ({
    id: entry.id,
    category: entry.category,
    summary: entry.summary,
    details: entry.details,
    source: entry.source,
    expiresAt: entry.expiresAt,
    updatedAt: entry.updatedAt,
  }));
  return {
    schemaVersion: PHA_WEEKLY_REPORT_SCHEMA_VERSION,
    kind: 'weekly',
    period: {
      startDay,
      endDay,
      timezone: config.timezone,
      days: 7,
    },
    coverage: {
      metricsCount: metrics.length,
      metricsWithData: metrics.filter((metric) => metric.observedDays > 0).length,
      goalCount: goals.length,
      memoryCount: memories.length,
      dietDays: diet.recordedDays,
      trainingDays: training.activeDays,
      appendixMetricsCount: appendix.metrics.length,
    },
    metrics,
    daily,
    diet,
    training,
    clues,
    appendix,
    goals,
    memories,
    highlights: buildWeeklyHighlights(metrics, goals, diet, training),
    limitations: buildWeeklyLimitations(metrics),
  };
}

export function getPhaReport(db: DatabaseSync, id: number): PhaReport {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new BusinessError('invalid-report-id', '报告 ID 不正确。');
  }
  const row = db
    .prepare(`SELECT ${REPORT_COLUMNS} FROM pha_reports WHERE id = ?`)
    .get(id) as ReportRow | undefined;
  if (!row) {
    throw new BusinessError('report-not-found', '报告不存在。', 404);
  }
  return toReport(row);
}

export function listPhaReports(
  db: DatabaseSync,
  options: { limit?: number } = {},
): PhaReportSummary[] {
  const requested = options.limit ?? PHA_REPORT_DEFAULT_LIMIT;
  const limit = Math.max(1, Math.min(PHA_REPORT_MAX_LIMIT, requested));
  const rows = db
    .prepare(
      `SELECT ${REPORT_COLUMNS} FROM pha_reports
       ORDER BY period_end DESC, id DESC
       LIMIT ?`,
    )
    .all(limit) as unknown as ReportRow[];
  return rows.map((row) => toReportSummary(toReport(row)));
}

export interface GenerateWeeklyReportOptions {
  weekStart?: string;
  source?: PhaReportSource;
  nowMs?: number;
}

export function generateWeeklyReport(
  db: DatabaseSync,
  config: ResolvedConfig,
  options: GenerateWeeklyReportOptions = {},
): { report: PhaReport; created: boolean } {
  const source = options.source ?? 'manual';
  if (!(PHA_REPORT_SOURCES as readonly string[]).includes(source)) {
    throw new BusinessError('invalid-report-source', '报告来源不受支持。');
  }
  const nowMs = options.nowMs ?? Date.now();
  const week = resolveReportWeek(config.timezone, options.weekStart, nowMs);
  const content = buildWeeklyContent(db, config, week.startDay, week.endDay);
  const title = `${week.startDay} 至 ${week.endDay} 每周复盘`;
  const now = new Date(nowMs).toISOString();
  const existing = db
    .prepare(
      'SELECT id, created_at FROM pha_reports WHERE kind = ? AND period_start = ? AND period_end = ?',
    )
    .get('weekly', week.startDay, week.endDay) as ReportSourceRow | undefined;
  if (existing) {
    db.prepare(
      `UPDATE pha_reports
       SET title = ?, timezone = ?, content = ?, source = ?, revision = revision + 1, updated_at = ?
       WHERE id = ?`,
    ).run(
      title,
      config.timezone,
      JSON.stringify(content),
      source,
      now,
      existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO pha_reports
         (kind, title, period_start, period_end, timezone, content, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'weekly',
      title,
      week.startDay,
      week.endDay,
      config.timezone,
      JSON.stringify(content),
      source,
      now,
      now,
    );
  }
  const row = db
    .prepare(
      `SELECT ${REPORT_COLUMNS} FROM pha_reports
       WHERE kind = ? AND period_start = ? AND period_end = ?`,
    )
    .get('weekly', week.startDay, week.endDay) as ReportRow | undefined;
  if (!row) throw new Error('The PHA report was written but could not be read back.');
  return { report: toReport(row), created: existing === undefined };
}

export function deletePhaReport(db: DatabaseSync, id: number): void {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new BusinessError('invalid-report-id', '报告 ID 不正确。');
  }
  const result = db.prepare('DELETE FROM pha_reports WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    throw new BusinessError('report-not-found', '报告不存在。', 404);
  }
}
