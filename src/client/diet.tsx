import { useEffect, useState } from 'react';
import type {
  AngelicaDietDay,
  AngelicaDietEntry,
  AngelicaDietTrend,
  AngelicaNutritionMetric,
  AngelicaNutritionTotals,
} from './api.js';
import { DietEntryModal } from './diet-entry-modal.js';
import type { PageProps } from './registry.js';
import { TrendChart } from './trend-chart.js';
import {
  currentLocalDay,
  formatDayLabel,
  formatNumber,
  formatWeekday,
  labelFor,
  localTimeString,
  shiftDay,
  SOURCE_LABELS,
} from './format.js';

const MEALS = ['早餐', '午餐', '晚餐', '加餐'];

const METRIC_OPTIONS: ReadonlyArray<{ key: AngelicaNutritionMetric; label: string }> = [
  { key: 'energyKcal', label: '热量' },
  { key: 'proteinG', label: '蛋白质' },
  { key: 'fatG', label: '脂肪' },
  { key: 'carbG', label: '碳水化合物' },
  { key: 'fiberG', label: '膳食纤维' },
  { key: 'sodiumMg', label: '钠' },
];

const TREND_DAYS = [7, 30];

function nutritionValue(value: number | null | undefined, unit: string): string {
  return value === null || value === undefined ? '—' : `${formatNumber(value)} ${unit}`;
}

function MacroDonut({ totals }: { totals: AngelicaNutritionTotals }) {
  const proteinEnergy = (totals.proteinG ?? 0) * 4;
  const fatEnergy = (totals.fatG ?? 0) * 9;
  const carbEnergy = (totals.carbG ?? 0) * 4;
  const totalEnergy = proteinEnergy + fatEnergy + carbEnergy;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const segments = [
    { key: 'protein', value: proteinEnergy, color: 'var(--ag-accent)' },
    { key: 'fat', value: fatEnergy, color: 'var(--ag-warn)' },
    { key: 'carb', value: carbEnergy, color: 'var(--ag-success)' },
  ];
  let offset = 0;

  return (
    <div className="ag-donut-wrap" data-testid="angelica-diet-ring">
      <svg
        className="ag-donut"
        viewBox="0 0 120 120"
        role="img"
        aria-label="三大营养素供能占比"
      >
        <circle cx="60" cy="60" r={radius} className="ag-donut-track" />
        {totalEnergy > 0
          ? segments.map((segment) => {
              const length = (segment.value / totalEnergy) * circumference;
              const currentOffset = offset;
              offset += length;
              return (
                <circle
                  key={segment.key}
                  cx="60"
                  cy="60"
                  r={radius}
                  className="ag-donut-segment"
                  stroke={segment.color}
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-currentOffset}
                />
              );
            })
          : null}
      </svg>
      <div className="ag-donut-center">
        <span>总热量</span>
        <strong data-testid="angelica-diet-total">
          {totals.energyKcal === null ? '—' : formatNumber(totals.energyKcal, 0)}
        </strong>
        <span>kcal</span>
      </div>
    </div>
  );
}

function renderEntry(
  entry: AngelicaDietEntry,
  timeZone: string,
  deletingId: number | null,
  onDelete: (entry: AngelicaDietEntry) => void,
) {
  return (
    <article key={entry.id} className="ag-diet-entry">
      <header className="ag-diet-entry-head">
        <div className="ag-diet-entry-meta">
          <strong>{localTimeString(entry.eatenAt, timeZone)}</strong>
          <span className="ag-pill">{labelFor(SOURCE_LABELS, entry.source)}</span>
          {entry.batchId !== null ? <span className="ag-pill ag-pill--muted">导入</span> : null}
        </div>
        {entry.deletable ? (
          <button
            type="button"
            className="ag-text-button"
            disabled={deletingId === entry.id}
            onClick={() => onDelete(entry)}
            data-testid={`angelica-diet-delete-${entry.id}`}
          >
            {deletingId === entry.id ? '删除中…' : '删除'}
          </button>
        ) : null}
      </header>
      <ul className="ag-food-list">
        {entry.items.map((item) => (
          <li key={item.id} className="ag-food-row">
            <span className="ag-food-name">{item.foodName}</span>
            <span className="ag-food-grams">
              {item.grams === null ? '' : `${formatNumber(item.grams, 0)} g`}
            </span>
            <span className="ag-food-energy">
              {item.energyKcal === null ? '—' : `${formatNumber(item.energyKcal)} kcal`}
            </span>
          </li>
        ))}
      </ul>
      {entry.notes ? <p className="ag-diet-notes">{entry.notes}</p> : null}
      <footer className="ag-diet-entry-foot">
        <span>蛋白质 {nutritionValue(entry.totals.proteinG, 'g')}</span>
        <span>脂肪 {nutritionValue(entry.totals.fatG, 'g')}</span>
        <span>碳水 {nutritionValue(entry.totals.carbG, 'g')}</span>
      </footer>
    </article>
  );
}

export function DietPage({ api, ping, notifyDataChanged }: PageProps) {
  const timeZone = ping?.timezone ?? 'Asia/Shanghai';
  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<AngelicaDietDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [trendMetric, setTrendMetric] = useState<AngelicaNutritionMetric>('energyKcal');
  const [trendDays, setTrendDays] = useState(7);
  const [trend, setTrend] = useState<AngelicaDietTrend | null>(null);
  const [trendLoading, setTrendLoading] = useState(true);
  const [trendError, setTrendError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ meal: string } | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .diet(day, controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
        if (day === null) setDay(result.day);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : '饮食数据读取失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, day, reloadTick]);

  useEffect(() => {
    if (day === null) return;
    const controller = new AbortController();
    let active = true;
    setTrendLoading(true);
    setTrendError(null);
    setTrend(null);
    api
      .dietTrend(trendMetric, trendDays, day, controller.signal)
      .then((result) => {
        if (active) setTrend(result);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setTrendError(caught instanceof Error ? caught.message : '营养趋势读取失败');
      })
      .finally(() => {
        if (active) setTrendLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, day, trendMetric, trendDays, reloadTick]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const today = currentLocalDay(timeZone);
  const selectedDay = day ?? data?.day ?? '';
  const canOpenModal = Boolean(day);

  const handleSaved = (savedDay: string): void => {
    setModal(null);
    setDay(savedDay);
    setReloadTick((value) => value + 1);
    notifyDataChanged?.();
    setToast('已保存到饮食记录');
  };

  const handleDelete = async (entry: AngelicaDietEntry): Promise<void> => {
    if (!window.confirm('删除这条饮食记录？')) return;
    setDeletingId(entry.id);
    try {
      const result = await api.deleteDietEntry(entry.id);
      if (result.day) setDay(result.day);
      setReloadTick((value) => value + 1);
      notifyDataChanged?.();
      setToast('记录已删除');
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : '删除失败');
    } finally {
      setDeletingId(null);
    }
  };

  const totals = data?.totals;
  const proteinEnergy = (totals?.proteinG ?? 0) * 4;
  const fatEnergy = (totals?.fatG ?? 0) * 9;
  const carbEnergy = (totals?.carbG ?? 0) * 4;
  const macroTotal = proteinEnergy + fatEnergy + carbEnergy;
  const percentText = (energy: number): string =>
    macroTotal > 0 ? `${formatNumber((energy / macroTotal) * 100, 0)}%` : '—';
  const chartPoints =
    trend?.points
      .filter((point): point is typeof point & { value: number } => point.value !== null)
      .map((point) => ({ day: point.day, value: point.value, n: point.n })) ?? [];

  return (
    <div className="angelica-page ag-business ag-diet-page" data-testid="angelica-diet-page">
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">NUTRITION</span>
          <h2 className="ag-health-title">饮食</h2>
          <p className="ag-health-subtitle">记录每一餐，查看真实摄入与近一周营养趋势</p>
        </div>
        <div className="ag-business-actions">
          <div className="ag-datebar" data-testid="angelica-diet-datebar">
            <button
              type="button"
              className="ag-day-button"
              aria-label="前一天"
              disabled={!selectedDay}
              onClick={() => selectedDay && setDay(shiftDay(selectedDay, -1))}
              data-testid="angelica-diet-prev"
            >
              ‹
            </button>
            <input
              className="ag-input ag-date-input"
              type="date"
              aria-label="饮食日期"
              value={selectedDay}
              onChange={(event) => {
                if (event.target.value) setDay(event.target.value);
              }}
              data-testid="angelica-diet-date"
            />
            <button
              type="button"
              className="ag-day-button"
              aria-label="后一天"
              disabled={!selectedDay}
              onClick={() => selectedDay && setDay(shiftDay(selectedDay, 1))}
              data-testid="angelica-diet-next"
            >
              ›
            </button>
            <button type="button" className="ag-text-button" onClick={() => setDay(today)}>
              今天
            </button>
            {data?.range.lastDay && selectedDay !== data.range.lastDay ? (
              <button
                type="button"
                className="ag-text-button"
                onClick={() => setDay(data.range.lastDay)}
              >
                最新
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className="ag-button-primary"
            disabled={!canOpenModal}
            onClick={() => setModal({ meal: '午餐' })}
            data-testid="angelica-diet-add"
          >
            记录一餐
          </button>
        </div>
      </header>

      {error ? (
        <div className="ag-error-card" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="ag-text-button"
            onClick={() => setReloadTick((value) => value + 1)}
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
              <span>正在读取饮食记录</span>
            </div>
          </div>
        </section>
      ) : null}

      {data && !error ? (
        <div className="ag-business-grid">
          <div className="ag-business-main">
            <section className="ag-module">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">DAILY INTAKE</span>
                  <h3 className="ag-module-title">
                    {formatDayLabel(data.day)} {formatWeekday(data.day)} · 每日摄入
                  </h3>
                  <p className="ag-module-caption">
                    {data.entries.length > 0
                      ? `${data.entries.length} 条记录 · ${data.entries.reduce((sum, entry) => sum + entry.items.length, 0)} 条食物`
                      : '这一天还没有饮食记录'}
                  </p>
                </div>
                {loading ? (
                  <span className="ag-pill ag-pill--muted">
                    <span className="ag-spinner" aria-hidden="true" /> 更新中
                  </span>
                ) : null}
              </header>
              <div className="ag-module-body">
                <div className="ag-diet-overview">
                  {totals ? <MacroDonut totals={totals} /> : null}
                  <div className="ag-macro-list">
                    <div className="ag-macro-row">
                      <span className="ag-macro-swatch ag-macro-swatch--protein" aria-hidden="true" />
                      <div className="ag-macro-main">
                        <strong>蛋白质</strong>
                        <span>4 kcal / g</span>
                      </div>
                      <span className="ag-macro-amount">{nutritionValue(totals?.proteinG, 'g')}</span>
                      <span className="ag-macro-percent">{percentText(proteinEnergy)}</span>
                    </div>
                    <div className="ag-macro-row">
                      <span className="ag-macro-swatch ag-macro-swatch--fat" aria-hidden="true" />
                      <div className="ag-macro-main">
                        <strong>脂肪</strong>
                        <span>9 kcal / g</span>
                      </div>
                      <span className="ag-macro-amount">{nutritionValue(totals?.fatG, 'g')}</span>
                      <span className="ag-macro-percent">{percentText(fatEnergy)}</span>
                    </div>
                    <div className="ag-macro-row">
                      <span className="ag-macro-swatch ag-macro-swatch--carb" aria-hidden="true" />
                      <div className="ag-macro-main">
                        <strong>碳水化合物</strong>
                        <span>4 kcal / g</span>
                      </div>
                      <span className="ag-macro-amount">{nutritionValue(totals?.carbG, 'g')}</span>
                      <span className="ag-macro-percent">{percentText(carbEnergy)}</span>
                    </div>
                    <div className="ag-macro-other">
                      <span>膳食纤维 {nutritionValue(totals?.fiberG, 'g')}</span>
                      <span>钠 {nutritionValue(totals?.sodiumMg, 'mg')}</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="ag-module" data-testid="angelica-diet-meals">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">MEALS</span>
                  <h3 className="ag-module-title">餐次记录</h3>
                  <p className="ag-module-caption">来自食物库、手动记录与旧健康足迹导入</p>
                </div>
              </header>
              <div className="ag-module-body">
                {MEALS.map((meal) => {
                  const entries = data.entries.filter((entry) => entry.meal === meal);
                  return (
                    <div key={meal} className="ag-meal-block">
                      <div className="ag-meal-head">
                        <h4>{meal}</h4>
                        <span>{entries.length > 0 ? `${entries.length} 条` : '暂无'}</span>
                      </div>
                      {entries.length > 0 ? (
                        entries.map((entry) =>
                          renderEntry(entry, timeZone, deletingId, (target) => {
                            void handleDelete(target);
                          }),
                        )
                      ) : (
                        <div className="ag-meal-empty">
                          <span>没有记录</span>
                          <button
                            type="button"
                            className="ag-text-button"
                            onClick={() => setModal({ meal })}
                          >
                            + 记录
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="ag-module" data-testid="angelica-diet-trend">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">TREND</span>
                  <h3 className="ag-module-title">营养趋势</h3>
                  <p className="ag-module-caption">按日汇总所选营养指标，缺失值不按 0 处理</p>
                </div>
                <div className="ag-module-tools">
                  <label className="ag-select-wrap">
                    <span className="ag-visually-hidden">选择营养指标</span>
                    <select
                      className="ag-select"
                      value={trendMetric}
                      onChange={(event) =>
                        setTrendMetric(event.target.value as AngelicaNutritionMetric)
                      }
                      data-testid="angelica-diet-trend-metric"
                    >
                      {METRIC_OPTIONS.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="ag-segmented" role="group" aria-label="趋势时间范围">
                    {TREND_DAYS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        className={
                          trendDays === days
                            ? 'ag-segmented-button is-active'
                            : 'ag-segmented-button'
                        }
                        aria-pressed={trendDays === days}
                        onClick={() => setTrendDays(days)}
                      >
                        {days} 日
                      </button>
                    ))}
                  </div>
                </div>
              </header>
              <div className="ag-module-body">
                <TrendChart
                  points={chartPoints}
                  unit={trend?.unit ?? ''}
                  loading={trendLoading}
                  error={trendError}
                  emptyText="这个时间窗内还没有饮食记录。"
                  countLabel="条食物"
                />
              </div>
            </section>
          </div>

          <aside className="ag-business-rail">
            <section className="ag-module">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">ABOUT</span>
                  <h3 className="ag-module-title">数据说明</h3>
                </div>
              </header>
              <div className="ag-module-body">
                <div className="ag-info-list">
                  <div>
                    <span>数据范围</span>
                    <strong>
                      {data.range.firstDay && data.range.lastDay
                        ? `${data.range.firstDay} 至 ${data.range.lastDay}`
                        : '暂无饮食记录'}
                    </strong>
                  </div>
                  <div>
                    <span>餐次数</span>
                    <strong>{formatNumber(data.entries.length, 0)} 条</strong>
                  </div>
                  <div>
                    <span>食物条目</span>
                    <strong>
                      {formatNumber(
                        data.entries.reduce((sum, entry) => sum + entry.items.length, 0),
                        0,
                      )}{' '}
                      条
                    </strong>
                  </div>
                </div>
                <p className="ag-module-caption ag-business-note">
                  营养合计由当日真实食物条目即时计算；缺失的营养值显示为 “—”，不会被当作 0。
                </p>
              </div>
            </section>
          </aside>
        </div>
      ) : null}

      {modal && day ? (
        <DietEntryModal
          api={api}
          timeZone={timeZone}
          initialDay={day}
          initialMeal={modal.meal}
          onClose={() => setModal(null)}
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
