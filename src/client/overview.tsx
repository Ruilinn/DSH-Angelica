import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import type { AngelicaObservationSummary, AngelicaStatus, AngelicaTrend } from './api.js';
import type { PageProps } from './registry.js';
import { TrendChart } from './trend-chart.js';
import {
  DOMAIN_LABELS,
  GRANULARITY_LABELS,
  SOURCE_LABELS,
  formatAgg,
  formatDayLabel,
  formatIso,
  formatNumber,
  formatPollSeconds,
  formatSnapshotMode,
  formatTimestamp,
  formatValueWithUnit,
  formatWeekday,
  labelFor,
} from './format.js';

type ModuleId = 'overview' | 'coverage' | 'trend' | 'recent';
type SummaryConceptId = 'steps' | 'heart_rate' | 'sleep_in_bed';
type SummaryMode = 'sum' | 'dailyMean';
type TrendRange = 7 | 30 | 90;
type SortKey = 'ts' | 'conceptName' | 'value' | 'source';
type SortDir = 'asc' | 'desc';

interface SortState {
  key: SortKey;
  dir: SortDir;
}

interface DragState {
  draggedId: ModuleId;
  targetId: ModuleId | null;
  position: 'before' | 'after';
}

interface ToastState {
  kind: 'success' | 'warning' | 'error';
  message: string;
}

interface SummaryConceptSpec {
  id: SummaryConceptId;
  label: string;
  mode: SummaryMode;
  digits: number;
}

interface SummaryRow extends SummaryConceptSpec {
  unit: string;
  weekValue: number | null;
  yesterdayValue: number | null;
  pointCount: number;
  loaded: boolean;
}

type SummaryTrends = Partial<Record<SummaryConceptId, AngelicaTrend>>;

const MODULE_ORDER_KEY = 'angelica.overview.order.v2';
const DEFAULT_ORDER: ModuleId[] = ['overview', 'coverage', 'trend', 'recent'];
const SUMMARY_TREND_DAYS = 8;
const TREND_RANGES: TrendRange[] = [7, 30, 90];
const SUMMARY_CONCEPTS: SummaryConceptSpec[] = [
  { id: 'steps', label: '步数', mode: 'sum', digits: 0 },
  { id: 'heart_rate', label: '心率', mode: 'dailyMean', digits: 1 },
  { id: 'sleep_in_bed', label: '在床时间', mode: 'dailyMean', digits: 0 },
];
const DISTRIBUTION_COLORS = [
  '#5A76A6',
  '#93A8C4',
  '#7F9F97',
  '#B1A18B',
  '#8C8EB5',
  '#A78AA4',
  '#7D9FB1',
  '#A99C7A',
  '#8E9AA8',
  '#B7A7C9',
];

const MODULE_META: Record<ModuleId, { eyebrow: string; title: string }> = {
  overview: { eyebrow: 'OVERVIEW', title: '数据概况' },
  coverage: { eyebrow: 'COVERAGE', title: '指标目录覆盖度' },
  trend: { eyebrow: 'TREND', title: '观测趋势' },
  recent: { eyebrow: 'RECENT', title: '最近观测' },
};

const OBSERVATION_COLUMNS: Array<{ key: SortKey; label: string; align?: 'right' }> = [
  { key: 'ts', label: '时间' },
  { key: 'conceptName', label: '指标' },
  { key: 'value', label: '数值', align: 'right' },
  { key: 'source', label: '来源' },
];

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isModuleId(value: string): value is ModuleId {
  return value === 'overview' || value === 'coverage' || value === 'trend' || value === 'recent';
}

function readStoredOrder(): ModuleId[] {
  if (typeof window === 'undefined') return [...DEFAULT_ORDER];
  try {
    const raw = window.localStorage.getItem(MODULE_ORDER_KEY);
    if (!raw) return [...DEFAULT_ORDER];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_ORDER];
    const next = parsed.filter((item): item is ModuleId => typeof item === 'string' && isModuleId(item));
    const unique = [...new Set(next)];
    const missing = DEFAULT_ORDER.filter((item) => !unique.includes(item));
    return [...unique, ...missing];
  } catch {
    return [...DEFAULT_ORDER];
  }
}

function defaultSortDirection(key: SortKey): SortDir {
  return key === 'ts' || key === 'value' ? 'desc' : 'asc';
}

function localDateString(ms: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms));
  const pick = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function shiftDay(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function sourceLabel(source: string): string {
  return labelFor(SOURCE_LABELS, source);
}

function compareObservations(a: AngelicaObservationSummary, b: AngelicaObservationSummary, sort: SortState): number {
  let result = 0;
  if (sort.key === 'value') {
    if (a.value === null && b.value === null) result = 0;
    else if (a.value === null) return 1;
    else if (b.value === null) return -1;
    else result = a.value - b.value;
  } else if (sort.key === 'ts') {
    result = a.ts - b.ts;
  } else if (sort.key === 'conceptName') {
    result = a.conceptName.localeCompare(b.conceptName, 'zh-CN');
  } else {
    result = sourceLabel(a.source).localeCompare(sourceLabel(b.source), 'zh-CN');
  }
  return sort.dir === 'asc' ? result : -result;
}

function GripIcon() {
  return (
    <svg width="14" height="20" viewBox="0 0 14 20" fill="currentColor" aria-hidden="true">
      {[4, 10, 16].map((cy) => (
        <g key={cy}>
          <circle cx="4.5" cy={cy} r="1.2" />
          <circle cx="9.5" cy={cy} r="1.2" />
        </g>
      ))}
    </svg>
  );
}

function ChevronIcon({ open = false }: { open?: boolean }) {
  return (
    <svg
      className={open ? 'ag-chevron is-open' : 'ag-chevron'}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.2 10.2l3.1 3.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8.3l3 3 6-6.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SortGlyph({ direction }: { direction: SortDir | 'none' }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className={`ag-sort-glyph is-${direction}`}>
      {direction === 'none' ? (
        <>
          <path d="M5 6.5L8 3.5l3 3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 9.5l3 3 3-3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : direction === 'asc' ? (
        <path d="M8 3.5l3.5 4h-7L8 3.5Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      ) : (
        <path d="M8 12.5l3.5-4h-7l3.5 4Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function OverviewSkeleton() {
  return (
    <div className="ag-overview ag-health ag-health-skeleton" aria-busy="true">
      <div className="ag-health-main">
        <div className="ag-skeleton-card">
          <div className="ag-skeleton-line ag-skeleton-line--title" />
          <div className="ag-skeleton-line ag-skeleton-line--hero" />
          <div className="ag-skeleton-metrics">
            <div className="ag-skeleton-metric" />
            <div className="ag-skeleton-metric" />
            <div className="ag-skeleton-metric" />
            <div className="ag-skeleton-metric" />
          </div>
        </div>
        <div className="ag-skeleton-card">
          <div className="ag-skeleton-line ag-skeleton-line--title" />
          <div className="ag-skeleton-line" />
          <div className="ag-skeleton-line ag-skeleton-line--short" />
        </div>
        <div className="ag-skeleton-card">
          <div className="ag-skeleton-line ag-skeleton-line--title" />
          <div className="ag-skeleton-chart" />
        </div>
      </div>
    </div>
  );
}

export function OverviewPage({ api, ping, refreshPing, navigate }: PageProps) {
  const [status, setStatus] = useState<AngelicaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<number | null>(null);
  const statusRequestId = useRef(0);

  const [pollingEnabled, setPollingEnabled] = useState(false);
  const [pollingBusy, setPollingBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const syncInFlight = useRef(false);
  const syncDoneTimer = useRef<number | undefined>(undefined);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const [trendConceptId, setTrendConceptId] = useState('');
  const [trendDays, setTrendDays] = useState<TrendRange>(30);
  const [trend, setTrend] = useState<AngelicaTrend | null>(null);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);
  const trendRequestId = useRef(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const [summaryTrends, setSummaryTrends] = useState<SummaryTrends>({});
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const summaryRequestId = useRef(0);

  const [distributionOpen, setDistributionOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortState>({ key: 'ts', dir: 'desc' });
  const [expandedRow, setExpandedRow] = useState<number | null>(null);

  const [order, setOrder] = useState<ModuleId[]>(() => readStoredOrder());
  const [dragState, setDragState] = useState<DragState | null>(null);

  const summaryKey = status
    ? `${status.counts.observations}|${status.counts.observedFeatures}|${status.lastSync?.at ?? ''}|${status.observationRange?.lastTs ?? ''}`
    : '';
  const summaryHasData = (status?.counts.observations ?? 0) > 0;

  const refreshStatus = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      const silent = options?.silent ?? false;
      const requestId = ++statusRequestId.current;
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const next = await api.status();
        if (requestId !== statusRequestId.current) return false;
        setStatus(next);
        setLastLoadedAt(Date.now() / 1000);
        setLoadError(null);
        return true;
      } catch (error) {
        if (requestId !== statusRequestId.current) return false;
        if (!silent) setLoadError(formatError(error));
        return false;
      } finally {
        if (requestId === statusRequestId.current && !silent) setLoading(false);
      }
    },
    [api],
  );

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = undefined;
    }, 3600);
  }, []);

  useEffect(() => {
    void refreshStatus();
    return () => {
      statusRequestId.current += 1;
    };
  }, [refreshStatus]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshStatus({ silent: true });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [refreshStatus]);

  useEffect(() => {
    if (status) setPollingEnabled(status.pollingEnabled);
  }, [status?.pollingEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MODULE_ORDER_KEY, JSON.stringify(order));
    } catch {
      // localStorage may be unavailable in a restricted webview; ordering still works in memory
    }
  }, [order]);

  useEffect(
    () => () => {
      if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
      if (syncDoneTimer.current !== undefined) window.clearTimeout(syncDoneTimer.current);
    },
    [],
  );

  const trendConcepts = status?.trendConcepts ?? [];

  useEffect(() => {
    if (!status) return;
    if (trendConceptId && status.trendConcepts.some((concept) => concept.id === trendConceptId)) return;
    const next = status.trendConcepts.find((concept) => concept.id === 'steps') ?? status.trendConcepts[0];
    setTrendConceptId(next?.id ?? '');
  }, [status, trendConceptId]);

  useEffect(() => {
    if (!trendConceptId) {
      setTrend(null);
      setTrendError(null);
      setTrendLoading(false);
      return;
    }
    const requestId = ++trendRequestId.current;
    const controller = new AbortController();
    setTrendLoading(true);
    setTrendError(null);
    api
      .trend(trendConceptId, trendDays, controller.signal)
      .then((next) => {
        if (requestId !== trendRequestId.current) return;
        setTrend(next);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || requestId !== trendRequestId.current) return;
        setTrendError(formatError(error));
      })
      .finally(() => {
        if (requestId === trendRequestId.current) setTrendLoading(false);
      });
    return () => controller.abort();
  }, [api, trendConceptId, trendDays, refreshKey]);

  useEffect(() => {
    if (!summaryKey || !summaryHasData) {
      summaryRequestId.current += 1;
      setSummaryTrends({});
      setSummaryError(null);
      return;
    }
    const requestId = ++summaryRequestId.current;
    const controller = new AbortController();
    setSummaryError(null);
    const loadSummary = async (): Promise<void> => {
      try {
        const results = await Promise.all(
          SUMMARY_CONCEPTS.map(async (spec) => {
            try {
              return { id: spec.id, trend: await api.trend(spec.id, SUMMARY_TREND_DAYS, controller.signal) };
            } catch {
              return { id: spec.id, trend: null };
            }
          }),
        );
        if (requestId !== summaryRequestId.current || controller.signal.aborted) return;
        const next: SummaryTrends = {};
        let failed = 0;
        for (const result of results) {
          if (result.trend) next[result.id] = result.trend;
          else failed += 1;
        }
        setSummaryTrends(next);
        setSummaryError(
          failed === 0 ? null : failed === results.length ? '近 7 日摘要暂时无法读取。' : '部分摘要指标暂时无法读取。',
        );
      } catch (error: unknown) {
        if (controller.signal.aborted || requestId !== summaryRequestId.current) return;
        setSummaryTrends({});
        setSummaryError(formatError(error));
      }
    };
    void loadSummary();
    return () => controller.abort();
  }, [api, summaryKey, summaryHasData]);

  const handleSync = useCallback(async (): Promise<void> => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;
    setSyncing(true);
    setSyncDone(false);
    const started = Date.now();
    try {
      const response = await api.sync();
      const remaining = Math.max(0, 1400 - (Date.now() - started));
      if (remaining > 0) await wait(remaining);
      await refreshStatus({ silent: true });
      setRefreshKey((value) => value + 1);
      const result = response.result;
      if (result.skipped) {
        showToast({ kind: 'warning', message: `未同步：${result.reason ?? '当前不可用'}` });
      } else if (result.inserted + result.updated > 0) {
        showToast({ kind: 'success', message: `同步完成：新增 ${formatNumber(result.inserted)} 条，更新 ${formatNumber(result.updated)} 条` });
      } else {
        showToast({ kind: 'success', message: `同步完成：没有新的观测（读取 ${formatNumber(result.rowsRead)} 条）` });
      }
      setSyncDone(true);
      if (syncDoneTimer.current !== undefined) window.clearTimeout(syncDoneTimer.current);
      syncDoneTimer.current = window.setTimeout(() => {
        setSyncDone(false);
        syncDoneTimer.current = undefined;
      }, 1800);
    } catch (error) {
      showToast({ kind: 'error', message: `同步失败：${formatError(error)}` });
    } finally {
      syncInFlight.current = false;
      setSyncing(false);
    }
  }, [api, refreshStatus, showToast]);

  const togglePolling = useCallback(async (): Promise<void> => {
    if (pollingBusy) return;
    const previous = pollingEnabled;
    const next = !previous;
    setPollingBusy(true);
    setPollingEnabled(next);
    try {
      const response = await api.setPolling(next);
      setPollingEnabled(response.pollingEnabled);
      showToast({
        kind: 'success',
        message: response.pollingEnabled ? '后台轮询已开启' : '后台轮询已暂停',
      });
      void refreshStatus({ silent: true });
    } catch (error) {
      setPollingEnabled(previous);
      showToast({ kind: 'error', message: `轮询开关更新失败：${formatError(error)}` });
    } finally {
      setPollingBusy(false);
    }
  }, [api, pollingBusy, pollingEnabled, refreshStatus, showToast]);

  const handleSort = (key: SortKey): void => {
    setSort((previous) => {
      if (previous.key === key) {
        return { key, dir: previous.dir === 'asc' ? 'desc' : 'asc' };
      }
      return { key, dir: defaultSortDirection(key) };
    });
  };

  const filteredObservations = useMemo(() => {
    const latest = status?.latestObservations ?? [];
    const needle = query.trim().toLowerCase();
    const sourceNames = new Map(latest.map((item) => [item.source, sourceLabel(item.source).toLowerCase()]));
    const rows = needle
      ? latest.filter((item) => {
          const label = sourceNames.get(item.source) ?? '';
          return (
            item.conceptName.toLowerCase().includes(needle) ||
            item.conceptId.toLowerCase().includes(needle) ||
            item.source.toLowerCase().includes(needle) ||
            label.includes(needle)
          );
        })
      : latest;
    return [...rows].sort((a, b) => compareObservations(a, b, sort));
  }, [status?.latestObservations, query, sort]);

  const moveModule = (draggedId: ModuleId, targetId: ModuleId, position: 'before' | 'after'): void => {
    if (draggedId === targetId) return;
    setOrder((previous) => {
      const without = previous.filter((id) => id !== draggedId);
      const targetIndex = without.indexOf(targetId);
      if (targetIndex === -1) return previous;
      const insertAt = targetIndex + (position === 'after' ? 1 : 0);
      without.splice(insertAt, 0, draggedId);
      return without;
    });
  };

  const moveModuleByOffset = (id: ModuleId, offset: number): void => {
    setOrder((previous) => {
      const index = previous.indexOf(id);
      const target = index + offset;
      if (index < 0 || target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleDragStart = (event: ReactDragEvent<HTMLButtonElement>, id: ModuleId): void => {
    setDragState({ draggedId: id, targetId: null, position: 'before' });
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    const moduleElement = event.currentTarget.closest('.ag-module');
    if (moduleElement instanceof HTMLElement) {
      event.dataTransfer.setDragImage(moduleElement, 24, 24);
    }
  };

  const handleDragOver = (event: ReactDragEvent<HTMLElement>, id: ModuleId): void => {
    if (!dragState || dragState.draggedId === id) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const rect = event.currentTarget.getBoundingClientRect();
    const position: 'before' | 'after' = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDragState((previous) => {
      if (!previous) return previous;
      if (previous.targetId === id && previous.position === position) return previous;
      return { ...previous, targetId: id, position };
    });
  };

  const handleDrop = (event: ReactDragEvent<HTMLElement>, id: ModuleId): void => {
    if (!dragState) return;
    event.preventDefault();
    if (dragState.draggedId !== id) moveModule(dragState.draggedId, id, dragState.position);
    setDragState(null);
  };

  const handleDoneDrag = (): void => setDragState(null);

  const handleGripKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, id: ModuleId): void => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      moveModuleByOffset(id, -1);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      moveModuleByOffset(id, 1);
    }
  };

  if (loading && !status) return <OverviewSkeleton />;

  if (!status) {
    return (
      <div className="ag-overview">
        <div className="ag-error-card" role="alert">
          <div className="ag-error-mark" aria-hidden="true">!</div>
          <div className="ag-error-copy">
            <h2>无法读取 Angelica 状态</h2>
            <p>{loadError ?? 'Host 暂时没有返回数据，请稍后再试。'}</p>
            <button
              type="button"
              className="ag-button-primary"
              onClick={() => {
                void refreshStatus();
                refreshPing();
              }}
            >
              重新读取
            </button>
          </div>
        </div>
      </div>
    );
  }

  const counts = status.counts;
  const domains = status.conceptsByDomain;
  const domainTotal = domains.reduce((total, item) => total + item.count, 0);
  const lastSync = status.lastSync;
  const lastSyncTime = lastSync ? formatIso(lastSync.at, status.timezone) : '尚无同步记录';
  const syncMode = formatSnapshotMode(lastSync?.mode ?? lastBatchMode(status));
  const cursorText = status.cursor ? formatTimestamp(status.cursor.updatedAt, status.timezone) : '—';
  const lastBatchText = status.lastBatch
    ? `#${status.lastBatch.id} · 读取 ${formatNumber(status.lastBatch.meta?.rowsRead ?? 0)} · 新增 ${formatNumber(status.lastBatch.meta?.inserted ?? 0)} · 更新 ${formatNumber(status.lastBatch.meta?.updated ?? 0)}`
    : '暂无写入批次';
  const selectedTrendConcept = trendConcepts.find((concept) => concept.id === trendConceptId);
  const activeTrend =
    trend && trend.conceptId === trendConceptId && trend.days === trendDays ? trend : null;
  const chartUnit = activeTrend?.unit ?? selectedTrendConcept?.unit ?? '';
  const distributionPercent = (count: number): number => (domainTotal > 0 ? Math.round((count / domainTotal) * 100) : 0);

  const observationRangeText = status.observationRange
    ? `${formatTimestamp(status.observationRange.firstTs, status.timezone)} – ${formatTimestamp(status.observationRange.lastTs, status.timezone)}`
    : '暂无观测';
  const noDataCount = Math.max(0, counts.conceptsActive - counts.observedFeatures);
  const coveragePercent = counts.conceptsActive > 0 ? (counts.observedFeatures / counts.conceptsActive) * 100 : 0;
  const coverageText = counts.conceptsActive > 0 ? formatNumber(coveragePercent, 1) : '—';
  const profileInitial = Array.from(status.profile.displayName.trim())[0] ?? 'A';

  const todayDay = localDateString(Date.now(), status.timezone);
  const yesterdayDay = shiftDay(todayDay, -1);
  const weekStartDay = shiftDay(todayDay, -7);
  const weekEndDay = yesterdayDay;
  const summaryRows: SummaryRow[] = SUMMARY_CONCEPTS.map((spec) => {
    const trendForSpec = summaryTrends[spec.id];
    const points = trendForSpec?.points ?? [];
    const inWeek = points.filter((point) => point.day >= weekStartDay && point.day <= weekEndDay);
    const values = inWeek.map((point) => point.value).filter((value) => Number.isFinite(value));
    const total = values.reduce((sum, value) => sum + value, 0);
    const weekValue = values.length === 0 ? null : spec.mode === 'sum' ? total : total / values.length;
    const yesterdayPoint = points.find((point) => point.day === yesterdayDay);
    const yesterdayValue = yesterdayPoint && Number.isFinite(yesterdayPoint.value) ? yesterdayPoint.value : null;
    return {
      ...spec,
      unit: trendForSpec?.unit ?? '',
      weekValue,
      yesterdayValue,
      pointCount: values.length,
      loaded: Boolean(trendForSpec),
    };
  });
  const summaryPending = summaryHasData && !summaryError && summaryRows.some((row) => !row.loaded);

  const metricItems = [
    { key: 'observed', label: '有观测', value: formatNumber(counts.observedFeatures), unit: '项' },
    { key: 'observations', label: '观测数', value: formatNumber(counts.observations), unit: '条' },
  ];

  const renderTrendTools = (): ReactNode => (
    <div className="ag-module-tools">
      <label className="ag-select-wrap">
        <span className="ag-visually-hidden">选择趋势指标</span>
        <select
          className="ag-select"
          value={trendConceptId}
          disabled={trendConcepts.length === 0}
          onChange={(event) => setTrendConceptId(event.target.value)}
        >
          {trendConcepts.length === 0 ? <option value="">暂无指标</option> : null}
          {trendConcepts.map((concept) => (
            <option key={concept.id} value={concept.id}>
              {concept.name}
            </option>
          ))}
        </select>
      </label>
      <div className="ag-segmented" role="group" aria-label="趋势时间范围">
        {TREND_RANGES.map((days) => (
          <button
            key={days}
            type="button"
            className={trendDays === days ? 'ag-segmented-button is-active' : 'ag-segmented-button'}
            aria-pressed={trendDays === days}
            onClick={() => setTrendDays(days)}
          >
            {days} 日
          </button>
        ))}
      </div>
    </div>
  );

  const renderRecentTools = (): ReactNode => (
    <label className="ag-search-box">
      <SearchIcon />
      <input
        className="ag-search-input"
        type="search"
        value={query}
        placeholder="搜索指标或来源"
        aria-label="搜索最新观测"
        onChange={(event) => setQuery(event.target.value)}
      />
    </label>
  );

  const renderOverviewBody = (): ReactNode => (
    <>
      <div className="ag-overview-grid">
        <button
          type="button"
          className="ag-hero"
          aria-expanded={distributionOpen}
          aria-controls="ag-concept-distribution"
          onClick={() => setDistributionOpen((value) => !value)}
          data-testid="angelica-concepts-toggle"
        >
          <span className="ag-hero-eyebrow">全部指标</span>
          <span className="ag-hero-number">{formatNumber(counts.conceptsActive)}</span>
          <span className="ag-hero-label">
            <span>
              {formatNumber(counts.observedFeatures)} 个有观测 · {formatNumber(noDataCount)} 个暂无数据
            </span>
            <ChevronIcon open={distributionOpen} />
          </span>
        </button>
        <div className="ag-metrics">
          {metricItems.map((item) => (
            <div key={item.key} className="ag-metric ag-metric--static">
              <span className="ag-metric-label">{item.label}</span>
              <span className="ag-metric-value">
                {item.value}
                {item.unit ? <span className="ag-metric-unit">{item.unit}</span> : null}
              </span>
            </div>
          ))}
        </div>
      </div>
      {distributionOpen ? (
        <div id="ag-concept-distribution" className="ag-distribution">
          <div className="ag-distribution-bar" role="img" aria-label="指标按领域分布">
            {domains.map((item, index) => (
              <span
                key={item.domain}
                className="ag-distribution-segment"
                style={{
                  width: `${domainTotal > 0 ? (item.count / domainTotal) * 100 : 0}%`,
                  backgroundColor: DISTRIBUTION_COLORS[index % DISTRIBUTION_COLORS.length],
                }}
                title={`${labelFor(DOMAIN_LABELS, item.domain)} ${item.count} 项`}
              />
            ))}
          </div>
          {domains.length > 0 ? (
            <ul className="ag-distribution-list">
              {domains.map((item, index) => (
                <li key={item.domain} className="ag-distribution-item">
                  <span
                    className="ag-distribution-swatch"
                    style={{ backgroundColor: DISTRIBUTION_COLORS[index % DISTRIBUTION_COLORS.length] }}
                  />
                  <span className="ag-distribution-name">{labelFor(DOMAIN_LABELS, item.domain)}</span>
                  <span className="ag-distribution-count">
                    {item.count} 项 · {distributionPercent(item.count)}%
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="ag-empty-inline">暂无已启用的指标。</div>
          )}
        </div>
      ) : null}
    </>
  );

  const renderSyncBody = (): ReactNode => (
    <>
      <dl className="ag-kv-list">
        <div className="ag-kv-row">
          <dt>最近同步</dt>
          <dd>{lastSyncTime}</dd>
        </div>
        <div className="ag-kv-row">
          <dt>同步方式</dt>
          <dd>{syncMode}</dd>
        </div>
        <div className="ag-kv-row">
          <dt>游标时间</dt>
          <dd>{cursorText}</dd>
        </div>
        <div className="ag-kv-row">
          <dt>上次批次</dt>
          <dd>{lastBatchText}</dd>
        </div>
        <div className="ag-kv-row">
          <dt>Docker CLI</dt>
          <dd>{status.docker.cliAvailable ? '可用' : '不可用（使用宿主文件快照）'}</dd>
        </div>
      </dl>
      {lastSync?.skipped ? (
        <div className="ag-sync-note">上次同步未执行：{lastSync.reason ?? '当前不可用'}</div>
      ) : null}
      <div className="ag-sync-actions">
        <button
          type="button"
          className="ag-button-primary"
          onClick={() => void handleSync()}
          disabled={syncing}
          data-testid="angelica-sync-button"
        >
          {syncing ? (
            <>
              <span className="ag-spinner" aria-hidden="true" />
              同步中
            </>
          ) : syncDone ? (
            <>
              <CheckIcon />
              已完成
            </>
          ) : (
            '立即同步'
          )}
        </button>
        <span className="ag-sync-caption">从 HiMe WatchExporter 读取增量</span>
      </div>
      <div className="ag-switch-row">
        <div className="ag-switch-copy">
          <span className="ag-switch-title">后台轮询</span>
          <span className="ag-switch-caption">
            每 {formatPollSeconds(status.watchPollSeconds)} 检查一次 watch.db
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pollingEnabled}
          aria-label="后台轮询开关"
          className="ag-switch"
          onClick={() => void togglePolling()}
          disabled={pollingBusy}
        >
          <span className="ag-switch-thumb" />
        </button>
      </div>
    </>
  );

  const renderCoverageBody = (): ReactNode => (
    <>
      <div className="ag-summary-grid">
        <section className="ag-coverage-card" data-testid="angelica-coverage" aria-label="指标目录覆盖度">
          <span className="ag-panel-eyebrow">COVERAGE</span>
          <div className="ag-coverage-number-row">
            <span className="ag-coverage-number">
              {coverageText}
              {counts.conceptsActive > 0 ? <span className="ag-coverage-percent">%</span> : null}
            </span>
            <span className="ag-coverage-label">有观测指标占比</span>
          </div>
          <div
            className="ag-coverage-bar"
            role="img"
            aria-label={`${formatNumber(counts.observedFeatures)} 个有观测，共 ${formatNumber(counts.conceptsActive)} 个指标`}
          >
            <span className="ag-coverage-fill" style={{ width: `${Math.max(0, Math.min(100, coveragePercent))}%` }} />
          </div>
          <div className="ag-coverage-legend">
            <span className="ag-coverage-legend-item">
              <span className="ag-coverage-dot ag-coverage-dot--observed" aria-hidden="true" />
              有观测 {formatNumber(counts.observedFeatures)}
            </span>
            <span className="ag-coverage-legend-item">
              <span className="ag-coverage-dot ag-coverage-dot--empty" aria-hidden="true" />
              暂无数据 {formatNumber(noDataCount)}
            </span>
            <span className="ag-coverage-total">共 {formatNumber(counts.conceptsActive)}</span>
          </div>
          <p className="ag-coverage-note">覆盖度仅表示目录中有观测的指标占比，不代表健康质量；空指标显示为「暂无数据」，不会当作 0。</p>
        </section>

        <section className="ag-week-card" data-testid="angelica-weekly-summary" aria-label="近 7 个完整日摘要">
          <div className="ag-week-head">
            <div>
              <span className="ag-panel-eyebrow">WEEKLY</span>
              <h3 className="ag-week-title">近 7 个完整日</h3>
            </div>
            <span className="ag-week-range">
              {formatDayLabel(weekStartDay)} – {formatDayLabel(weekEndDay)}
            </span>
          </div>
          <div className="ag-week-rows">
            {summaryRows.map((row) => (
              <div
                key={row.id}
                className="ag-week-row"
                data-testid={`angelica-week-${row.id}`}
                title={row.pointCount > 0 ? `基于 ${row.pointCount} 个有数据的完整日` : '窗口内暂无数据'}
              >
                <span className="ag-week-label">
                  {row.label}
                  <span className="ag-week-tag">{row.mode === 'sum' ? '合计' : '日均'}</span>
                </span>
                {row.weekValue !== null ? (
                  <span className="ag-week-value">
                    {formatNumber(row.weekValue, row.digits)}
                    <span className="ag-week-unit">{row.unit}</span>
                  </span>
                ) : (
                  <span className="ag-week-value is-empty">
                    {summaryPending && !row.loaded ? '…' : row.loaded ? '暂无数据' : '—'}
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className="ag-week-note">取自趋势接口的按日汇总；合计类取日值求和，日均类取日值算术平均，缺失日不按 0 计算。</p>
        </section>
      </div>
      {summaryError ? (
        <p className="ag-summary-error" role="status">
          {summaryError}
        </p>
      ) : null}
    </>
  );

  const renderTrendBody = (): ReactNode => (
    <TrendChart
      points={activeTrend?.points ?? []}
      unit={chartUnit}
      loading={trendLoading}
      error={trendError}
    />
  );

  const renderRecentBody = (): ReactNode => (
    <div className="ag-table-wrap">
      <table className="ag-table" aria-label="最新观测">
        <thead>
          <tr>
            {OBSERVATION_COLUMNS.map((column) => (
              <th
                key={column.key}
                className={column.align === 'right' ? 'ag-th-right' : undefined}
                aria-sort={
                  sort.key === column.key
                    ? sort.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
              >
                <button type="button" className="ag-sort-button" onClick={() => handleSort(column.key)}>
                  {column.label}
                  <SortGlyph direction={sort.key === column.key ? sort.dir : 'none'} />
                </button>
              </th>
            ))}
            <th className="ag-expand-header">
              <span className="ag-visually-hidden">展开明细</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {filteredObservations.length === 0 ? (
            <tr>
              <td colSpan={5}>
                <div className="ag-empty-inline">没有匹配的观测。</div>
              </td>
            </tr>
          ) : (
            filteredObservations.map((observation) => {
              const expanded = expandedRow === observation.id;
              return (
                <Fragment key={observation.id}>
                  <tr
                    className={expanded ? 'ag-observation-row is-expanded' : 'ag-observation-row'}
                    tabIndex={0}
                    aria-expanded={expanded}
                    onClick={() => setExpandedRow((value) => (value === observation.id ? null : observation.id))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setExpandedRow((value) => (value === observation.id ? null : observation.id));
                      }
                    }}
                  >
                    <td className="ag-time-cell">{formatTimestamp(observation.ts, status.timezone)}</td>
                    <td>{observation.conceptName}</td>
                    <td className="ag-value-cell">
                      {formatValueWithUnit(observation.value, observation.unit, observation.valueText)}
                    </td>
                    <td>
                      <span className="ag-source-pill">{sourceLabel(observation.source)}</span>
                    </td>
                    <td className="ag-expand-cell">
                      <ChevronIcon open={expanded} />
                    </td>
                  </tr>
                  {expanded ? (
                    <tr className="ag-detail-row">
                      <td colSpan={5}>
                        <div className="ag-detail-grid">
                          <div>
                            <span className="ag-detail-key">时间</span>
                            <span className="ag-detail-value">
                              {formatTimestamp(observation.ts, status.timezone, 'full')}
                            </span>
                          </div>
                          <div>
                            <span className="ag-detail-key">指标 ID</span>
                            <span className="ag-detail-value">{observation.conceptId}</span>
                          </div>
                          <div>
                            <span className="ag-detail-key">来源</span>
                            <span className="ag-detail-value">
                              {sourceLabel(observation.source)}（{observation.source}）
                            </span>
                          </div>
                          <div>
                            <span className="ag-detail-key">设备</span>
                            <span className="ag-detail-value">{observation.device ?? '—'}</span>
                          </div>
                          <div>
                            <span className="ag-detail-key">粒度</span>
                            <span className="ag-detail-value">
                              {labelFor(GRANULARITY_LABELS, observation.granularity)}（{observation.granularity}）
                            </span>
                          </div>
                          {observation.notes ? (
                            <div className="ag-detail-note">
                              <span className="ag-detail-key">备注</span>
                              <span className="ag-detail-value">{observation.notes}</span>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  const renderBody = (id: ModuleId): ReactNode => {
    if (id === 'overview') return renderOverviewBody();
    if (id === 'coverage') return renderCoverageBody();
    if (id === 'trend') return renderTrendBody();
    return renderRecentBody();
  };

  const renderExtra = (id: ModuleId): ReactNode => {
    if (id === 'coverage' && navigate) {
      return (
        <button type="button" className="ag-text-button" onClick={() => navigate('data')}>
          查看指标目录
        </button>
      );
    }
    if (id === 'trend') return renderTrendTools();
    if (id === 'recent') return renderRecentTools();
    return null;
  };

  const renderCaption = (id: ModuleId): string => {
    if (id === 'overview') {
      return `统计截至 ${lastLoadedAt ? formatTimestamp(lastLoadedAt, status.timezone) : '—'}`;
    }
    if (id === 'coverage') return '有观测占比 · 近 7 个完整日摘要';
    if (id === 'trend') {
      const agg = selectedTrendConcept?.agg ?? activeTrend?.agg;
      return agg ? `按日${formatAgg(agg)} · 时间窗 ${trendDays} 天` : `时间窗 ${trendDays} 天`;
    }
    if (id === 'recent') return '每个指标最新一条 · 点击行展开详情';
    return '';
  };

  return (
    <div className="ag-overview" data-testid="angelica-health-overview">
      <div className="ag-health">
        <div className="ag-health-main">
          <header className="ag-health-head">
            <div className="ag-health-heading">
              <span className="ag-health-eyebrow">HEALTH</span>
              <h2 className="ag-health-title">健康</h2>
            </div>
          </header>

          <div className="ag-modules">
            {order.map((moduleId, index) => {
              const meta = MODULE_META[moduleId];
              const isDragging = dragState?.draggedId === moduleId;
              const dropPosition =
                dragState?.targetId === moduleId && dragState.draggedId !== moduleId
                  ? dragState.position
                  : null;
              const className = [
                'ag-module',
                `ag-module--${moduleId}`,
                isDragging ? 'is-dragging' : '',
                dropPosition ? `is-drop-${dropPosition}` : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <section
                  key={moduleId}
                  className={className}
                  data-module-id={moduleId}
                  style={{ animationDelay: `${index * 40}ms` }}
                  onDragOver={(event) => handleDragOver(event, moduleId)}
                  onDrop={(event) => handleDrop(event, moduleId)}
                >
                  <header className="ag-module-header">
                    <button
                      type="button"
                      className="ag-grip"
                      draggable
                      aria-label={`拖动排序：${meta.title}，方向键可移动`}
                      title="拖动排序，方向键可移动"
                      onDragStart={(event) => handleDragStart(event, moduleId)}
                      onDragEnd={handleDoneDrag}
                      onKeyDown={(event) => handleGripKeyDown(event, moduleId)}
                    >
                      <GripIcon />
                    </button>
                    <div className="ag-module-heading">
                      <span className="ag-module-eyebrow">{meta.eyebrow}</span>
                      <h2 className="ag-module-title">{meta.title}</h2>
                      {renderCaption(moduleId) ? (
                        <p className="ag-module-caption">{renderCaption(moduleId)}</p>
                      ) : null}
                    </div>
                    {renderExtra(moduleId) ? <div className="ag-module-tools">{renderExtra(moduleId)}</div> : null}
                  </header>
                  <div className="ag-module-body">{renderBody(moduleId)}</div>
                </section>
              );
            })}
          </div>
        </div>
      </div>

      {toast ? (
        <div className="ag-toast" data-kind={toast.kind} role="status" aria-live="polite">
          <span className="ag-toast-dot" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}

function lastBatchMode(status: AngelicaStatus): string | null {
  return status.lastBatch?.meta?.mode ?? status.docker.lastSnapshotMode;
}
