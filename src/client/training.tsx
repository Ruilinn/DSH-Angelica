import { useEffect, useState } from 'react';
import type {
  AngelicaTrainingDay,
  AngelicaTrainingSession,
  AngelicaTrainingSummary,
} from './api.js';
import {
  currentLocalDay,
  formatDayLabel,
  formatNumber,
  formatWeekday,
  labelFor,
  localTimeString,
  shiftDay,
  SOURCE_LABELS,
  weekRangeFor,
} from './format.js';
import type { PageProps } from './registry.js';
import { TrainingPlanModal } from './training-plan-modal.js';
import { TrainingSessionModal } from './training-session-modal.js';
import { planStatusLabel, workoutTypeLabel } from './training-types.js';

function metricValueText(value: number | null, valueText: string | null, unit: string): string {
  if (value === null) return valueText ?? '—';
  return `${formatNumber(value)}${unit ? ` ${unit}` : ''}`;
}

function TrainingSessionCard({
  session,
  timeZone,
  deletingId,
  onDelete,
}: {
  session: AngelicaTrainingSession;
  timeZone: string;
  deletingId: number | null;
  onDelete: (session: AngelicaTrainingSession) => void;
}) {
  return (
    <article className="ag-session-card">
      <header className="ag-session-head">
        <div>
          <h4 className="ag-session-title">
            {session.title || workoutTypeLabel(session.sessionType)}
          </h4>
          <div className="ag-session-meta">
            <span className="ag-pill">{workoutTypeLabel(session.sessionType)}</span>
            <span className="ag-pill ag-pill--muted">{labelFor(SOURCE_LABELS, session.source)}</span>
            {session.startedAt !== null ? (
              <span className="ag-session-time">{localTimeString(session.startedAt, timeZone)}</span>
            ) : null}
          </div>
        </div>
        {session.deletable ? (
          <button
            type="button"
            className="ag-text-button"
            disabled={deletingId === session.id}
            onClick={() => onDelete(session)}
            data-testid={`angelica-training-delete-${session.id}`}
          >
            {deletingId === session.id ? '删除中…' : '删除'}
          </button>
        ) : null}
      </header>
      {session.metrics.length > 0 ? (
        <div className="ag-metric-grid">
          {session.metrics.map((metric) => (
            <div key={metric.conceptId} className="ag-metric-cell">
              <span>{metric.conceptName}</span>
              <strong>
                {metricValueText(metric.value, metric.valueText, metric.unit)}
              </strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="ag-module-caption">这条训练记录没有附加数值。</p>
      )}
      {session.notes ? <p className="ag-session-notes">{session.notes}</p> : null}
    </article>
  );
}

export function TrainingPage({ api, ping, notifyDataChanged }: PageProps) {
  const timeZone = ping?.timezone ?? 'Asia/Shanghai';
  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<AngelicaTrainingDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [summary, setSummary] = useState<AngelicaTrainingSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .training(day, controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
        if (day === null) setDay(result.day);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : '训练数据读取失败');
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
    const { from, to } = weekRangeFor(day);
    const controller = new AbortController();
    let active = true;
    setSummaryLoading(true);
    setSummaryError(null);
    api
      .trainingSummary(from, to, controller.signal)
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setSummaryError(caught instanceof Error ? caught.message : '训练统计读取失败');
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, day, reloadTick]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const today = currentLocalDay(timeZone);
  const selectedDay = day ?? data?.day ?? '';

  const handleSaved = (savedDay: string): void => {
    setModalOpen(false);
    setDay(savedDay);
    setReloadTick((value) => value + 1);
    notifyDataChanged?.();
    setToast('训练记录已保存');
  };

  const handlePlanChanged = (message: string): void => {
    setReloadTick((value) => value + 1);
    notifyDataChanged?.();
    setToast(message);
  };

  const handleDelete = async (session: AngelicaTrainingSession): Promise<void> => {
    if (!window.confirm('删除这条手动训练记录？')) return;
    setDeletingId(session.id);
    try {
      await api.deleteTrainingSession(session.id);
      setReloadTick((value) => value + 1);
      notifyDataChanged?.();
      setToast('训练记录已删除');
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : '删除失败');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="angelica-page ag-business ag-training-page"
      data-testid="angelica-training-page"
    >
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">TRAINING</span>
          <h2 className="ag-health-title">运动</h2>
        </div>
        <div className="ag-business-actions">
          <div className="ag-datebar" data-testid="angelica-training-datebar">
            <button
              type="button"
              className="ag-day-button"
              aria-label="前一天"
              disabled={!selectedDay}
              onClick={() => selectedDay && setDay(shiftDay(selectedDay, -1))}
              data-testid="angelica-training-prev"
            >
              ‹
            </button>
            <input
              className="ag-input ag-date-input"
              type="date"
              aria-label="训练日期"
              value={selectedDay}
              onChange={(event) => {
                if (event.target.value) setDay(event.target.value);
              }}
              data-testid="angelica-training-date"
            />
            <button
              type="button"
              className="ag-day-button"
              aria-label="后一天"
              disabled={!selectedDay}
              onClick={() => selectedDay && setDay(shiftDay(selectedDay, 1))}
              data-testid="angelica-training-next"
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
            disabled={!day}
            onClick={() => setModalOpen(true)}
            data-testid="angelica-training-add"
          >
            记录训练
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
              <span>正在读取训练记录</span>
            </div>
          </div>
        </section>
      ) : null}

      {data && !error ? (
        <div className="ag-business-grid">
          <div className="ag-business-main">
            <section className="ag-module" data-testid="angelica-training-plan">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">PLAN</span>
                  <h3 className="ag-module-title">
                    {formatDayLabel(data.day)} {formatWeekday(data.day)} · 训练计划
                  </h3>
                </div>
                <div className="ag-plan-header-actions">
                  {loading ? (
                    <span className="ag-pill ag-pill--muted">
                      <span className="ag-spinner" aria-hidden="true" /> 更新中
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="ag-text-button"
                    disabled={!day}
                    onClick={() => setPlanModalOpen(true)}
                    data-testid="angelica-training-plan-manage"
                  >
                    管理计划
                  </button>
                </div>
              </header>
              <div className="ag-module-body">
                {data.planItems.length > 0 ? (
                  <div className="ag-plan-list">
                    {data.planItems.map((item) => (
                      <article key={item.id} className="ag-plan-item">
                        <header className="ag-plan-head">
                          <div>
                            <h4>{item.title}</h4>
                            <span>{item.planTitle}</span>
                          </div>
                          <span
                            className={
                              item.status === 'completed'
                                ? 'ag-pill ag-pill--success'
                                : 'ag-pill'
                            }
                          >
                            {planStatusLabel(item.status)}
                          </span>
                        </header>
                        <div className="ag-plan-meta">
                          {item.plannedMinutes !== null ? (
                            <span>计划 {formatNumber(item.plannedMinutes, 0)} 分钟</span>
                          ) : null}
                          <span>{labelFor(SOURCE_LABELS, item.source)}</span>
                        </div>
                        {item.content ? <p className="ag-plan-content">{item.content}</p> : null}
                        {item.notes ? <p className="ag-plan-notes">{item.notes}</p> : null}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="ag-meal-empty">
                    <span>没有当日计划</span>
                  </div>
                )}
              </div>
            </section>

            <section className="ag-module" data-testid="angelica-training-records">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">SESSIONS</span>
                  <h3 className="ag-module-title">训练记录</h3>
                </div>
                {data.sessions.length > 0 ? (
                  <span className="ag-pill">{data.sessions.length} 条</span>
                ) : null}
              </header>
              <div className="ag-module-body">
                {data.sessions.length > 0 ? (
                  <div className="ag-session-list">
                    {data.sessions.map((session) => (
                      <TrainingSessionCard
                        key={session.id}
                        session={session}
                        timeZone={timeZone}
                        deletingId={deletingId}
                        onDelete={(target) => {
                          void handleDelete(target);
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="ag-meal-empty">
                    <span>这一天还没有训练记录</span>
                    <button
                      type="button"
                      className="ag-text-button"
                      onClick={() => setModalOpen(true)}
                    >
                      + 记录训练
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="ag-module" data-testid="angelica-training-health">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">HEALTH REFERENCE</span>
                  <h3 className="ag-module-title">健康数据参考</h3>
                </div>
              </header>
              <div className="ag-module-body">
                <div className="ag-activity-grid">
                  {data.healthMetrics.map((metric) => (
                    <div key={metric.conceptId} className="ag-activity-card">
                      <span>{metric.name}</span>
                      <strong>
                        {metric.value === null
                          ? '—'
                          : `${formatNumber(metric.value)} ${metric.unit}`}
                      </strong>
                      <small>{metric.source ? labelFor(SOURCE_LABELS, metric.source) : '暂无数据'}</small>
                    </div>
                  ))}
                </div>
                <div className="ag-reference-block">
                  <div className="ag-reference-head">
                    <h4>Apple Watch 训练参考</h4>
                    <span>{data.appleWorkouts.length} 项</span>
                  </div>
                  {data.appleWorkouts.length > 0 ? (
                    <div className="ag-reference-list">
                      {data.appleWorkouts.map((workout) => (
                        <div key={workout.type} className="ag-reference-item">
                          <strong>{workoutTypeLabel(workout.type)}</strong>
                          <span>
                            {workout.durationMinutes === null
                              ? '时长未知'
                              : `${formatNumber(workout.durationMinutes)} 分钟`}
                          </span>
                          <span>
                            {workout.energyKcal === null
                              ? '消耗未知'
                              : `${formatNumber(workout.energyKcal)} kcal`}
                          </span>
                          {workout.distanceKm !== null ? (
                            <span>{formatNumber(workout.distanceKm)} km</span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="ag-reference-empty">暂无数据</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          <aside className="ag-business-rail">
            <section className="ag-module">
              <header className="ag-module-header">
                <div>
                  <span className="ag-module-eyebrow">WEEK</span>
                  <h3 className="ag-module-title">本周训练统计</h3>
                  <p className="ag-module-caption">
                    {summary ? `${summary.from} 至 ${summary.to}` : '按自然周汇总'}
                  </p>
                </div>
                {summaryLoading ? (
                  <span className="ag-pill ag-pill--muted">
                    <span className="ag-spinner" aria-hidden="true" /> 更新中
                  </span>
                ) : null}
              </header>
              <div className="ag-module-body">
                {summaryError ? (
                  <div className="ag-form-error" role="alert">
                    {summaryError}
                  </div>
                ) : null}
                {summary ? (
                  <>
                    <div className="ag-week-stats">
                      <div>
                        <span>训练次数</span>
                        <strong>{formatNumber(summary.sessionCount, 0)}</strong>
                      </div>
                      <div>
                        <span>总时长</span>
                        <strong>
                          {summary.totalDurationMinutes === null
                            ? '—'
                            : `${formatNumber(summary.totalDurationMinutes)} 分钟`}
                        </strong>
                      </div>
                      <div>
                        <span>总消耗</span>
                        <strong>
                          {summary.totalEnergyKcal === null
                            ? '—'
                            : `${formatNumber(summary.totalEnergyKcal)} kcal`}
                        </strong>
                      </div>
                    </div>
                    {summary.byType.length > 0 ? (
                      <div className="ag-type-summary">
                        {summary.byType.map((row) => (
                          <div key={row.sessionType} className="ag-type-summary-row">
                            <span>{workoutTypeLabel(row.sessionType)}</span>
                            <strong>
                              {row.sessionCount} 次
                              {row.durationMinutes !== null
                                ? ` · ${formatNumber(row.durationMinutes)} 分钟`
                                : ''}
                            </strong>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="ag-module-caption">这一周还没有训练记录。</p>
                    )}
                  </>
                ) : !summaryLoading && !summaryError ? (
                  <p className="ag-module-caption">暂无训练统计。</p>
                ) : null}
              </div>
            </section>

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
                        : '暂无训练业务记录'}
                    </strong>
                  </div>
                  <div>
                    <span>训练计划</span>
                    <strong>{formatNumber(data.planItems.length, 0)} 条</strong>
                  </div>
                  <div>
                    <span>当日记录</span>
                    <strong>{formatNumber(data.sessions.length, 0)} 条</strong>
                  </div>
                </div>

              </div>
            </section>
          </aside>
        </div>
      ) : null}

      {modalOpen && day ? (
        <TrainingSessionModal
          api={api}
          timeZone={timeZone}
          initialDay={day}
          onClose={() => setModalOpen(false)}
          onSaved={handleSaved}
        />
      ) : null}

      {planModalOpen && day ? (
        <TrainingPlanModal
          api={api}
          initialDay={day}
          onClose={() => setPlanModalOpen(false)}
          onChanged={handlePlanChanged}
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
