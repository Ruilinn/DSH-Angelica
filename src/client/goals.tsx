import { useEffect, useState } from 'react';
import type {
  AngelicaGoal,
  AngelicaGoalComparator,
  AngelicaGoalList,
  AngelicaGoalPeriod,
  AngelicaGoalPhase,
  AngelicaGoalPeriodProgress,
  AngelicaGoalSampleStatus,
  AngelicaGoalStatus,
} from './api.js';
import { GoalFormModal } from './goal-form-modal.js';
import {
  DOMAIN_LABELS,
  SOURCE_LABELS,
  formatDayLabel,
  formatNumber,
  formatValueWithUnit,
  labelFor,
} from './format.js';
import type { PageProps } from './registry.js';
import { EmptyState } from './ui.js';

const COMPARATOR_LABELS: Record<AngelicaGoalComparator, string> = {
  gte: '不低于（≥）',
  lte: '不高于（≤）',
  eq: '等于（=）',
  between: '区间内',
};

const PERIOD_LABELS: Record<AngelicaGoalPeriod, string> = {
  day: '每日',
  week: '每周（周一开始）',
  month: '每月（自然月）',
  custom: '自定义区间',
};

const GOAL_STATUS_LABELS: Record<AngelicaGoalStatus, string> = {
  active: '进行中',
  paused: '已暂停',
  completed: '已完成',
  archived: '已归档',
};

const GOAL_STATUS_TONES: Record<AngelicaGoalStatus, string> = {
  active: 'info',
  paused: 'warn',
  completed: 'success',
  archived: 'muted',
};

const PHASE_LABELS: Record<AngelicaGoalPhase, string> = {
  not_started: '尚未开始',
  in_progress: '进行中',
  completed: '区间已结束',
  unavailable: '指标不可用',
  incomplete: '信息不完整',
};

const SAMPLE_LABELS: Record<AngelicaGoalSampleStatus, string> = {
  no_data: '无数据',
  insufficient: '样本不足',
  sufficient: '样本充足',
};

const PERIOD_STATUS_LABELS: Record<AngelicaGoalPeriodProgress['status'], string> = {
  met: '达成',
  not_met: '未达成',
  insufficient: '样本不足',
  no_data: '无数据',
  in_progress: '进行中',
  upcoming: '未开始',
};

type Tone = 'info' | 'success' | 'warn' | 'danger' | 'muted';

function goalUnit(goal: AngelicaGoal): string {
  return goal.metricUnit ?? goal.unit ?? '';
}

function targetText(goal: AngelicaGoal): string {
  const unit = goalUnit(goal);
  const unitText = unit ? ` ${unit}` : '';
  if (goal.comparator === 'between') {
    const upper =
      goal.targetValueMax === null || goal.targetValueMax === undefined
        ? ''
        : `–${formatNumber(goal.targetValueMax, 2)}`;
    return `${formatNumber(goal.targetValue, 2)}${upper}${unitText}`;
  }
  const comparator =
    goal.comparator === 'gte' ? '≥' : goal.comparator === 'lte' ? '≤' : '=';
  return `${comparator} ${formatNumber(goal.targetValue, 2)}${unitText}`;
}

function periodRangeLabel(period: Pick<AngelicaGoalPeriodProgress, 'startDay' | 'endDay'>): string {
  if (period.startDay === period.endDay) return formatDayLabel(period.startDay);
  return `${formatDayLabel(period.startDay)}–${formatDayLabel(period.endDay)}`;
}

function sampleTone(status: AngelicaGoalSampleStatus | null): Tone {
  if (status === 'sufficient') return 'success';
  if (status === 'insufficient') return 'warn';
  return 'muted';
}

function periodTone(period: AngelicaGoalPeriodProgress): Tone {
  if (period.status === 'met') return 'success';
  if (period.status === 'not_met') return 'danger';
  if (period.status === 'insufficient') return 'warn';
  if (period.status === 'no_data' || period.status === 'upcoming') return 'muted';
  if (period.sampleStatus === 'no_data') return 'muted';
  if (period.sampleStatus === 'insufficient') return 'warn';
  if (period.targetMet === true) return 'success';
  return 'info';
}

function currentPeriodLabel(period: AngelicaGoalPeriodProgress): string {
  if (period.status === 'in_progress') {
    if (period.sampleStatus === 'no_data') return '当前周期尚无数据';
    if (period.sampleStatus === 'insufficient') return '当前周期样本不足';
    return period.targetMet === true ? '当前周期已达标' : '当前周期进行中';
  }
  return PERIOD_STATUS_LABELS[period.status];
}

function GoalProgressView({ goal }: { goal: AngelicaGoal }) {
  const progress = goal.progress;
  const unit = goalUnit(goal);

  if (
    progress.status === 'not_started' ||
    progress.status === 'unavailable' ||
    progress.status === 'incomplete'
  ) {
    return (
      <div className="ag-goal-progress" data-testid={`angelica-goal-progress-${goal.id}`}>
        <div className="ag-goal-progress-head">
          <span
            className={`ag-pill ag-goal-pill ag-goal-pill--${
              progress.status === 'not_started' ? 'muted' : 'danger'
            }`}
            data-testid={`angelica-goal-sample-${goal.id}`}
          >
            {PHASE_LABELS[progress.status]}
          </span>
          {progress.message ? (
            <p className="ag-goal-message">{progress.message}</p>
          ) : null}
        </div>
      </div>
    );
  }

  const coverage = progress.dataCoverage;
  const current = progress.currentPeriod;
  const begunPeriods = progress.periods.filter((period) => period.status !== 'upcoming');
  const visiblePeriods = begunPeriods.slice(-8);

  return (
    <div className="ag-goal-progress" data-testid={`angelica-goal-progress-${goal.id}`}>
      <div className="ag-goal-progress-head">
        {coverage ? (
          <>
            <span
              className={`ag-pill ag-goal-pill ag-goal-pill--${sampleTone(
                coverage.sampleStatus,
              )}`}
              data-testid={`angelica-goal-sample-${goal.id}`}
            >
              {SAMPLE_LABELS[coverage.sampleStatus]}
            </span>
            <span className="ag-goal-coverage">
              已观察 {coverage.observedDays}/{coverage.elapsedDays} 天
              （{formatNumber(coverage.coveragePercent, 0)}%），
              {coverage.sampleCount} 条观测
            </span>
          </>
        ) : null}
      </div>

      {progress.message ? <p className="ag-goal-message">{progress.message}</p> : null}

      <div className="ag-goal-stats" aria-label="已结束周期统计">
        <div>
          <span>已结束周期</span>
          <strong>{progress.completedPeriods}</strong>
        </div>
        <div>
          <span>达成</span>
          <strong>{progress.metPeriods}</strong>
        </div>
        <div>
          <span>未达成</span>
          <strong>{progress.notMetPeriods}</strong>
        </div>
        <div>
          <span>样本不足</span>
          <strong>{progress.insufficientPeriods}</strong>
        </div>
        <div>
          <span>无数据</span>
          <strong>{progress.missingPeriods}</strong>
        </div>
      </div>

      {current ? (
        <div className="ag-goal-current" data-testid={`angelica-goal-current-${goal.id}`}>
          <div className="ag-goal-current-copy">
            <span className="ag-module-eyebrow">CURRENT PERIOD</span>
            <strong>当前周期 {periodRangeLabel(current)}</strong>
            <span className="ag-goal-current-meta">
              观察 {current.observedDays}/{current.expectedDays} 天 · {current.sampleCount} 条观测
            </span>
          </div>
          <div className="ag-goal-current-value">
            <span>当前值</span>
            <strong>
              {current.value === null
                ? '尚无数据'
                : formatValueWithUnit(current.value, unit || null)}
            </strong>
          </div>
          <span className={`ag-pill ag-goal-pill ag-goal-pill--${periodTone(current)}`}>
            {currentPeriodLabel(current)}
          </span>
        </div>
      ) : null}

      {progress.upcomingPeriods > 0 ? (
        <p className="ag-goal-upcoming-note">
          另有 {progress.upcomingPeriods} 个未来周期尚未开始，不参与当前统计。
        </p>
      ) : null}

      {visiblePeriods.length > 0 ? (
        <div className="ag-goal-periods" data-testid={`angelica-goal-periods-${goal.id}`}>
          {visiblePeriods.map((period) => (
            <span
              key={`${period.startDay}:${period.endDay}`}
              className={`ag-goal-period ag-goal-period--${period.status}`}
              title={`${period.startDay} 至 ${period.endDay}；${PERIOD_STATUS_LABELS[period.status]}`}
            >
              <span>{periodRangeLabel(period)}</span>
              <strong>
                {period.value === null ? '—' : formatNumber(period.value, 2)}
              </strong>
              <span>{PERIOD_STATUS_LABELS[period.status]}</span>
            </span>
          ))}
          {begunPeriods.length > visiblePeriods.length ? (
            <span className="ag-goal-periods-more">
              仅显示最近 {visiblePeriods.length} 个周期（共 {begunPeriods.length} 个）
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface GoalCardProps {
  goal: AngelicaGoal;
  deleting: boolean;
  onEdit: (goal: AngelicaGoal) => void;
  onDelete: (goal: AngelicaGoal) => void;
}

function GoalCard({ goal, deleting, onEdit, onDelete }: GoalCardProps) {
  const unit = goalUnit(goal);
  return (
    <article className="ag-module ag-goal-card" data-testid={`angelica-goal-${goal.id}`}>
      <header className="ag-module-header ag-goal-card-head">
        <div>
          <span className="ag-module-eyebrow">
            {labelFor(DOMAIN_LABELS, goal.domain)} · {goal.metricRef}
          </span>
          <h3 className="ag-module-title ag-goal-title">{goal.title}</h3>
          <p className="ag-module-caption">
            {goal.metricName === null
              ? `${goal.metricRef}（指标不可用）`
              : `${goal.metricName}（${goal.metricRef}）`}
            {unit ? ` · ${unit}` : ''}
            {goal.metricAgg ? ` · 日聚合：${goal.metricAgg}` : ''}
          </p>
        </div>
        <div className="ag-goal-card-actions">
          <span
            className={`ag-pill ag-goal-pill ag-goal-pill--${GOAL_STATUS_TONES[goal.status]}`}
            title="目标状态"
          >
            {GOAL_STATUS_LABELS[goal.status]}
          </span>
          <span className="ag-pill ag-pill--muted">
            {labelFor(SOURCE_LABELS, goal.source)}
          </span>
          <button
            type="button"
            className="ag-text-button"
            onClick={() => onEdit(goal)}
            data-testid={`angelica-goal-edit-${goal.id}`}
          >
            编辑
          </button>
          <button
            type="button"
            className="ag-text-button ag-goal-delete"
            disabled={deleting}
            onClick={() => onDelete(goal)}
            data-testid={`angelica-goal-delete-${goal.id}`}
          >
            {deleting ? '删除中…' : '删除'}
          </button>
        </div>
      </header>
      <div className="ag-module-body ag-goal-card-body">
        <div className="ag-goal-target">
          <div className="ag-goal-target-main">
            <span className="ag-goal-line-label">目标</span>
            <strong className="ag-goal-target-value">{targetText(goal)}</strong>
          </div>
          <div className="ag-goal-target-meta">
            <span>比较方式：{COMPARATOR_LABELS[goal.comparator]}</span>
            <span>评估周期：{PERIOD_LABELS[goal.period]}</span>
            <span>
              起止：{goal.startDay ?? '—'} 至 {goal.endDay ?? '—'}
            </span>
            <span>进度阶段：{PHASE_LABELS[goal.progress.status]}</span>
          </div>
        </div>
        {goal.notes ? <p className="ag-goal-notes">{goal.notes}</p> : null}
        <GoalProgressView goal={goal} />
      </div>
    </article>
  );
}

export function GoalsPage({ api, notifyDataChanged }: PageProps) {
  const [data, setData] = useState<AngelicaGoalList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [modalGoal, setModalGoal] = useState<AngelicaGoal | 'new' | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api
      .goals(null, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : '目标读取失败');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, reloadTick]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openCreate = (): void => {
    setModalGoal('new');
  };

  const handleSaved = (): void => {
    const created = modalGoal === 'new';
    setModalGoal(null);
    setToast(created ? '目标已创建' : '目标已更新');
    setReloadTick((value) => value + 1);
    notifyDataChanged?.();
  };

  const handleDelete = async (goal: AngelicaGoal): Promise<void> => {
    if (deletingId !== null) return;
    if (!window.confirm(`删除目标「${goal.title}」？删除目标不会删除原始健康观测。`)) return;
    setDeletingId(goal.id);
    try {
      await api.deleteGoal(goal.id);
      setToast('目标已删除');
      setReloadTick((value) => value + 1);
      notifyDataChanged?.();
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : '目标删除失败');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="angelica-page ag-business ag-goals-page"
      data-testid="angelica-goals-page"
      aria-busy={loading}
    >
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">GOALS</span>
          <h2 className="ag-health-title">目标</h2>
          <p className="ag-health-subtitle">设定可量化目标，用真实观测跟踪进展</p>
        </div>
        <div className="ag-business-actions">
          {loading ? (
            <span className="ag-pill ag-pill--muted">
              <span className="ag-spinner" aria-hidden="true" />
              正在更新
            </span>
          ) : null}
          <button
            type="button"
            className="ag-text-button"
            disabled={loading}
            onClick={() => setReloadTick((value) => value + 1)}
            data-testid="angelica-goals-refresh"
          >
            刷新
          </button>
          <button
            type="button"
            className="ag-button-primary"
            onClick={openCreate}
            data-testid="angelica-goals-add"
          >
            新建目标
          </button>
        </div>
      </header>

      <p className="ag-form-hint ag-goals-hint">
        目标进度只从真实观测计算，缺失日不补 0；已结束周期与当前周期分开统计。
        观察日覆盖率低于 80% 的周期会明确标记“样本不足”，不会用缺失数据凑出结论。
        {data ? ` 今日 ${data.today}（时区 ${data.timezone}）。` : ''}
      </p>

      {error ? (
        <div className="ag-error-card" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="ag-text-button"
            onClick={() => setReloadTick((value) => value + 1)}
            data-testid="angelica-goals-retry"
          >
            重试
          </button>
        </div>
      ) : null}

      {loading && !data ? (
        <section className="ag-module">
          <div className="ag-module-body">
            <div className="ag-data-loading" role="status" aria-live="polite">
              <span className="ag-spinner" aria-hidden="true" />
              <span>正在读取目标</span>
            </div>
          </div>
        </section>
      ) : null}

      {data && data.goals.length === 0 && !error ? (
        <EmptyState title="还没有目标">
          <p>创建一个可量化目标，用真实的健康观测跟踪进度。</p>
          <button
            type="button"
            className="ag-button-primary"
            onClick={openCreate}
            data-testid="angelica-goals-empty-add"
          >
            创建第一个目标
          </button>
        </EmptyState>
      ) : null}

      {data && data.goals.length > 0 ? (
        <div className="ag-goal-list" data-testid="angelica-goals-list">
          {data.goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              deleting={deletingId === goal.id}
              onEdit={(selected) => setModalGoal(selected)}
              onDelete={(selected) => void handleDelete(selected)}
            />
          ))}
        </div>
      ) : null}

      {modalGoal !== null ? (
        <GoalFormModal
          api={api}
          editGoal={modalGoal === 'new' ? null : modalGoal}
          onClose={() => setModalGoal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {toast ? (
        <div className="ag-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
