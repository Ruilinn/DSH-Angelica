import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AngelicaApi,
  AngelicaSelfTestMetricId,
  AngelicaSelfTestRecord,
  AngelicaTrend,
  AngelicaTrendPoint,
} from './api.js';
import {
  formatDayLabel,
  formatNumber,
  formatTimestamp,
  formatValueWithUnit,
} from './format.js';
import type { PageProps } from './registry.js';
import { SelfTestFormModal } from './self-test-form-modal.js';
import { DragHandle, useCardOrder } from './sortable-card.js';

/**
 * Health UI is Apple Watch-first. Xiaomi history stays read-only in the database
 * for agent queries, and the UI API client excludes it. Keep a fixed source so a
 * manual fallback can never override the device trends shown here.
 */
const HEALTH_TREND_SOURCE = 'apple_watch';
const HEALTH_CARD_ORDER_STORAGE_KEY = 'angelica.health.card-order.v1';
const HEALTH_CARD_IDS = ['activity', 'sleep', 'selftest', 'medical'] as const;
const HEALTH_CARD_LABELS: Record<string, string> = {
  activity: '日常活动',
  sleep: '睡眠',
  selftest: '日常自测',
  medical: '医疗',
};

type SleepStageKey = 'core' | 'deep' | 'rem' | 'awake';

interface SleepStageOption {
  key: SleepStageKey;
  conceptId: string;
  label: string;
  colorClass: string;
}

const SLEEP_STAGES: readonly SleepStageOption[] = [
  { key: 'core', conceptId: 'sleep_core', label: 'Core 核心', colorClass: 'core' },
  { key: 'deep', conceptId: 'sleep_deep', label: 'Deep 深睡', colorClass: 'deep' },
  { key: 'rem', conceptId: 'sleep_rem', label: 'REM 快速眼动', colorClass: 'rem' },
  { key: 'awake', conceptId: 'sleep_awake', label: '清醒', colorClass: 'awake' },
];

interface ActivityMetric {
  key: string;
  conceptId: string;
  label: string;
}

const ACTIVITY_METRICS: readonly ActivityMetric[] = [
  { key: 'steps', conceptId: 'steps', label: '步数' },
  { key: 'active-energy', conceptId: 'active_energy', label: '活动能量' },
  { key: 'stand-time', conceptId: 'stand_time', label: '站立时长' },
  { key: 'heart-rate', conceptId: 'heart_rate', label: '心率' },
];

const SELF_TEST_SUMMARY: ReadonlyArray<{
  id: AngelicaSelfTestMetricId;
  label: string;
}> = [
  { id: 'body_mass', label: '体重' },
  { id: 'blood_pressure', label: '血压' },
  { id: 'body_fat_percentage', label: '体脂率' },
  { id: 'visceral_fat_level', label: '内脏脂肪' },
];

interface TrendState {
  trend: AngelicaTrend | null;
  loading: boolean;
  error: string | null;
}

function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : '读取健康数据失败';
}

function isAbortError(caught: unknown): boolean {
  return caught instanceof Error && caught.name === 'AbortError';
}

function useHealthTrend(api: AngelicaApi, conceptId: string, days: number): TrendState {
  const [state, setState] = useState<TrendState>({ trend: null, loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState({ trend: null, loading: true, error: null });
    api
      .trend(conceptId, days, controller.signal, HEALTH_TREND_SOURCE)
      .then((trend) => {
        if (active) setState({ trend, loading: false, error: null });
      })
      .catch((caught: unknown) => {
        if (!active || isAbortError(caught)) return;
        setState({ trend: null, loading: false, error: errorMessage(caught) });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, conceptId, days]);

  return state;
}

function Sparkline({ points }: { points: AngelicaTrendPoint[] }) {
  const valid = points.filter((point) => Number.isFinite(point.value));
  if (valid.length === 0) return null;

  const width = 320;
  const height = 72;
  const left = 6;
  const right = 6;
  const top = 8;
  const bottom = 8;
  const values = valid.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xFor = (index: number): number =>
    valid.length === 1
      ? width / 2
      : left + (index / (valid.length - 1)) * (width - left - right);
  const yFor = (value: number): number =>
    top + (height - top - bottom) - ((value - min) / span) * (height - top - bottom);
  const coords = valid.map((point, index) => [xFor(index), yFor(point.value)] as const);
  const line = coords
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
  const first = coords[0];
  const last = coords[coords.length - 1];
  const baseline = height - bottom;
  const area = `${line} L${last[0].toFixed(1)} ${baseline} L${first[0].toFixed(1)} ${baseline} Z`;

  return (
    <svg
      className="ag-health-spark"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`近 ${valid.length} 个数据点的趋势`}
    >
      <line x1={left} x2={width - right} y1={baseline} y2={baseline} className="ag-health-spark-grid" />
      <path d={area} className="ag-health-spark-area" />
      <path d={line} className="ag-health-spark-line" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r={3.2} className="ag-health-spark-point" />
    </svg>
  );
}

function aggLabel(agg: string | undefined): string {
  if (agg === 'sum') return '日合计';
  if (agg === 'mean') return '日均';
  if (agg === 'last') return '末次';
  return '';
}

function HealthMetricTile({
  label,
  unit,
  agg,
  points,
  loading,
  error,
  days,
  testId,
}: {
  label: string;
  unit: string;
  agg: string | undefined;
  points: AngelicaTrendPoint[];
  loading: boolean;
  error: string | null;
  days: number;
  testId: string;
}) {
  const latest = points.length > 0 ? points[points.length - 1] : null;

  return (
    <article className="ag-health-metric" data-testid={testId}>
      <div className="ag-health-metric-head">
        <span className="ag-health-metric-label">{label}</span>
        <span className="ag-health-metric-meta">{loading && !latest ? '读取中' : aggLabel(agg)}</span>
      </div>
      {loading && !latest ? (
        <div className="ag-health-metric-placeholder">读取中…</div>
      ) : error && !latest ? (
        <div className="ag-health-metric-placeholder" title={error}>
          读取失败
        </div>
      ) : latest ? (
        <>
          <div className="ag-health-metric-value">{formatValueWithUnit(latest.value, unit || null)}</div>
          <Sparkline points={points} />
          <div className="ag-health-metric-foot">
            <span>{formatDayLabel(latest.day)}</span>
            <span>近 {days} 天</span>
          </div>
        </>
      ) : (
        <div className="ag-health-metric-placeholder">{error ? '读取失败' : '暂无数据'}</div>
      )}
    </article>
  );
}

function MetricMini({
  api,
  conceptId,
  label,
  days = 14,
  testId,
}: {
  api: AngelicaApi;
  conceptId: string;
  label: string;
  days?: number;
  testId: string;
}) {
  const { trend, loading, error } = useHealthTrend(api, conceptId, days);
  return (
    <HealthMetricTile
      label={label}
      unit={trend?.unit ?? ''}
      agg={trend?.agg}
      points={trend?.points ?? []}
      loading={loading}
      error={error}
      days={days}
      testId={testId}
    />
  );
}

function ActivityCard({ api, dragHandle }: { api: AngelicaApi; dragHandle?: ReactNode }) {
  return (
    <section className="ag-module ag-health-card" data-testid="angelica-health-activity">
      <header className="ag-module-header">
        <div className="ag-module-heading">
          <span className="ag-module-eyebrow">ACTIVITY</span>
          <h3 className="ag-module-title">日常活动</h3>
        </div>
        <div className="ag-module-tools">{dragHandle}</div>
      </header>
      <div className="ag-health-card-body">
        <div className="ag-health-metric-grid">
          {ACTIVITY_METRICS.map((metric) => (
            <MetricMini
              key={metric.key}
              api={api}
              conceptId={metric.conceptId}
              label={metric.label}
              testId={`angelica-health-activity-${metric.key}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function byDay(points: AngelicaTrendPoint[] | undefined): Map<string, AngelicaTrendPoint> {
  const map = new Map<string, AngelicaTrendPoint>();
  for (const point of points ?? []) map.set(point.day, point);
  return map;
}

function formatMinutes(value: number): string {
  const total = Math.max(0, Math.round(value));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`;
  }
  return `${minutes} 分钟`;
}

interface SleepDay {
  day: string;
  asleep: number;
  core: number;
  deep: number;
  rem: number;
  awake: number;
}

function SleepStagesChart({ days }: { days: SleepDay[] }) {
  const visible = days.slice(-14);
  if (visible.length === 0) return null;

  const width = 420;
  const height = 168;
  const left = 4;
  const right = 4;
  const top = 8;
  const bottom = 20;
  const maxTotal = Math.max(
    ...visible.map((day) => day.core + day.deep + day.rem + day.awake),
    1,
  );
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const columnWidth = plotWidth / visible.length;
  const barWidth = Math.min(20, columnWidth * 0.56);
  const baseline = height - bottom;

  const labelIndexes =
    visible.length <= 4
      ? visible.map((_, index) => index)
      : [0, Math.floor((visible.length - 1) / 2), visible.length - 1];

  return (
    <svg
      className="ag-health-stage-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`近 ${visible.length} 天睡眠分期趋势`}
    >
      {visible.map((day, index) => {
        const x = left + index * columnWidth + (columnWidth - barWidth) / 2;
        let cursor = baseline;
        return (
          <g key={day.day}>
            {SLEEP_STAGES.map((stage) => {
              const value = day[stage.key];
              if (value <= 0) return null;
              const barHeight = (value / maxTotal) * plotHeight;
              cursor -= barHeight;
              return (
                <rect
                  key={stage.key}
                  x={x}
                  y={cursor}
                  width={barWidth}
                  height={barHeight}
                  rx={1.6}
                  className={`ag-health-stage ag-health-stage--${stage.colorClass}`}
                >
                  <title>{`${formatDayLabel(day.day)} ${stage.label} ${formatMinutes(value)}`}</title>
                </rect>
              );
            })}
          </g>
        );
      })}
      {labelIndexes.map((index) => (
        <text
          key={visible[index].day}
          x={left + index * columnWidth + columnWidth / 2}
          y={height - 4}
          textAnchor="middle"
        >
          {formatDayLabel(visible[index].day)}
        </text>
      ))}
    </svg>
  );
}

function SleepCard({ api, dragHandle }: { api: AngelicaApi; dragHandle?: ReactNode }) {
  const asleepState = useHealthTrend(api, 'sleep_asleep', 14);
  const coreState = useHealthTrend(api, 'sleep_core', 14);
  const deepState = useHealthTrend(api, 'sleep_deep', 14);
  const remState = useHealthTrend(api, 'sleep_rem', 14);
  const awakeState = useHealthTrend(api, 'sleep_awake', 14);

  const loading =
    asleepState.loading ||
    coreState.loading ||
    deepState.loading ||
    remState.loading ||
    awakeState.loading;
  const error =
    asleepState.error ??
    coreState.error ??
    deepState.error ??
    remState.error ??
    awakeState.error;

  const sleepDays = useMemo<SleepDay[]>(() => {
    const asleep = byDay(asleepState.trend?.points);
    const core = byDay(coreState.trend?.points);
    const deep = byDay(deepState.trend?.points);
    const rem = byDay(remState.trend?.points);
    const awake = byDay(awakeState.trend?.points);
    const days = new Set<string>();
    for (const map of [asleep, core, deep, rem, awake]) {
      for (const day of map.keys()) days.add(day);
    }
    return [...days]
      .sort()
      .map((day) => ({
        day,
        asleep: asleep.get(day)?.value ?? 0,
        core: core.get(day)?.value ?? 0,
        deep: deep.get(day)?.value ?? 0,
        rem: rem.get(day)?.value ?? 0,
        awake: awake.get(day)?.value ?? 0,
      }));
  }, [asleepState.trend, coreState.trend, deepState.trend, remState.trend, awakeState.trend]);

  const hasStageData = sleepDays.some((day) => day.core + day.deep + day.rem + day.awake > 0);
  const latestStageDay = [...sleepDays]
    .reverse()
    .find((day) => day.core + day.deep + day.rem + day.awake > 0);

  return (
    <section className="ag-module ag-health-card" data-testid="angelica-health-sleep">
      <header className="ag-module-header">
        <div className="ag-module-heading">
          <span className="ag-module-eyebrow">SLEEP</span>
          <h3 className="ag-module-title">睡眠</h3>
        </div>
        <div className="ag-module-tools">{dragHandle}</div>
      </header>
      <div className="ag-health-card-body">
        <HealthMetricTile
          label="总睡眠时长"
          unit={asleepState.trend?.unit ?? '分钟'}
          agg={asleepState.trend?.agg}
          points={asleepState.trend?.points ?? []}
          loading={asleepState.loading}
          error={asleepState.error}
          days={14}
          testId="angelica-health-sleep-asleep"
        />
        <div className="ag-health-stage-box" data-testid="angelica-health-sleep-stages">
          <div className="ag-health-metric-head">
            <span className="ag-health-metric-label">睡眠分期</span>
            <span className="ag-health-metric-meta">
              {loading
                ? '读取中'
                : hasStageData && latestStageDay
                  ? `最近 ${formatDayLabel(latestStageDay.day)}`
                  : '暂无分期'}
            </span>
          </div>
          {loading ? (
            <div className="ag-health-metric-placeholder">读取中…</div>
          ) : hasStageData ? (
            <>
              <SleepStagesChart days={sleepDays} />
              <ul className="ag-health-stage-legend">
                {SLEEP_STAGES.map((stage) => (
                  <li key={stage.key}>
                    <span className={`ag-health-stage-dot ag-health-stage-dot--${stage.colorClass}`} />
                    <span>{stage.label}</span>
                    <strong>{latestStageDay ? formatMinutes(latestStageDay[stage.key]) : '—'}</strong>
                  </li>
                ))}
              </ul>
              {error ? <p className="ag-health-note">部分睡眠数据读取失败。</p> : null}
            </>
          ) : (
            <div className="ag-health-metric-placeholder">暂无数据</div>
          )}
        </div>
      </div>
    </section>
  );
}

function selfTestSummaryValue(record: AngelicaSelfTestRecord | undefined): string {
  if (!record) return '—';
  if (record.metric === 'blood_pressure' && record.value2 !== null) {
    return `${formatNumber(record.value, 0)}/${formatNumber(record.value2, 0)} ${record.unit}`;
  }
  return formatValueWithUnit(record.value, record.unit);
}

function selfTestRowValue(record: AngelicaSelfTestRecord): string {
  if (record.metric === 'blood_pressure' && record.value2 !== null) {
    return `${formatNumber(record.value, 0)}/${formatNumber(record.value2, 0)} ${record.unit}`;
  }
  return formatValueWithUnit(record.value, record.unit);
}

function SelfTestCard({
  records,
  loading,
  error,
  actionError,
  deletingId,
  onAdd,
  onEdit,
  onDelete,
  onRetry,
  dragHandle,
}: {
  records: AngelicaSelfTestRecord[];
  loading: boolean;
  error: string | null;
  actionError: string | null;
  deletingId: string | null;
  onAdd: () => void;
  onEdit: (record: AngelicaSelfTestRecord) => void;
  onDelete: (record: AngelicaSelfTestRecord) => void;
  onRetry: () => void;
  dragHandle?: ReactNode;
}) {
  const summary = SELF_TEST_SUMMARY.map((item) => ({
    ...item,
    record: records.find((record) => record.metric === item.id),
  }));
  const latestWeight = records.find((record) => record.metric === 'body_mass');
  const latestHeight = records.find((record) => record.metric === 'height');
  const heightMeters = latestHeight ? latestHeight.value / 100 : 0;
  const derivedBmi =
    latestWeight && heightMeters > 0 ? latestWeight.value / (heightMeters * heightMeters) : null;

  return (
    <section className="ag-module ag-health-card" data-testid="angelica-health-selftest">
      <header className="ag-module-header">
        <div className="ag-module-heading">
          <span className="ag-module-eyebrow">SELF TEST</span>
          <h3 className="ag-module-title">日常自测</h3>
        </div>
        <div className="ag-module-tools">
          {dragHandle}
          <button
            type="button"
            className="ag-button-primary"
            onClick={onAdd}
            data-testid="angelica-selftest-add"
          >
            添加自测
          </button>
        </div>
      </header>
      <div className="ag-health-card-body">
        <div className="ag-selftest-latest">
          {summary.map((item) => (
            <div className="ag-selftest-latest-item" key={item.id}>
              <span className="ag-selftest-latest-label">{item.label}</span>
              <strong className="ag-selftest-latest-value">
                {selfTestSummaryValue(item.record)}
              </strong>
              <span className="ag-selftest-latest-time">
                {item.record ? formatTimestamp(item.record.ts) : '暂无数据'}
              </span>
            </div>
          ))}
          <div
            className="ag-selftest-latest-item ag-selftest-latest-item--bmi"
            data-testid="angelica-selftest-bmi"
          >
            <span className="ag-selftest-latest-label">BMI（推导）</span>
            <strong className="ag-selftest-latest-value">
              {derivedBmi === null ? '—' : `${formatNumber(derivedBmi, 1)} kg/m²`}
            </strong>
          </div>
        </div>

        {error ? (
          <div className="ag-form-error" role="alert">
            {error}
            {records.length === 0 ? (
              <button type="button" className="ag-text-button" onClick={onRetry}>
                重新读取
              </button>
            ) : null}
          </div>
        ) : null}
        {actionError ? (
          <div className="ag-form-error" role="alert">
            {actionError}
          </div>
        ) : null}

        <div className="ag-selftest-list-head">
          <span>最近记录</span>
          <span>{records.length} 条</span>
        </div>
        {loading && records.length === 0 ? (
          <div className="ag-health-metric-placeholder">读取中…</div>
        ) : error && records.length === 0 ? null : records.length === 0 ? (
          <div className="ag-health-empty-note">暂无数据</div>
        ) : (
          <ul className="ag-selftest-list" data-testid="angelica-selftest-list">
            {records.map((record) => (
              <li
                className="ag-selftest-row"
                key={record.id}
                data-testid={`angelica-selftest-row-${record.id}`}
              >
                <div className="ag-selftest-row-main">
                  <div className="ag-selftest-row-top">
                    <span className="ag-selftest-row-label">{record.label}</span>
                    <strong className="ag-selftest-row-value">{selfTestRowValue(record)}</strong>
                  </div>
                  <span className="ag-selftest-row-time">{formatTimestamp(record.ts)}</span>
                  {record.notes ? (
                    <span className="ag-selftest-row-notes">{record.notes}</span>
                  ) : null}
                </div>
                <div className="ag-selftest-row-actions">
                  <button
                    type="button"
                    className="ag-text-button"
                    onClick={() => onEdit(record)}
                    data-testid={`angelica-selftest-edit-${record.id}`}
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    className="ag-text-button ag-selftest-delete"
                    disabled={deletingId === record.id}
                    onClick={() => onDelete(record)}
                    data-testid={`angelica-selftest-delete-${record.id}`}
                  >
                    {deletingId === record.id ? '删除中…' : '删除'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function MedicalCard({ dragHandle }: { dragHandle?: ReactNode }) {
  return (
    <section className="ag-module ag-health-card" data-testid="angelica-health-medical">
      <header className="ag-module-header">
        <div className="ag-module-heading">
          <span className="ag-module-eyebrow">MEDICAL</span>
          <h3 className="ag-module-title">医疗</h3>
        </div>
        <div className="ag-module-tools">{dragHandle}</div>
      </header>
      <div className="ag-health-card-body">
        <div className="ag-health-empty-note">暂无数据</div>
      </div>
    </section>
  );
}

interface SelfTestData {
  records: AngelicaSelfTestRecord[];
  loading: boolean;
  error: string | null;
  actionError: string | null;
  deletingId: string | null;
  reload: (signal?: AbortSignal) => Promise<boolean>;
  remove: (record: AngelicaSelfTestRecord) => Promise<boolean>;
}

function useSelfTests(api: AngelicaApi): SelfTestData {
  const [records, setRecords] = useState<AngelicaSelfTestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const reload = useCallback(
    async (signal?: AbortSignal): Promise<boolean> => {
      setLoading(true);
      setError(null);
      try {
        const result = await api.selfTests(signal);
        if (signal?.aborted) return false;
        setRecords(result.records);
        return true;
      } catch (caught) {
        if (isAbortError(caught) || signal?.aborted) return false;
        setError(errorMessage(caught));
        return false;
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    return () => controller.abort();
  }, [reload]);

  const remove = useCallback(
    async (record: AngelicaSelfTestRecord): Promise<boolean> => {
      if (deletingId) return false;
      setDeletingId(record.id);
      setActionError(null);
      try {
        await api.deleteSelfTest(record.observationIds);
        return true;
      } catch (caught) {
        setActionError(errorMessage(caught));
        return false;
      } finally {
        setDeletingId(null);
      }
    },
    [api, deletingId],
  );

  return { records, loading, error, actionError, deletingId, reload, remove };
}

export function HealthPage({ api, navigate, notifyDataChanged }: PageProps) {
  const selfTests = useSelfTests(api);
  const cardOrder = useCardOrder(HEALTH_CARD_IDS, HEALTH_CARD_ORDER_STORAGE_KEY);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AngelicaSelfTestRecord | null>(null);

  const openAdd = (): void => {
    setEditing(null);
    setModalOpen(true);
  };
  const openEdit = (record: AngelicaSelfTestRecord): void => {
    setEditing(record);
    setModalOpen(true);
  };
  const closeModal = (): void => {
    setModalOpen(false);
    setEditing(null);
  };
  const handleSaved = (): void => {
    closeModal();
    void selfTests.reload();
    notifyDataChanged?.();
  };
  const handleDelete = async (record: AngelicaSelfTestRecord): Promise<void> => {
    if (selfTests.deletingId) return;
    if (!window.confirm(`删除这条${record.label}记录吗？`)) return;
    const removed = await selfTests.remove(record);
    if (removed) {
      notifyDataChanged?.();
      await selfTests.reload();
    }
  };

  const renderCard = (id: string): ReactNode => {
    const label = HEALTH_CARD_LABELS[id] ?? id;
    const dragHandle = (
      <DragHandle
        label={label}
        handlers={cardOrder.handleProps(id, label)}
        testId={`angelica-health-card-drag-${id}`}
      />
    );
    if (id === 'activity') return <ActivityCard api={api} dragHandle={dragHandle} />;
    if (id === 'sleep') return <SleepCard api={api} dragHandle={dragHandle} />;
    if (id === 'selftest') {
      return (
        <SelfTestCard
          records={selfTests.records}
          loading={selfTests.loading}
          error={selfTests.error}
          actionError={selfTests.actionError}
          deletingId={selfTests.deletingId}
          onAdd={openAdd}
          onEdit={openEdit}
          onDelete={(record) => void handleDelete(record)}
          onRetry={() => void selfTests.reload()}
          dragHandle={dragHandle}
        />
      );
    }
    if (id === 'medical') return <MedicalCard dragHandle={dragHandle} />;
    return null;
  };

  return (
    <div className="ag-overview ag-health-hub" data-testid="angelica-health-page">
      <div className="ag-health">
        <div className="ag-health-main">
          <header className="ag-health-head">
            <div className="ag-health-heading">
              <span className="ag-health-eyebrow">HEALTH</span>
              <h2 className="ag-health-title">健康</h2>
            </div>
            {navigate ? (
              <div className="ag-health-hub-actions">
                <button
                  type="button"
                  className="ag-text-button"
                  onClick={() => navigate('data')}
                  data-testid="angelica-health-all-data"
                >
                  全部数据 →
                </button>
              </div>
            ) : null}
          </header>

          <div className="ag-health-cards">
            {cardOrder.order.map((id) => {
              const slotClass = [
                'ag-health-card-slot',
                cardOrder.draggingId === id ? 'is-dragging' : '',
                cardOrder.overId === id && cardOrder.draggingId !== id ? 'is-drop-target' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <div
                  key={id}
                  className={slotClass}
                  data-card-id={id}
                  data-testid={`angelica-health-card-slot-${id}`}
                >
                  {renderCard(id)}
                </div>
              );
            })}
          </div>

</div>
      </div>

      {modalOpen ? (
        <SelfTestFormModal
          api={api}
          editRecord={editing}
          onClose={closeModal}
          onSaved={handleSaved}
        />
      ) : null}
    </div>
  );
}
