import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type {
  AngelicaDietDay,
  AngelicaGoal,
  AngelicaStatus,
  AngelicaSyncResult,
  AngelicaTrainingDay,
  AngelicaTrainingSession,
  AngelicaTrend,
  AngelicaTrendPoint,
} from './api.js';
import {
  SOURCE_LABELS,
  currentLocalDay,
  formatDayLabel,
  formatIso,
  formatNumber,
  formatSnapshotMode,
  formatTimestamp,
  formatValueWithUnit,
  formatWeekday,
  labelFor,
  shiftDay,
} from './format.js';
import type { PageProps } from './registry.js';
import { TrendChart } from './trend-chart.js';

type OverviewKey =
  | 'status'
  | 'sleep'
  | 'restingHeartRate'
  | 'steps'
  | 'activeEnergy'
  | 'bodyMass'
  | 'diet'
  | 'training'
  | 'goals';

interface PhaOverviewData {
  status: AngelicaStatus | null;
  sleep: AngelicaTrend | null;
  restingHeartRate: AngelicaTrend | null;
  steps: AngelicaTrend | null;
  activeEnergy: AngelicaTrend | null;
  bodyMass: AngelicaTrend | null;
  diet: AngelicaDietDay | null;
  training: AngelicaTrainingDay | null;
  goals: AngelicaGoal[];
  errors: Partial<Record<OverviewKey, string>>;
}

type ExpandedDomain = 'sleep' | 'training' | 'diet';

const EMPTY_DATA: PhaOverviewData = {
  status: null,
  sleep: null,
  restingHeartRate: null,
  steps: null,
  activeEnergy: null,
  bodyMass: null,
  diet: null,
  training: null,
  goals: [],
  errors: {},
};

const ERROR_LABELS: Record<OverviewKey, string> = {
  status: '同步状态',
  sleep: '睡眠',
  restingHeartRate: '静息心率',
  steps: '步数',
  activeEnergy: '活动能量',
  bodyMass: '体重',
  diet: '今日饮食',
  training: '今日运动',
  goals: '目标',
};

const SYNC_REASON_LABELS: Record<string, string> = {
  disabled: '同步已停用',
  'already-running': '已有同步任务正在执行',
  'no-new-rows': '没有新的源数据',
  'source-not-found': '未找到 Watch 源数据库',
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function latestPoint(trend: AngelicaTrend | null): AngelicaTrendPoint | null {
  return trend?.points.at(-1) ?? null;
}

function pointForDay(trend: AngelicaTrend | null, day: string): AngelicaTrendPoint | null {
  return trend?.points.find((point) => point.day === day) ?? null;
}

function pointValue(point: AngelicaTrendPoint | null): number | null {
  return point && Number.isFinite(point.value) ? point.value : null;
}

function sleepText(minutes: number | null): string | null {
  if (minutes === null || !Number.isFinite(minutes)) return null;
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} 分钟`;
  if (rest === 0) return `${hours} 小时`;
  return `${hours} 小时 ${rest} 分`;
}

function sourcesText(sources: Array<string | null | undefined>): string {
  const unique = Array.from(new Set(sources.filter((source): source is string => Boolean(source))));
  if (unique.length === 0) return '未标注';
  return unique.map((source) => labelFor(SOURCE_LABELS, source)).join(' / ');
}

function sessionDuration(sessions: AngelicaTrainingSession[]): number | null {
  let total: number | null = null;
  for (const session of sessions) {
    for (const metric of session.metrics) {
      if (!metric.conceptId.endsWith('_duration')) continue;
      if (metric.value === null || !Number.isFinite(metric.value)) continue;
      total = (total ?? 0) + metric.value;
    }
  }
  return total;
}

function trainingSummary(day: AngelicaTrainingDay | null): string {
  if (!day) return '读取后可查看训练记录';
  if (day.sessions.length > 0) {
    const duration = sessionDuration(day.sessions);
    return `${day.sessions.length} 次训练${duration !== null ? ` · ${formatNumber(duration, 0)} 分钟` : ''}`;
  }
  if (day.appleWorkouts.length > 0) {
    const durations = day.appleWorkouts
      .map((workout) => workout.durationMinutes)
      .filter((value): value is number => value !== null && Number.isFinite(value));
    const duration = durations.length > 0 ? durations.reduce((sum, value) => sum + value, 0) : null;
    return `Apple Watch 参考 ${day.appleWorkouts.length} 次${duration !== null ? ` · ${formatNumber(duration, 0)} 分钟` : ''}`;
  }
  const planned = day.planItems.length;
  return planned > 0 ? `今日计划 ${planned} 项 · 尚无训练记录` : '今日暂无训练记录或计划';
}

function syncReason(reason: string | undefined): string {
  if (!reason) return '本次未导入新数据';
  return SYNC_REASON_LABELS[reason] ?? reason;
}

function Metric({
  label,
  value,
  unit,
  meta,
  testId,
}: {
  label: string;
  value: string | null;
  unit?: string | null;
  meta: string;
  testId?: string;
}) {
  const missing = value === null || value === '' || value === '—';
  return (
    <div className="ag-v7-metric" data-testid={testId} data-empty={missing ? 'true' : 'false'}>
      <span className="ag-v7-metric-label">{label}</span>
      <div className="ag-v7-metric-value-row">
        <strong className={missing ? 'ag-v7-metric-value is-empty' : 'ag-v7-metric-value'}>
          {missing ? '—' : value}
        </strong>
        {!missing && unit ? <span className="ag-v7-metric-unit">{unit}</span> : null}
      </div>
      <span className="ag-v7-metric-meta">{meta}</span>
    </div>
  );
}

function DomainCard({
  domain,
  eyebrow,
  title,
  glyph,
  expanded,
  onToggle,
  onOpen,
  openLabel,
  summary,
  children,
}: {
  domain: ExpandedDomain;
  eyebrow: string;
  title: string;
  glyph: string;
  expanded: boolean;
  onToggle: () => void;
  onOpen: () => void;
  openLabel: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const detailsId = `angelica-overview-${domain}-details`;
  return (
    <section
      className={expanded ? 'ag-v7-domain is-expanded' : 'ag-v7-domain'}
      data-testid={`angelica-overview-${domain}`}
      data-expanded={expanded ? 'true' : 'false'}
    >
      <header className="ag-v7-domain-head">
        <span className={`ag-v7-domain-glyph is-${domain}`} aria-hidden="true">
          {glyph}
        </span>
        <div className="ag-v7-domain-heading">
          <span className="ag-module-eyebrow">{eyebrow}</span>
          <h3>{title}</h3>
        </div>
        <button
          type="button"
          className="ag-v7-expand-button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={detailsId}
          data-testid={`angelica-overview-${domain}-toggle`}
        >
          {expanded ? '收起分析' : '展开分析'}
          <span aria-hidden="true">{expanded ? '↑' : '↓'}</span>
        </button>
      </header>
      <div className="ag-v7-domain-summary">{summary}</div>
      <div className="ag-v7-domain-footer">
        <span>缺失数据显示为“—”，不按 0 计算</span>
        <button type="button" className="ag-text-button" onClick={onOpen}>
          {openLabel} →
        </button>
      </div>
      {expanded ? (
        <div id={detailsId} className="ag-v7-domain-details" data-testid={detailsId}>
          {children}
        </div>
      ) : null}
    </section>
  );
}

function TrendDetails({
  title,
  trend,
  error,
  loading,
}: {
  title: string;
  trend: AngelicaTrend | null;
  error?: string;
  loading: boolean;
}) {
  const latest = latestPoint(trend);
  const samples = trend?.points.reduce((sum, point) => sum + point.n, 0) ?? 0;
  const sources = sourcesText(trend?.points.map((point) => point.source) ?? []);
  return (
    <section className="ag-v7-analysis-block">
      <header className="ag-v7-analysis-head">
        <div>
          <h4>{title}</h4>
          <p>近 30 天 · 仅显示有记录的日期</p>
        </div>
        {latest ? <span className="ag-pill ag-pill--muted">最近 {formatDayLabel(latest.day)}</span> : null}
      </header>
      <TrendChart
        points={trend?.points ?? []}
        unit={trend?.unit ?? ''}
        loading={loading}
        error={error ?? null}
        emptyText="近 30 天没有记录；空白日期不代表 0。"
      />
      <dl className="ag-v7-analysis-meta">
        <div>
          <dt>最新记录</dt>
          <dd>{latest ? `${latest.day} · ${formatValueWithUnit(latest.value, trend?.unit ?? '')}` : '—'}</dd>
        </div>
        <div>
          <dt>样本</dt>
          <dd>{trend ? `${trend.points.length} 天 / ${formatNumber(samples, 0)} 条观测` : '—'}</dd>
        </div>
        <div>
          <dt>来源</dt>
          <dd>{trend && trend.points.length > 0 ? sources : '—'}</dd>
        </div>
      </dl>
    </section>
  );
}

function GoalPreview({ goal }: { goal: AngelicaGoal }) {
  const current = goal.progress.currentPeriod;
  const currentValue = current?.value;
  return (
    <li className="ag-v7-goal-item">
      <div>
        <strong>{goal.title}</strong>
        <span>{goal.metricName ?? goal.metricRef}</span>
      </div>
      <span className="ag-v7-goal-progress">
        {currentValue !== null && currentValue !== undefined
          ? formatValueWithUnit(currentValue, goal.metricUnit ?? goal.unit)
          : '本周期暂无数据'}
        {current ? ` · ${current.observedDays}/${current.expectedDays} 天有记录` : ''}
      </span>
    </li>
  );
}

export function PhaPage({ api, navigate, openHealthCoach, openSettings, notifyDataChanged }: PageProps) {
  const [data, setData] = useState<PhaOverviewData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [expanded, setExpanded] = useState<Record<ExpandedDomain, boolean>>({
    sleep: false,
    training: false,
    diet: false,
  });
  const [question, setQuestion] = useState('');
  const [askError, setAskError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<AngelicaSyncResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    const today = currentLocalDay();
    const load = async (): Promise<void> => {
      const [
        statusResult,
        sleepResult,
        restingHeartRateResult,
        stepsResult,
        activeEnergyResult,
        bodyMassResult,
        dietResult,
        trainingResult,
        goalsResult,
      ] = await Promise.allSettled([
        api.status(controller.signal),
        api.trend('sleep_asleep', 30, controller.signal),
        api.trend('resting_heart_rate', 30, controller.signal),
        api.trend('steps', 30, controller.signal),
        api.trend('active_energy', 30, controller.signal),
        api.trend('body_mass', 30, controller.signal),
        api.diet(today, controller.signal),
        api.training(today, controller.signal),
        api.goals('active', controller.signal),
      ]);
      if (!active) return;
      const errors: PhaOverviewData['errors'] = {};
      const recordError = (key: OverviewKey, result: PromiseSettledResult<unknown>): void => {
        if (result.status === 'rejected') errors[key] = errorText(result.reason);
      };
      recordError('status', statusResult);
      recordError('sleep', sleepResult);
      recordError('restingHeartRate', restingHeartRateResult);
      recordError('steps', stepsResult);
      recordError('activeEnergy', activeEnergyResult);
      recordError('bodyMass', bodyMassResult);
      recordError('diet', dietResult);
      recordError('training', trainingResult);
      recordError('goals', goalsResult);
      setData({
        status: statusResult.status === 'fulfilled' ? statusResult.value : null,
        sleep: sleepResult.status === 'fulfilled' ? sleepResult.value : null,
        restingHeartRate: restingHeartRateResult.status === 'fulfilled' ? restingHeartRateResult.value : null,
        steps: stepsResult.status === 'fulfilled' ? stepsResult.value : null,
        activeEnergy: activeEnergyResult.status === 'fulfilled' ? activeEnergyResult.value : null,
        bodyMass: bodyMassResult.status === 'fulfilled' ? bodyMassResult.value : null,
        diet: dietResult.status === 'fulfilled' ? dietResult.value : null,
        training: trainingResult.status === 'fulfilled' ? trainingResult.value : null,
        goals: goalsResult.status === 'fulfilled' ? goalsResult.value.goals : [],
        errors,
      });
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, reloadTick]);

  const openChat = (prompt?: string): void => {
    if (!openHealthCoach) {
      setAskError('当前无法打开 Angelica 对话。');
      return;
    }
    setAskError(null);
    openHealthCoach(prompt?.trim() || undefined);
  };

  const handleAsk = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    openChat(text);
    setQuestion('');
  };

  const handleSync = async (): Promise<void> => {
    if (syncing) return;
    setSyncing(true);
    setSyncResult(null);
    setSyncError(null);
    try {
      const response = await api.sync();
      setSyncResult(response.result);
      notifyDataChanged?.();
      setReloadTick((value) => value + 1);
    } catch (error: unknown) {
      setSyncError(errorText(error));
    } finally {
      setSyncing(false);
    }
  };

  const status = data.status;
  const today = data.diet?.day ?? data.training?.day ?? currentLocalDay(status?.timezone);
  const sleepPoint =
    pointForDay(data.sleep, today) ?? pointForDay(data.sleep, shiftDay(today, -1));
  const latestSleep = latestPoint(data.sleep);
  const latestRestingHeartRate = latestPoint(data.restingHeartRate);
  const stepsPoint = pointForDay(data.steps, today);
  const activeEnergyPoint = pointForDay(data.activeEnergy, today);
  const latestWeight = latestPoint(data.bodyMass);
  const diet = data.diet;
  const hasDietEntries = (diet?.entries.length ?? 0) > 0;
  const profileName = status?.profile.displayName?.trim() || '你好';
  const failedLabels = (Object.keys(data.errors) as OverviewKey[]).map((key) => ERROR_LABELS[key]);
  const latestObservationText = status?.observationRange
    ? formatTimestamp(status.observationRange.lastTs, status.timezone, 'full')
    : '—';
  const lastSyncText = status?.lastSync ? formatIso(status.lastSync.at, status.timezone, 'full') : '尚未同步';
  const toggleDomain = (domain: ExpandedDomain): void => {
    setExpanded((current) => ({ ...current, [domain]: !current[domain] }));
  };

  return (
    <div className="ag-business ag-pha-page ag-v7-overview" data-testid="angelica-pha-page">
      <header className="ag-business-head ag-v7-overview-head">
        <div>
          <span className="ag-module-eyebrow">DAILY OVERVIEW</span>
          <h2 className="ag-health-title">总览</h2>
          <p className="ag-health-subtitle">{profileName}，先看今天，再决定下一步。</p>
        </div>
        <div className="ag-v7-overview-actions">
          <span className="ag-v7-today" title={status ? `时区 ${status.timezone}` : undefined}>
            {formatDayLabel(today)} {formatWeekday(today)}
          </span>
          <button
            type="button"
            className="ag-text-button"
            onClick={() => setReloadTick((value) => value + 1)}
            disabled={loading || syncing}
            data-testid="angelica-pha-refresh"
          >
            {loading ? '读取中…' : '刷新'}
          </button>
        </div>
      </header>

      {failedLabels.length > 0 ? (
        <div className="ag-v7-notice is-warning" role="alert">
          <span>部分数据暂时不可用：{failedLabels.join('、')}。其他模块仍可独立查看。</span>
          <button type="button" className="ag-text-button" onClick={() => setReloadTick((value) => value + 1)}>
            重试
          </button>
        </div>
      ) : null}

      <section className="ag-v7-sync" aria-label="手动同步状态" data-testid="angelica-overview-sync">
        <div className="ag-v7-sync-main">
          <span
            className={status?.docker.cliAvailable ? 'ag-v7-status-dot is-available' : 'ag-v7-status-dot'}
            aria-hidden="true"
          />
          <div>
            <div className="ag-v7-sync-title-row">
              <h3>手动同步</h3>
              <span className="ag-pill ag-pill--muted">
                {status?.pollingEnabled ? '后台轮询已开启' : '按需同步'}
              </span>
            </div>
            <p>
              {status
                ? `${status.docker.cliAvailable ? 'Docker CLI 可用' : '未检测到 Docker CLI'} · 不会由此页面自动启动 Docker`
                : '正在读取同步环境…'}
            </p>
          </div>
        </div>
        <dl className="ag-v7-sync-times">
          <div>
            <dt>最近同步</dt>
            <dd>{lastSyncText}</dd>
          </div>
          <div>
            <dt>最新观测</dt>
            <dd>{latestObservationText}</dd>
          </div>
        </dl>
        <div className="ag-v7-sync-actions">
          {openSettings ? (
            <button type="button" className="ag-text-button" onClick={openSettings}>
              同步设置
            </button>
          ) : null}
          <button
            type="button"
            className="ag-button-primary"
            onClick={() => void handleSync()}
            disabled={syncing}
            data-testid="angelica-overview-sync-button"
          >
            {syncing ? '同步中…' : '立即同步'}
          </button>
        </div>
        {syncResult ? (
          <div className="ag-v7-sync-result" role="status" data-testid="angelica-overview-sync-result">
            {syncResult.skipped
              ? `同步未执行：${syncReason(syncResult.reason)}`
              : `同步完成：读取 ${formatNumber(syncResult.rowsRead, 0)} 行，新增 ${formatNumber(syncResult.inserted, 0)}，更新 ${formatNumber(syncResult.updated, 0)}，不变 ${formatNumber(syncResult.unchanged, 0)}。${formatSnapshotMode(syncResult.snapshotMode)}`}
          </div>
        ) : null}
        {syncError ? (
          <div className="ag-v7-sync-result is-error" role="alert">
            同步失败：{syncError}
          </div>
        ) : null}
      </section>

      <form className="ag-v7-coach" onSubmit={handleAsk}>
        <span className="ag-v7-coach-mark" aria-hidden="true">A</span>
        <label className="ag-v7-coach-copy" htmlFor="ag-pha-question">
          <strong>问 Angelica</strong>
          <span>结合真实记录解读变化，或把问题带进对话继续追问</span>
        </label>
        <input
          id="ag-pha-question"
          className="ag-input ag-v7-coach-input"
          value={question}
          maxLength={500}
          placeholder="例如：最近睡眠和步数有什么变化？"
          onChange={(event) => setQuestion(event.target.value)}
          data-testid="angelica-pha-question"
        />
        <button
          type="submit"
          className="ag-button-secondary"
          disabled={!openHealthCoach || question.trim().length === 0}
          data-testid="angelica-pha-ask-submit"
        >
          带入对话
        </button>
        {askError ? <p className="ag-form-error" role="alert">{askError}</p> : null}
      </form>

      <div className="ag-v7-domain-grid" aria-busy={loading}>
        <DomainCard
          domain="sleep"
          eyebrow="SLEEP & RECOVERY"
          title="睡眠与恢复"
          glyph="月"
          expanded={expanded.sleep}
          onToggle={() => toggleDomain('sleep')}
          onOpen={() => navigate?.('health')}
          openLabel="查看健康"
          summary={
            <div className="ag-v7-metric-grid">
              <Metric
                label="昨夜睡眠"
                value={loading && !data.sleep ? '读取中…' : sleepText(pointValue(sleepPoint))}
                meta={
                  sleepPoint
                    ? `${sleepPoint.day} · ${formatNumber(sleepPoint.n, 0)} 条观测`
                    : latestSleep
                      ? `昨夜未记录 · 最近 ${latestSleep.day}`
                      : '昨夜暂无睡眠记录'
                }
                testId="angelica-overview-sleep-value"
              />
              <Metric
                label="最近静息心率"
                value={
                  latestRestingHeartRate
                    ? formatNumber(latestRestingHeartRate.value, 0)
                    : loading && !data.restingHeartRate
                      ? '读取中…'
                      : null
                }
                unit={data.restingHeartRate?.unit}
                meta={latestRestingHeartRate ? `${latestRestingHeartRate.day} · 非诊断指标` : '尚无静息心率记录'}
              />
            </div>
          }
        >
          <div className="ag-v7-analysis-grid">
            <TrendDetails title="睡眠时长" trend={data.sleep} error={data.errors.sleep} loading={loading} />
            <TrendDetails
              title="静息心率"
              trend={data.restingHeartRate}
              error={data.errors.restingHeartRate}
              loading={loading}
            />
          </div>
        </DomainCard>

        <DomainCard
          domain="training"
          eyebrow="ACTIVITY & FITNESS"
          title="运动与体能"
          glyph="动"
          expanded={expanded.training}
          onToggle={() => toggleDomain('training')}
          onOpen={() => navigate?.('training')}
          openLabel="进入运动"
          summary={
            <>
              <div className="ag-v7-metric-grid">
                <Metric
                  label="今日步数"
                  value={loading && !data.steps ? '读取中…' : pointValue(stepsPoint) === null ? null : formatNumber(pointValue(stepsPoint) ?? 0, 0)}
                  unit={data.steps?.unit}
                  meta={stepsPoint ? `截至最近同步 · ${formatNumber(stepsPoint.n, 0)} 条观测` : '今日截至同步暂无记录'}
                  testId="angelica-overview-steps-value"
                />
                <Metric
                  label="今日活动能量"
                  value={
                    loading && !data.activeEnergy
                      ? '读取中…'
                      : pointValue(activeEnergyPoint) === null
                        ? null
                        : formatNumber(pointValue(activeEnergyPoint) ?? 0, 0)
                  }
                  unit={data.activeEnergy?.unit}
                  meta={activeEnergyPoint ? '按当前来源优先级汇总' : '今日截至同步暂无记录'}
                />
              </div>
              <p className="ag-v7-domain-note">{loading && !data.training ? '正在读取今日训练…' : trainingSummary(data.training)}</p>
            </>
          }
        >
          <div className="ag-v7-analysis-grid">
            <TrendDetails title="每日步数" trend={data.steps} error={data.errors.steps} loading={loading} />
            <TrendDetails
              title="活动能量"
              trend={data.activeEnergy}
              error={data.errors.activeEnergy}
              loading={loading}
            />
          </div>
        </DomainCard>

        <DomainCard
          domain="diet"
          eyebrow="NUTRITION & BODY"
          title="饮食与体重"
          glyph="食"
          expanded={expanded.diet}
          onToggle={() => toggleDomain('diet')}
          onOpen={() => navigate?.('diet')}
          openLabel="记录饮食"
          summary={
            <>
              <div className="ag-v7-metric-grid">
                <Metric
                  label="今日已记录能量"
                  value={
                    loading && !diet
                      ? '读取中…'
                      : hasDietEntries && diet?.totals.energyKcal !== null && diet?.totals.energyKcal !== undefined
                        ? formatNumber(diet.totals.energyKcal, 0)
                        : null
                  }
                  unit="kcal"
                  meta={hasDietEntries ? `${diet?.entries.length ?? 0} 餐 · 仅合计已填写营养值` : '今日尚未记录饮食'}
                  testId="angelica-overview-energy-value"
                />
                <Metric
                  label="最近体重"
                  value={loading && !data.bodyMass ? '读取中…' : latestWeight ? formatNumber(latestWeight.value, 1) : null}
                  unit={data.bodyMass?.unit}
                  meta={latestWeight ? `${latestWeight.day} · 最近记录，不代表今日` : '尚无体重记录'}
                  testId="angelica-overview-weight-value"
                />
              </div>
              {hasDietEntries ? (
                <div className="ag-v7-macros" aria-label="今日主要营养素">
                  <span>蛋白质 <strong>{diet?.totals.proteinG === null || diet?.totals.proteinG === undefined ? '—' : `${formatNumber(diet.totals.proteinG, 1)} g`}</strong></span>
                  <span>脂肪 <strong>{diet?.totals.fatG === null || diet?.totals.fatG === undefined ? '—' : `${formatNumber(diet.totals.fatG, 1)} g`}</strong></span>
                  <span>碳水 <strong>{diet?.totals.carbG === null || diet?.totals.carbG === undefined ? '—' : `${formatNumber(diet.totals.carbG, 1)} g`}</strong></span>
                </div>
              ) : null}
            </>
          }
        >
          <div className="ag-v7-analysis-grid">
            <TrendDetails title="体重变化" trend={data.bodyMass} error={data.errors.bodyMass} loading={loading} />
            <section className="ag-v7-analysis-block">
              <header className="ag-v7-analysis-head">
                <div>
                  <h4>今日饮食明细</h4>
                  <p>完整食物与营养记录仍在“饮食”页维护</p>
                </div>
                {diet ? <span className="ag-pill ag-pill--muted">{diet.entries.length} 餐</span> : null}
              </header>
              {data.errors.diet ? (
                <div className="ag-chart-state ag-chart-state--error" role="status">饮食暂时无法读取：{data.errors.diet}</div>
              ) : hasDietEntries ? (
                <ul className="ag-v7-meal-list">
                  {diet?.entries.map((entry) => (
                    <li key={entry.id}>
                      <div>
                        <strong>{entry.meal}</strong>
                        <span>{entry.items.map((item) => item.foodName).join('、') || '未填写食物明细'}</span>
                      </div>
                      <span>{entry.totals.energyKcal === null ? '能量未填写' : `${formatNumber(entry.totals.energyKcal, 0)} kcal`}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="ag-chart-state" role="status">今日尚无饮食记录，可进入“饮食”页新增。</div>
              )}
              <dl className="ag-v7-analysis-meta">
                <div><dt>日期</dt><dd>{diet?.day ?? today}</dd></div>
                <div><dt>记录</dt><dd>{diet ? `${diet.entries.length} 餐` : '—'}</dd></div>
                <div><dt>来源</dt><dd>{hasDietEntries ? sourcesText(diet?.entries.map((entry) => entry.source) ?? []) : '—'}</dd></div>
              </dl>
            </section>
          </div>
        </DomainCard>
      </div>

      <div className="ag-v7-followup-grid">
        <section className="ag-v7-followup" data-testid="angelica-pha-open-goals-section">
          <header>
            <div>
              <span className="ag-module-eyebrow">GOALS</span>
              <h3>进行中的目标</h3>
            </div>
            <button
              type="button"
              className="ag-text-button"
              onClick={() => navigate?.('goals')}
              data-testid="angelica-pha-open-goals"
            >
              管理目标 →
            </button>
          </header>
          {data.goals.length > 0 ? (
            <ul className="ag-v7-goal-list">
              {data.goals.slice(0, 2).map((goal) => <GoalPreview key={goal.id} goal={goal} />)}
            </ul>
          ) : (
            <p className="ag-v7-empty-copy">{data.errors.goals ? '目标暂时无法读取。' : '还没有进行中的目标。从一个小而可量化的改变开始。'}</p>
          )}
        </section>

        <section className="ag-v7-followup is-review" data-testid="angelica-pha-open-reports-section">
          <header>
            <div>
              <span className="ag-module-eyebrow">WEEKLY REVIEW</span>
              <h3>每周复盘</h3>
            </div>
            <button
              type="button"
              className="ag-text-button"
              onClick={() => navigate?.('reports')}
              data-testid="angelica-pha-open-reports"
            >
              打开复盘 →
            </button>
          </header>
          <p>按完整自然周回看核心指标、目标与健康记忆。事实、解读和下周行动将在后续版本进一步分层。</p>
          <button
            type="button"
            className="ag-button-secondary"
            onClick={() => openChat('请结合我最近一个完整自然周的真实数据，帮我做一次复盘。请区分事实、解读和下周行动，缺失数据不要补零。')}
            disabled={!openHealthCoach}
          >
            让 Angelica 帮我复盘
          </button>
        </section>
      </div>

      <p className="ag-pha-disclaimer">
        总览用于整理个人健康信息，不替代医生的诊断和治疗。出现胸痛、呼吸困难、意识异常等紧急情况，请立即拨打 120 或前往急诊。
      </p>
    </div>
  );
}
