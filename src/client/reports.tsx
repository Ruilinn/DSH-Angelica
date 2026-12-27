import { useCallback, useEffect, useState } from 'react';
import type {
  AngelicaGoalPeriod,
  AngelicaGoalPeriodProgress,
  AngelicaGoalPeriodStatus,
  AngelicaReport,
  AngelicaReportAction,
  AngelicaReportAppendix,
  AngelicaReportClue,
  AngelicaReportDay,
  AngelicaReportDiet,
  AngelicaReportGoal,
  AngelicaReportMetric,
  AngelicaReportReview,
  AngelicaReportSampleStatus,
  AngelicaReportSummary,
  AngelicaReportTraining,
  AngelicaObservationList,
} from './api.js';
import {
  formatDayLabel,
  formatIso,
  formatNumber,
  formatTimestamp,
  formatValueWithUnit,
  formatWeekday,
  labelFor,
  shiftDay,
  SOURCE_LABELS,
} from './format.js';
import type { PageProps } from './registry.js';
import { Modal } from './ui.js';

const SAMPLE_STATUS_LABELS: Record<AngelicaReportSampleStatus, string> = {
  insufficient: '数据不足',
  limited: '样本有限',
  adequate: '样本充足',
};

const GOAL_PERIOD_LABELS: Record<AngelicaGoalPeriod, string> = {
  day: '按日',
  week: '按周',
  month: '按月',
  custom: '自定义',
};

const GOAL_STATUS_LABELS: Record<AngelicaGoalPeriodStatus, string> = {
  met: '达标',
  not_met: '未达标',
  insufficient: '数据不足',
  no_data: '无数据',
  in_progress: '进行中',
  upcoming: '待开始',
};

const REPORT_SOURCE_LABELS: Record<string, string> = {
  manual: '手动生成',
  agent: 'Angelica 生成',
};

const MEMORY_CATEGORY_LABELS: Record<string, string> = {
  recent_status: '近期状态',
  habit: '生活习惯',
  preference: '偏好',
  barrier: '阻碍因素',
};

const MEMORY_SOURCE_LABELS: Record<string, string> = {
  agent: 'Angelica 自动保存',
  manual: '手动添加',
};

const TRAINING_TYPE_LABELS: Record<string, string> = {
  running: '跑步',
  cycling: '骑行',
  swimming: '游泳',
  walking: '健走',
  hiking: '徒步',
  yoga: '瑜伽',
  strength: '力量训练',
  hiit: 'HIIT',
  elliptical: '椭圆机',
  rowing: '划船机',
  core: '核心训练',
  flexibility: '柔韧性训练',
  cooldown: '整理放松',
  other: '其他训练',
};

type RhythmMetricKey =
  | 'steps'
  | 'sleepMinutes'
  | 'activeEnergyKcal'
  | 'dietEnergyKcal'
  | 'trainingMinutes';

const RHYTHM_METRICS: ReadonlyArray<{
  key: RhythmMetricKey;
  label: string;
  unit: string;
  divisor: number;
  mode: 'sum' | 'mean';
}> = [
  { key: 'steps', label: '步数', unit: '步', divisor: 1, mode: 'sum' },
  { key: 'sleepMinutes', label: '睡眠', unit: '小时', divisor: 60, mode: 'mean' },
  { key: 'activeEnergyKcal', label: '活动能量', unit: 'kcal', divisor: 1, mode: 'sum' },
  { key: 'dietEnergyKcal', label: '饮食能量', unit: 'kcal', divisor: 1, mode: 'sum' },
  { key: 'trainingMinutes', label: '训练时长', unit: '分钟', divisor: 1, mode: 'sum' },
];

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function formatChangePercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 1)}%`;
}

function formatNullable(value: number | null, unit: string, digits = 1): string {
  if (value === null) return '—';
  return `${formatNumber(value, digits)}${unit ? ` ${unit}` : ''}`;
}

function formatComparison(current: number | null, previous: number | null): string {
  if (current === null || previous === null || previous === 0) return '前一周无可比值';
  const change = ((current - previous) / Math.abs(previous)) * 100;
  return `较前一周 ${formatChangePercent(change)}`;
}

function formatGoalTarget(goal: AngelicaReportGoal): string {
  const unit = goal.unit ? ` ${goal.unit}` : '';
  const target = formatNumber(goal.targetValue, 1);
  switch (goal.comparator) {
    case 'gte':
      return `≥ ${target}${unit}`;
    case 'lte':
      return `≤ ${target}${unit}`;
    case 'eq':
      return `= ${target}${unit}`;
    case 'between':
      return `${target}${unit} – ${formatNumber(goal.targetValueMax ?? goal.targetValue, 1)}${unit}`;
    default:
      return `${target}${unit}`;
  }
}

function formatMetricAggregationLabel(aggregation: string): string {
  if (aggregation === 'sum') return '周内日均';
  if (aggregation === 'mean') return '周内平均';
  return '周内代表值';
}

function formatGoalPeriod(period: AngelicaGoalPeriodProgress, valueText: string): string {
  const day = formatDayLabel(period.startDay);
  const range =
    period.endDay !== period.startDay
      ? `${day}–${formatDayLabel(period.endDay)}`
      : day;
  return `${range} · ${valueText ? `${valueText} · ` : ''}${GOAL_STATUS_LABELS[period.status]}`;
}

function reportSummaryFromReport(report: AngelicaReport): AngelicaReportSummary {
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

function sortReportSummaries(reports: AngelicaReportSummary[]): AngelicaReportSummary[] {
  return [...reports].sort((left, right) => {
    if (left.periodEnd !== right.periodEnd) return left.periodEnd < right.periodEnd ? 1 : -1;
    return right.id - left.id;
  });
}

function WeeklyRhythm({ days }: { days: AngelicaReportDay[] }) {
  const [metricKey, setMetricKey] = useState<RhythmMetricKey>('steps');
  const metric = RHYTHM_METRICS.find((item) => item.key === metricKey) ?? RHYTHM_METRICS[0];
  const points = days.map((day) => {
    const raw = day[metric.key];
    return { day: day.day, value: raw === null ? null : raw / metric.divisor };
  });
  const observed = points.filter((point) => point.value !== null);
  const max = Math.max(1, ...observed.map((point) => point.value ?? 0));
  const aggregate = observed.length
    ? observed.reduce((sum, point) => sum + (point.value ?? 0), 0) /
      (metric.mode === 'mean' ? observed.length : 1)
    : null;
  const digits = metric.key === 'sleepMinutes' ? 1 : 0;

  return (
    <section className="ag-pha-report-section ag-pha-report-rhythm" data-testid="angelica-report-rhythm">
      <div className="ag-pha-report-section-head">
        <div>
          <h4 className="ag-pha-report-section-title">一周节奏</h4>
          <p className="ag-pha-report-section-copy">固定周一至周日；缺失日期留空，不用 0 代替。</p>
        </div>
        <span className="ag-pill ag-pill--muted">{observed.length}/7 天有记录</span>
      </div>
      <div className="ag-pha-report-rhythm-tabs" role="tablist" aria-label="一周节奏指标">
        {RHYTHM_METRICS.map((item) => (
          <button
            key={item.key}
            id={`ag-rhythm-tab-${item.key}`}
            type="button"
            role="tab"
            aria-selected={item.key === metric.key}
            aria-controls="ag-rhythm-panel"
            className={item.key === metric.key ? 'is-active' : ''}
            onClick={() => setMetricKey(item.key)}
            data-testid={`angelica-report-rhythm-${item.key}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        id="ag-rhythm-panel"
        role="tabpanel"
        aria-labelledby={`ag-rhythm-tab-${metric.key}`}
        className="ag-pha-report-rhythm-panel"
        data-testid="angelica-report-rhythm-chart"
        data-metric={metric.key}
      >
        <div
          className="ag-pha-report-week-chart"
          role="img"
          aria-label={`${metric.label}一周柱状图，${observed.length}/7 天有记录`}
        >
          {points.map((point) => {
            const height = point.value === null ? 0 : Math.max(2, (point.value / max) * 100);
            return (
              <div
                className="ag-pha-report-week-day"
                key={point.day}
                title={`${point.day} · ${formatNullable(point.value, metric.unit, digits)}`}
                data-testid={`angelica-report-rhythm-day-${point.day}`}
              >
                <span className="ag-pha-report-week-value">
                  {formatNullable(point.value, '', digits)}
                </span>
                <div className="ag-pha-report-week-track">
                  {point.value !== null ? (
                    <span
                      className={`ag-pha-report-week-bar${point.value === 0 ? ' is-zero' : ''}`}
                      style={{ height: `${height}%` }}
                    />
                  ) : (
                    <span className="ag-pha-report-week-missing">—</span>
                  )}
                </div>
                <span className="ag-pha-report-week-weekday">{formatWeekday(point.day)}</span>
                <span className="ag-pha-report-week-date">{formatDayLabel(point.day)}</span>
              </div>
            );
          })}
        </div>
        <p className="ag-pha-report-rhythm-summary">
          {metric.label} · {metric.mode === 'mean' ? '有记录日平均' : '本周合计'}{' '}
          <strong>{formatNullable(aggregate, metric.unit, digits)}</strong>
        </p>
      </div>
    </section>
  );
}

function ReportLifestyle({
  diet,
  training,
}: {
  diet: AngelicaReportDiet;
  training: AngelicaReportTraining;
}) {
  const nutrition = [
    { key: 'energy', label: '日均能量', value: diet.dailyAverages.energyKcal, unit: 'kcal' },
    { key: 'protein', label: '日均蛋白质', value: diet.dailyAverages.proteinG, unit: 'g' },
    { key: 'fat', label: '日均脂肪', value: diet.dailyAverages.fatG, unit: 'g' },
    { key: 'carb', label: '日均碳水', value: diet.dailyAverages.carbG, unit: 'g' },
  ];
  return (
    <div className="ag-pha-report-lifestyle" data-testid="angelica-report-lifestyle">
      <section className="ag-pha-report-section ag-pha-report-diet" data-testid="angelica-report-diet-summary">
        <div className="ag-pha-report-section-head">
          <div>
            <h4 className="ag-pha-report-section-title">饮食记录</h4>
            <p className="ag-pha-report-section-copy">日均按有餐次记录的天数计算</p>
          </div>
          <span className="ag-pill ag-pill--muted">{diet.recordedDays}/7 天</span>
        </div>
        <p className="ag-pha-report-lifestyle-lead">
          <strong>{diet.mealCount}</strong> 餐 <span>· {diet.itemCount} 个食物条目</span>
        </p>
        <div className="ag-pha-report-nutrition-grid">
          {nutrition.map((item) => (
            <div key={item.key}>
              <span>{item.label}</span>
              <strong>{formatNullable(item.value, item.unit)}</strong>
            </div>
          ))}
        </div>
        <p className="ag-pha-report-lifestyle-compare">
          日均能量{formatComparison(diet.dailyAverages.energyKcal, diet.previousWeek.dailyEnergyKcal)}
          {' · '}前一周 {diet.previousWeek.recordedDays}/7 天、{diet.previousWeek.mealCount} 餐
        </p>
      </section>

      <section className="ag-pha-report-section ag-pha-report-training" data-testid="angelica-report-training-summary">
        <div className="ag-pha-report-section-head">
          <div>
            <h4 className="ag-pha-report-section-title">训练记录</h4>
            <p className="ag-pha-report-section-copy">只汇总训练记录已有字段</p>
          </div>
          <span className="ag-pill ag-pill--muted">{training.activeDays}/7 天</span>
        </div>
        <p className="ag-pha-report-lifestyle-lead">
          <strong>{training.sessionCount}</strong> 次训练
        </p>
        <div className="ag-pha-report-training-totals">
          <div>
            <span>已记录总时长</span>
            <strong>{formatNullable(training.totalDurationMinutes, '分钟')}</strong>
          </div>
          <div>
            <span>已记录训练能量</span>
            <strong>{formatNullable(training.totalEnergyKcal, 'kcal')}</strong>
          </div>
        </div>
        {training.byType.length > 0 ? (
          <div className="ag-pha-report-training-types">
            {training.byType.map((item) => (
              <span key={item.sessionType}>
                {labelFor(TRAINING_TYPE_LABELS, item.sessionType)} {item.sessionCount} 次
                {item.durationMinutes !== null ? ` · ${formatNumber(item.durationMinutes, 0)} 分钟` : ''}
              </span>
            ))}
          </div>
        ) : (
          <p className="ag-pha-report-empty-copy">本周没有训练记录。</p>
        )}
        <p className="ag-pha-report-lifestyle-compare">
          总时长{formatComparison(training.totalDurationMinutes, training.previousWeek.totalDurationMinutes)}
          {' · '}前一周 {training.previousWeek.sessionCount} 次
        </p>
      </section>
    </div>
  );
}

function ReportMetricCard({ metric }: { metric: AngelicaReportMetric }) {
  const value = metric.summary?.mean ?? null;
  const previous = metric.previousWeek;
  const previousHasData = previous.observedDays > 0 && previous.mean !== null;
  const previousLine = previousHasData
    ? `前一周 ${formatValueWithUnit(previous.mean, metric.unit)}（${previous.observedDays}/${metric.expectedDays} 天）`
    : '前一周无数据';
  const change = formatChangePercent(metric.changePercent);
  const sourceText =
    metric.sources.length > 0
      ? metric.sources
          .map((item) => `${labelFor(SOURCE_LABELS, item.source)} ${item.days} 天`)
          .join(' · ')
      : '无记录';

  return (
    <article
      className="ag-pha-report-metric"
      data-testid={`angelica-report-metric-${metric.conceptId}`}
    >
      <div className="ag-pha-report-metric-head">
        <div>
          <h4 className="ag-pha-report-metric-name">{metric.name}</h4>
          <span className="ag-pha-report-metric-kind">
            {formatMetricAggregationLabel(metric.aggregation)}
          </span>
        </div>
        <span className={`ag-pill ag-pha-status-${metric.sampleStatus}`}>
          {SAMPLE_STATUS_LABELS[metric.sampleStatus]}
        </span>
      </div>
      <p className="ag-pha-report-metric-value">
        {value !== null ? formatValueWithUnit(value, metric.unit) : '本周无数据'}
      </p>
      <p className="ag-pha-report-metric-meta">
        {metric.observedDays}/{metric.expectedDays} 天有记录 · 覆盖 {formatNumber(metric.coveragePercent, 0)}%
      </p>
      <p className="ag-pha-report-metric-meta">
        {previousLine}
        {change ? ` · 较前一周 ${change}` : ''}
      </p>
      <p className="ag-pha-report-metric-sources">来源：{sourceText}</p>
    </article>
  );
}

function ReportGoalCard({ goal }: { goal: AngelicaReportGoal }) {
  const summaryParts = [
    `共 ${goal.counts.total} 个周期`,
    `达标 ${goal.counts.met}`,
    `未达标 ${goal.counts.notMet}`,
  ];
  if (goal.counts.insufficient > 0) summaryParts.push(`数据不足 ${goal.counts.insufficient}`);
  if (goal.counts.noData > 0) summaryParts.push(`无数据 ${goal.counts.noData}`);
  if (goal.counts.inProgress > 0) summaryParts.push(`进行中 ${goal.counts.inProgress}`);
  if (goal.counts.upcoming > 0) summaryParts.push(`待开始 ${goal.counts.upcoming}`);

  return (
    <article className="ag-pha-report-goal" data-testid={`angelica-report-goal-${goal.id}`}>
      <div className="ag-pha-report-goal-head">
        <div>
          <h4 className="ag-pha-report-goal-title">{goal.title}</h4>
          <p className="ag-pha-report-goal-target">
            目标 {formatGoalTarget(goal)}
            {goal.metricName ? ` · ${goal.metricName}` : ''} · {GOAL_PERIOD_LABELS[goal.period]}
          </p>
        </div>
      </div>
      <p className="ag-pha-report-goal-summary">{summaryParts.join(' · ')}</p>
      <div className="ag-pha-report-periods">
        {goal.periods.map((period, index) => (
          <span
            key={`${period.startDay}-${period.endDay}-${index}`}
            className={`ag-pha-report-period is-${period.status}`}
            title={`${period.startDay} 至 ${period.endDay} · ${GOAL_STATUS_LABELS[period.status]}`}
          >
            {formatGoalPeriod(
              period,
              period.value !== null ? formatValueWithUnit(period.value, goal.unit) : '',
            )}
          </span>
        ))}
      </div>
    </article>
  );
}

function ReportClues({ clues }: { clues: AngelicaReportClue[] }) {
  return (
    <section className="ag-pha-report-section" data-testid="angelica-report-clues">
      <div className="ag-pha-report-section-head">
        <div>
          <h4 className="ag-pha-report-section-title">变化线索</h4>
          <p className="ag-pha-report-section-copy">由服务器按真实记录计算；不是 AI 推测，也不把相关写成因果。</p>
        </div>
        <span className="ag-pill ag-pill--muted">确定性计算</span>
      </div>
      {clues.length > 0 ? (
        <div className="ag-pha-report-clue-list">
          {clues.map((clue) => (
            <article key={clue.id} className="ag-pha-report-clue" data-testid={`angelica-report-clue-${clue.id}`}>
              <div className="ag-pha-report-clue-head">
                <h5>{clue.title}</h5>
                <span>{clue.category === 'same_day_correlation' ? '统计线索' : clue.category === 'training_alignment' ? '记录对应' : '描述性对照'}</span>
              </div>
              <p>{clue.statement}</p>
              <small>{clue.caution}</small>
            </article>
          ))}
        </div>
      ) : (
        <p className="ag-pha-report-empty-copy">本周没有足够的可比较样本生成变化线索；不会用不足样本给出确定结论。</p>
      )}
    </section>
  );
}

function actionPayloadSummary(action: AngelicaReportAction): string {
  const payload = action.payload;
  if (action.kind === 'goal') {
    const target = typeof payload.targetValue === 'number' ? formatNumber(payload.targetValue, 2) : '—';
    const max = typeof payload.targetValueMax === 'number' ? ` – ${formatNumber(payload.targetValueMax, 2)}` : '';
    return `${String(payload.metricRef ?? '—')} · ${String(payload.comparator ?? '—')} ${target}${max} · ${String(payload.period ?? '—')} · ${String(payload.startDay ?? '—')} 至 ${String(payload.endDay ?? '—')}`;
  }
  const items = Array.isArray(payload.items) ? payload.items : [];
  const minutes = items.reduce((sum, item) => {
    if (!item || typeof item !== 'object') return sum;
    const value = (item as Record<string, unknown>).plannedMinutes;
    return sum + (typeof value === 'number' && Number.isFinite(value) ? value : 0);
  }, 0);
  return `${String(payload.startDay ?? '—')} 至 ${String(payload.endDay ?? '—')} · ${items.length} 个计划项${minutes > 0 ? ` · 已填时长合计 ${formatNumber(minutes, 1)} 分钟` : ''}`;
}

function ReportReviewSection({
  report,
  review,
  coachAvailable,
  onGenerate,
  onRefresh,
  onApply,
  onNavigate,
}: {
  report: AngelicaReport;
  review: AngelicaReportReview | null;
  coachAvailable: boolean;
  onGenerate: () => void;
  onRefresh: () => void;
  onApply: (action: AngelicaReportAction) => void;
  onNavigate: (page: string) => void;
}) {
  return (
    <section className="ag-pha-report-section ag-pha-report-ai" data-testid="angelica-report-ai-review">
      <div className="ag-pha-report-section-head">
        <div>
          <h4 className="ag-pha-report-section-title">Angelica 独立解读</h4>
          <p className="ag-pha-report-section-copy">AI 解释单独保存，不改写上方事实快照；行动草案需逐项明确批准。</p>
        </div>
        <span className="ag-pill ag-pha-ai-pill">AI · 非事实报告</span>
      </div>
      <div className="ag-pha-report-ai-actions">
        <button
          type="button"
          className="ag-button-primary"
          onClick={onGenerate}
          disabled={!coachAvailable}
          title={coachAvailable ? '打开 Angelica 并发送解读请求；写入前仍需 Host 批准' : '当前 Host 会话不可用'}
          data-testid="angelica-report-generate-review"
        >
          {review ? '重新生成 AI 解读' : '生成 AI 解读'}
        </button>
        <button type="button" className="ag-text-button" onClick={onRefresh} data-testid="angelica-report-refresh-review">
          读取最新结果
        </button>
      </div>
      {review ? (
        <>
          {review.stale ? (
            <div className="ag-pha-note ag-pha-review-stale" role="status" data-testid="angelica-report-review-stale">
              这份解读绑定报告修订 {review.reportRevision}，当前报告已是修订 {report.revision}。内容仅供回看，旧草案不能转换。
            </div>
          ) : null}
          <div className="ag-pha-report-ai-copy" data-testid="angelica-report-review-copy">
            {review.interpretation.split(/\n{2,}/).map((paragraph, index) => (
              <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
            ))}
          </div>
          <p className="ag-pha-report-review-meta">
            绑定报告 #{review.reportId} · 修订 {review.reportRevision} · 报告更新于 {formatIso(review.reportUpdatedAt, report.timezone, 'full')} · 解读保存于 {formatIso(review.createdAt, report.timezone, 'full')}
          </p>
          <div className="ag-pha-report-action-block">
            <div className="ag-pha-report-action-head">
              <h5>下周行动草案</h5>
              <span>{review.actions.length}/3 项 · 尚未批准前不会创建业务记录</span>
            </div>
            <div className="ag-pha-report-action-list">
              {review.actions.map((action) => (
                <article key={action.id} className={`ag-pha-report-action is-${action.status}`} data-testid={`angelica-report-action-${action.id}`} data-status={action.status}>
                  <div className="ag-pha-report-action-title-row">
                    <div>
                      <span className="ag-pill ag-pill--muted">{action.kind === 'goal' ? '健康目标' : '训练计划'}</span>
                      <h5>{action.title}</h5>
                    </div>
                    <span className={`ag-pha-action-status is-${action.status}`}>{action.status === 'approved' ? '已批准并创建' : '草案'}</span>
                  </div>
                  <p>{action.rationale}</p>
                  <small>{actionPayloadSummary(action)}</small>
                  {action.status === 'draft' ? (
                    <button
                      type="button"
                      className="ag-text-button ag-pha-action-button"
                      onClick={() => onApply(action)}
                      disabled={!coachAvailable || review.stale}
                      title={review.stale ? '报告已更新，请重新生成解读' : '发送给 Angelica，并在 Host 审批中逐项确认'}
                      data-testid={`angelica-report-apply-action-${action.id}`}
                    >
                      审批并创建{action.kind === 'goal' ? '目标' : '训练计划'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ag-text-button ag-pha-action-button"
                      onClick={() => onNavigate(action.kind === 'goal' ? 'goals' : 'training')}
                      data-testid={`angelica-report-view-action-${action.id}`}
                    >
                      查看已创建{action.kind === 'goal' ? '目标' : '计划'} #{action.targetId ?? '—'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p className="ag-pha-report-empty-copy" data-testid="angelica-report-review-empty">
          尚未生成 AI 解读。点击后会打开 Angelica 并发送请求；事实、统计线索、用户上下文和 AI 假设会分开表达。
        </p>
      )}
    </section>
  );
}

function ReportAppendix({
  appendix,
  onTrace,
}: {
  appendix: AngelicaReportAppendix;
  onTrace: (metric: AngelicaReportMetric) => void;
}) {
  return (
    <details className="ag-pha-report-section ag-pha-report-appendix" data-testid="angelica-report-appendix">
      <summary>
        <span>
          <strong>完整数据附录</strong>
          <small>核心指标 + 本周有记录的其他指标 · 共 {appendix.metrics.length} 项</small>
        </span>
        <span className="ag-pill ag-pill--muted">展开统计口径与原始记录</span>
      </summary>
      <div className="ag-pha-report-appendix-body">
        <ul className="ag-pha-report-appendix-notes">
          {appendix.notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
        <div className="ag-pha-report-table-scroll">
          <table className="ag-pha-report-table" data-testid="angelica-report-appendix-table">
            <thead>
              <tr>
                <th scope="col">指标 / 聚合</th>
                <th scope="col">均值 / 中位数</th>
                <th scope="col">范围</th>
                <th scope="col">样本 / 缺失</th>
                <th scope="col">前一周 / 环比</th>
                <th scope="col">来源</th>
                <th scope="col">追溯</th>
              </tr>
            </thead>
            <tbody>
              {appendix.metrics.map((metric) => (
                <tr key={metric.conceptId} data-testid={`angelica-report-appendix-${metric.conceptId}`}>
                  <th scope="row">
                    <strong>{metric.name}</strong>
                    <small>{metric.conceptId} · {formatMetricAggregationLabel(metric.aggregation)}</small>
                  </th>
                  <td>
                    <span>{formatNullable(metric.summary?.mean ?? null, metric.unit)}</span>
                    <small>中位数 {formatNullable(metric.summary?.median ?? null, metric.unit)}</small>
                  </td>
                  <td>{metric.summary ? `${formatNumber(metric.summary.min ?? 0, 2)} – ${formatNumber(metric.summary.max ?? 0, 2)} ${metric.unit}` : '—'}</td>
                  <td>
                    <span>{metric.sampleCount ?? '—'} 条 / {metric.observedDays} 天</span>
                    <small>缺失 {metric.missingDays} 天 · {SAMPLE_STATUS_LABELS[metric.sampleStatus]}</small>
                  </td>
                  <td>
                    <span>{formatNullable(metric.previousWeek.mean, metric.unit)}</span>
                    <small>{metric.changePercent === null ? '不可比' : formatChangePercent(metric.changePercent)}</small>
                  </td>
                  <td>{metric.sources.length > 0 ? metric.sources.map((source) => `${labelFor(SOURCE_LABELS, source.source)} ${source.days} 天`).join(' · ') : '无记录'}</td>
                  <td>
                    <button type="button" className="ag-text-button" onClick={() => onTrace(metric)} data-testid={`angelica-report-trace-${metric.conceptId}`}>
                      原始记录
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

function ReportObservationModal({
  api,
  metric,
  appendix,
  timezone,
  onClose,
}: {
  api: PageProps['api'];
  metric: AngelicaReportMetric;
  appendix: AngelicaReportAppendix;
  timezone: string;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AngelicaObservationList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api.observations({
      concept: metric.conceptId,
      start: appendix.startTs,
      end: appendix.endTs - 1,
      page,
      pageSize: 20,
      includeExcluded: true,
    }, controller.signal)
      .then(setData)
      .catch((caught) => {
        if (isAbortError(caught)) return;
        setError(messageOf(caught, '原始记录读取失败'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, appendix.endTs, appendix.startTs, metric.conceptId, page, retry]);

  return (
    <Modal title={`${metric.name} · 原始记录`} eyebrow="SOURCE TRACE" onClose={onClose} testId="angelica-report-trace-modal" className="ag-pha-trace-modal">
      <p className="ag-pha-modal-copy">
        指标 {metric.conceptId} · 报告时区 {timezone}。以下按原始记录时间倒序展示；周报统计仍按每日最高优先级来源聚合，不等同于此处全部记录直接求均值。
      </p>
      {error ? (
        <div className="ag-form-error" role="alert">
          <span>{error}</span>
          <button type="button" className="ag-text-button" onClick={() => setRetry((value) => value + 1)}>重试</button>
        </div>
      ) : null}
      {loading && !data ? <p className="ag-pha-report-empty-copy">正在读取原始记录…</p> : null}
      {data && data.items.length > 0 ? (
        <div className="ag-pha-trace-list" data-testid="angelica-report-trace-list">
          {data.items.map((item) => (
            <article key={item.id}>
              <div>
                <strong>{formatValueWithUnit(item.value, item.unit, item.valueText)}</strong>
                <span>{formatTimestamp(item.ts, timezone, 'full')}</span>
              </div>
              <p>#{item.id} · {labelFor(SOURCE_LABELS, item.source)}{item.device ? ` · ${item.device}` : ''} · {item.granularity}</p>
              {item.notes ? <small>{item.notes}</small> : null}
            </article>
          ))}
        </div>
      ) : null}
      {data && !loading && data.items.length === 0 ? <p className="ag-pha-report-empty-copy">当前筛选下没有原始记录。</p> : null}
      {data ? (
        <div className="ag-pager">
          <span className="ag-pager-summary">共 {data.total} 条 · 第 {data.page}/{data.totalPages} 页</span>
          <div className="ag-pager-actions">
            <button type="button" className="ag-page-button" disabled={loading || page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>上一页</button>
            <button type="button" className="ag-page-button" disabled={loading || page >= data.totalPages} onClick={() => setPage((value) => value + 1)} data-testid="angelica-report-trace-next">下一页</button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export function ReportsPage({ api, openHealthCoach, navigate }: PageProps) {
  const [reports, setReports] = useState<AngelicaReportSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AngelicaReport | null>(null);
  const [review, setReview] = useState<AngelicaReportReview | null>(null);
  const [traceMetric, setTraceMetric] = useState<AngelicaReportMetric | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [weekStart, setWeekStart] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AngelicaReportSummary | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const refresh = useCallback(() => {
    setError(null);
    setReloadTick((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .reports(controller.signal)
      .then((payload) => {
        const nextReports = sortReportSummaries(payload.reports);
        setReports(nextReports);
        setSelectedId((current) => {
          if (current !== null && nextReports.some((report) => report.id === current)) {
            return current;
          }
          return nextReports[0]?.id ?? null;
        });
      })
      .catch((caught) => {
        if (isAbortError(caught)) return;
        setError(messageOf(caught, '读取周报失败'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, reloadTick]);

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null);
      setReview(null);
      setTraceMetric(null);
      setDetailLoading(false);
      return;
    }
    const controller = new AbortController();
    setDetail((current) => (current && current.id === selectedId ? current : null));
    setReview((current) => (current && current.reportId === selectedId ? current : null));
    setTraceMetric(null);
    setDetailLoading(true);
    setError(null);
    api
      .report(selectedId, controller.signal)
      .then((payload) => {
        setDetail(payload.report);
        setReview(payload.review ?? null);
      })
      .catch((caught) => {
        if (isAbortError(caught)) return;
        setError(messageOf(caught, '读取周报详情失败'));
        setDetail(null);
        setReview(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [api, selectedId, reloadTick]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleGenerate = async (): Promise<void> => {
    setGenerating(true);
    setError(null);
    try {
      const payload = await api.generateWeeklyReport(weekStart.trim() || null);
      const report = payload.report;
      const summary = reportSummaryFromReport(report);
      setReports((current) => {
        const next = current.filter((item) => item.id !== summary.id);
        next.push(summary);
        return sortReportSummaries(next);
      });
      setDetail(report);
      setReview(payload.review ?? null);
      setSelectedId(report.id);
      setNotice(payload.created ? '周报已生成' : '周报已更新');
    } catch (caught) {
      setError(messageOf(caught, '生成周报失败'));
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    const targetId = deleteTarget.id;
    try {
      await api.deleteReport(targetId);
      const remaining = reports.filter((report) => report.id !== targetId);
      setReports(remaining);
      setDeleteTarget(null);
      setDetail(null);
      setReview(null);
      setTraceMetric(null);
      if (selectedId === targetId) setSelectedId(remaining[0]?.id ?? null);
      setNotice('报告已删除');
    } catch (caught) {
      setError(messageOf(caught, '删除周报失败'));
    } finally {
      setDeleting(false);
    }
  };

  const handleGenerateReview = (): void => {
    if (!detail || !openHealthCoach) return;
    const nextStart = shiftDay(detail.periodEnd, 1);
    const nextEnd = shiftDay(nextStart, 6);
    openHealthCoach(
      `用户已在每周复盘中明确点击“生成 AI 解读”，请求生成并保存报告 #${detail.id}（当前 revision ${detail.revision}，updatedAt ${detail.updatedAt}）的独立解读。请先调用 angelica_get_report 读取并核对当前 revision，再调用 angelica_save_report_review。解读用中文纯文本，明确分为【记录事实】【统计线索】【用户上下文】【AI 假设与局限】；只使用报告真实数据，不编造数值，不作诊断，不把相关写成因果，不改写事实报告。同时保存 1–3 个 ${nextStart} 至 ${nextEnd} 的下周行动草案，草案必须具体、温和、可执行，并尽量不与报告中的现有目标重复。每个草案使用 goal 或 training_plan 的完整合法 payload；此时只保存草案，不创建目标或训练计划。用户点击已构成这次保存解读与草案的明确请求，请直接调用保存工具，由 Host 展示最终写入审批。`,
      { autoSend: true },
    );
    setNotice('已发送解读请求；保存前仍需在 Angelica 中批准');
  };

  const handleApplyAction = (action: AngelicaReportAction): void => {
    if (!detail || !review || review.stale || !openHealthCoach) return;
    openHealthCoach(
      `用户已在报告 #${detail.id}（revision ${detail.revision}）中明确点击“审批并创建”，要求仅转换行动草案 #${action.id}「${action.title}」（${action.kind}）。请调用 angelica_apply_report_action，action_id=${action.id}；不要修改 payload，不要同时创建其他草案，不要改用 angelica_create_goal 或 angelica_create_training_plan 绕过。Host 会再次请求最终批准；若用户拒绝，保持草案不变且不要重试。`,
      { autoSend: true },
    );
    setNotice('已发送草案转换请求；请在 Angelica 审批中确认');
  };

  const selectedSummary = reports.find((report) => report.id === selectedId) ?? null;
  const period = detail?.content.period;
  const coverage = detail?.content.coverage;

  return (
    <div className="ag-business ag-pha-report-page" data-testid="angelica-reports-page">
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">WEEKLY REVIEW</span>
          <h2 className="ag-health-title">每周复盘</h2>
          <p className="ag-health-subtitle">
            用一周节奏、饮食、训练和核心指标回看真实记录，再对照前一周与目标周期。报告只陈述数据和局限，不替代医疗判断。
          </p>
        </div>
        <div className="ag-business-actions">
          <button
            type="button"
            className="ag-text-button"
            onClick={refresh}
            disabled={loading}
            data-testid="angelica-reports-refresh"
          >
            {loading ? '读取中…' : '刷新'}
          </button>
        </div>
      </header>

      <div className="ag-pha-note" role="status">
        报告由本地记录生成；缺失日不补零。留空周起始日期会生成最近一个完整自然周，也可以选择任意已结束周的周一补生成或更新。
      </div>

      <div className="ag-pha-report-toolbar">
        <label className="ag-pha-report-week-field">
          <span>周起始（周一，可留空）</span>
          <input
            type="date"
            className="ag-input"
            value={weekStart}
            onChange={(event) => setWeekStart(event.target.value)}
            data-testid="angelica-reports-week-start"
          />
        </label>
        <button
          type="button"
          className="ag-button-primary"
          onClick={() => void handleGenerate()}
          disabled={generating}
          data-testid="angelica-reports-generate"
        >
          {generating ? '生成中…' : '生成 / 更新复盘'}
        </button>
      </div>

      {error ? (
        <div className="ag-error-card" role="alert" data-testid="angelica-reports-error">
          <span>{error}</span>
          <button type="button" className="ag-text-button" onClick={refresh}>
            重试
          </button>
        </div>
      ) : null}

      <div className="ag-pha-report-layout">
        <aside className="ag-pha-report-library" aria-label="报告库">
          <div className="ag-pha-report-library-head">
            <div>
              <span className="ag-module-eyebrow">LIBRARY</span>
              <h3 className="ag-pha-report-library-title">报告库</h3>
            </div>
            <span className="ag-pha-report-library-count">
              {loading ? '正在读取…' : `${reports.length} 份`}
            </span>
          </div>
          {reports.length > 0 ? (
            <div className="ag-pha-report-list">
              {reports.map((report) => {
                const active = report.id === selectedId;
                return (
                  <button
                    key={report.id}
                    type="button"
                    className={`ag-pha-report-item${active ? ' is-active' : ''}`}
                    onClick={() => setSelectedId(report.id)}
                    aria-pressed={active}
                    data-testid={`angelica-report-item-${report.id}`}
                  >
                    <span className="ag-pha-report-item-title">{report.title}</span>
                    <span className="ag-pha-report-item-meta">
                      {report.metricsWithData}/{report.metricsCount} 项指标有数据 · {report.goalCount} 个目标 · {report.memoryCount} 条记忆
                    </span>
                    <span className="ag-pha-report-item-meta">
                      {labelFor(REPORT_SOURCE_LABELS, report.generatedBy)} · {formatIso(report.generatedAt, report.timezone)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="ag-pha-empty-panel" data-testid="angelica-reports-empty">
              <p className="ag-pha-empty-copy">
                {loading ? '正在读取周报…' : '还没有周报。生成最近一个完整自然周，开始第一次复盘。'}
              </p>
            </div>
          )}
        </aside>

        <section
          className="ag-pha-report-detail"
          aria-live="polite"
          data-testid="angelica-report-detail"
        >
          {detailLoading && !detail ? (
            <div className="ag-pha-empty-panel">
              <p className="ag-pha-empty-copy">正在读取报告…</p>
            </div>
          ) : detail && period && coverage ? (
            <>
              <div className="ag-pha-report-hero">
                <div>
                  <span className="ag-module-eyebrow">WEEKLY REVIEW</span>
                  <h3 className="ag-pha-report-title">{detail.title}</h3>
                  <p className="ag-pha-report-period">
                    {period.startDay}（{formatWeekday(period.startDay)}）至 {period.endDay}（
                    {formatWeekday(period.endDay)}） · {period.days} 天 · {period.timezone}
                  </p>
                  <p className="ag-pha-report-meta">
                    {coverage.metricsWithData}/{coverage.metricsCount} 项核心指标有数据 · 饮食 {coverage.dietDays ?? '—'} 天 · 训练 {coverage.trainingDays ?? '—'} 天 · {coverage.goalCount} 个目标
                  </p>
                  <p className="ag-pha-report-meta">
                    {labelFor(REPORT_SOURCE_LABELS, detail.generatedBy)} · 修订 {detail.revision} · 生成于 {formatIso(detail.generatedAt, detail.timezone, 'full')}
                  </p>
                </div>
                <button
                  type="button"
                  className="ag-text-button ag-pha-danger"
                  onClick={() => setDeleteTarget(selectedSummary ?? reportSummaryFromReport(detail))}
                  disabled={deleting}
                  data-testid="angelica-report-delete"
                >
                  删除报告
                </button>
              </div>

              <ReportReviewSection
                report={detail}
                review={review}
                coachAvailable={Boolean(openHealthCoach)}
                onGenerate={handleGenerateReview}
                onRefresh={refresh}
                onApply={handleApplyAction}
                onNavigate={(page) => navigate?.(page)}
              />

              {detail.content.clues ? <ReportClues clues={detail.content.clues} /> : null}

              {detail.content.daily ? <WeeklyRhythm days={detail.content.daily} /> : null}

              {detail.content.diet && detail.content.training ? (
                <ReportLifestyle diet={detail.content.diet} training={detail.content.training} />
              ) : (
                <div className="ag-pha-note" data-testid="angelica-report-legacy-note">
                  这是一份 V1 历史报告，仅包含核心指标、目标和健康记忆。选择同一周重新生成，可补充七天节奏、饮食和训练汇总。
                </div>
              )}

              {detail.content.schemaVersion < 3 ? (
                <div className="ag-pha-note" data-testid="angelica-report-v3-legacy-note">
                  这是一份 V{detail.content.schemaVersion} 历史事实报告。选择同一周重新生成，可补充确定性变化线索与完整数据附录；已有 AI 解读不会因重新生成而改写事实历史。
                </div>
              ) : null}

              {detail.content.highlights.length > 0 ? (
                <div className="ag-pha-report-section">
                  <h4 className="ag-pha-report-section-title">本周要点</h4>
                  <ul className="ag-pha-report-highlights">
                    {detail.content.highlights.map((highlight, index) => (
                      <li key={`${index}-${highlight}`}>{highlight}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="ag-pha-report-section">
                <h4 className="ag-pha-report-section-title">核心指标</h4>
                <div className="ag-pha-report-metrics">
                  {detail.content.metrics.map((metric) => (
                    <ReportMetricCard key={metric.conceptId} metric={metric} />
                  ))}
                </div>
              </div>

              <div className="ag-pha-report-section">
                <h4 className="ag-pha-report-section-title">目标周期</h4>
                {detail.content.goals.length > 0 ? (
                  <div className="ag-pha-report-goals">
                    {detail.content.goals.map((goal) => (
                      <ReportGoalCard key={goal.id} goal={goal} />
                    ))}
                  </div>
                ) : (
                  <p className="ag-pha-report-empty-copy">
                    本周没有当前进行中的按日、按周目标周期。
                  </p>
                )}
              </div>

              <div className="ag-pha-report-section">
                <h4 className="ag-pha-report-section-title">当前健康记忆</h4>
                {detail.content.memories.length > 0 ? (
                  <div className="ag-pha-report-memories">
                    {detail.content.memories.map((memory) => (
                      <article key={memory.id} className="ag-pha-report-memory">
                        <div className="ag-pha-report-memory-head">
                          <span className="ag-pill">
                            {labelFor(MEMORY_CATEGORY_LABELS, memory.category)}
                          </span>
                          <span className="ag-pha-report-memory-source">
                            {labelFor(MEMORY_SOURCE_LABELS, memory.source)}
                          </span>
                        </div>
                        <p className="ag-pha-report-memory-summary">{memory.summary}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="ag-pha-report-empty-copy">当前没有有效的健康记忆。</p>
                )}
              </div>

              {detail.content.appendix ? (
                <ReportAppendix appendix={detail.content.appendix} onTrace={setTraceMetric} />
              ) : null}

              <div className="ag-pha-report-section">
                <h4 className="ag-pha-report-section-title">数据说明</h4>
                <ul className="ag-pha-report-limitations">
                  {detail.content.limitations.map((limitation, index) => (
                    <li key={`${index}-${limitation}`}>{limitation}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="ag-pha-empty-panel" data-testid="angelica-reports-empty-detail">
              <p className="ag-pha-empty-copy">
                {loading ? '正在读取周报…' : '选择左侧报告查看详情，或生成一份新周报。'}
              </p>
            </div>
          )}
        </section>
      </div>

      {traceMetric && detail?.content.appendix ? (
        <ReportObservationModal
          api={api}
          metric={traceMetric}
          appendix={detail.content.appendix}
          timezone={detail.timezone}
          onClose={() => setTraceMetric(null)}
        />
      ) : null}

      {deleteTarget ? (
        <Modal
          title="删除周报"
          eyebrow="PHA REPORTS"
          onClose={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          testId="angelica-report-delete-modal"
        >
          <p className="ag-pha-modal-copy">
            确定删除「{deleteTarget.title}」吗？删除后该周报不会再出现在报告库中，其他健康记录不受影响。
          </p>
          <div className="ag-form-actions">
            <button
              type="button"
              className="ag-text-button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              取消
            </button>
            <button
              type="button"
              className="ag-button-primary ag-pha-danger-button"
              onClick={() => void handleDelete()}
              disabled={deleting}
              data-testid="angelica-report-delete-confirm"
            >
              {deleting ? '删除中…' : '删除周报'}
            </button>
          </div>
        </Modal>
      ) : null}

      {notice ? (
        <div className="ag-toast" role="status" aria-live="polite">
          {notice}
        </div>
      ) : null}
    </div>
  );
}
