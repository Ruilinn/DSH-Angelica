import { useEffect, useState } from 'react';
import type {
  AngelicaApi,
  AngelicaGoal,
  AngelicaGoalComparator,
  AngelicaGoalInput,
  AngelicaGoalPeriod,
  AngelicaGoalStatus,
  AngelicaConceptItem,
} from './api.js';
import { currentLocalDay, formatAgg, shiftDay } from './format.js';
import { Modal } from './ui.js';

interface GoalFormModalProps {
  api: AngelicaApi;
  editGoal: AngelicaGoal | null;
  onClose: () => void;
  onSaved: () => void;
}

interface MetricOption {
  id: string;
  name: string;
  unit: string;
  agg: string;
  unavailable: boolean;
}

const COMPARATOR_OPTIONS: ReadonlyArray<{
  value: AngelicaGoalComparator;
  label: string;
}> = [
  { value: 'gte', label: '不低于（≥）' },
  { value: 'lte', label: '不高于（≤）' },
  { value: 'eq', label: '等于（=）' },
  { value: 'between', label: '区间内' },
];

const PERIOD_OPTIONS: ReadonlyArray<{ value: AngelicaGoalPeriod; label: string }> = [
  { value: 'day', label: '每日' },
  { value: 'week', label: '每周（周一开始）' },
  { value: 'month', label: '每月（自然月）' },
  { value: 'custom', label: '整个区间（自定义）' },
];

const STATUS_OPTIONS: ReadonlyArray<{ value: AngelicaGoalStatus; label: string }> = [
  { value: 'active', label: '进行中' },
  { value: 'paused', label: '已暂停' },
  { value: 'completed', label: '已完成' },
  { value: 'archived', label: '已归档' },
];

function metricOptionFromGoal(goal: AngelicaGoal): MetricOption {
  return {
    id: goal.metricRef,
    name: goal.metricName ?? goal.metricRef,
    unit: goal.metricUnit ?? goal.unit ?? '',
    agg: goal.metricAgg ?? '',
    unavailable: goal.metricName === null,
  };
}

function metricOptionFromConcept(concept: AngelicaConceptItem): MetricOption {
  return {
    id: concept.id,
    name: concept.name,
    unit: concept.unit,
    agg: concept.agg,
    unavailable: false,
  };
}

function daySpan(startDay: string, endDay: string): number {
  const [sy, sm, sd] = startDay.split('-').map(Number);
  const [ey, em, ed] = endDay.split('-').map(Number);
  return Math.round(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000,
  );
}

export function GoalFormModal({ api, editGoal, onClose, onSaved }: GoalFormModalProps) {
  const today = currentLocalDay();
  const [title, setTitle] = useState(editGoal?.title ?? '');
  const [metricRef, setMetricRef] = useState(editGoal?.metricRef ?? '');
  const [comparator, setComparator] = useState<AngelicaGoalComparator>(
    editGoal?.comparator ?? 'gte',
  );
  const [targetValue, setTargetValue] = useState(
    editGoal ? String(editGoal.targetValue) : '',
  );
  const [targetValueMax, setTargetValueMax] = useState(
    editGoal?.targetValueMax !== null && editGoal?.targetValueMax !== undefined
      ? String(editGoal.targetValueMax)
      : '',
  );
  const [period, setPeriod] = useState<AngelicaGoalPeriod>(editGoal?.period ?? 'day');
  const [startDay, setStartDay] = useState(editGoal?.startDay ?? today);
  const [endDay, setEndDay] = useState(editGoal?.endDay ?? shiftDay(today, 29));
  const [status, setStatus] = useState<AngelicaGoalStatus>(editGoal?.status ?? 'active');
  const [notes, setNotes] = useState(editGoal?.notes ?? '');
  const [metrics, setMetrics] = useState<MetricOption[]>(() =>
    editGoal ? [metricOptionFromGoal(editGoal)] : [],
  );
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let page = 1;
    let totalPages = 1;
    const items: AngelicaConceptItem[] = [];
    const load = async (): Promise<void> => {
      try {
        do {
          const result = await api.concepts(
            { status: 'active', page, pageSize: 100 },
            controller.signal,
          );
          items.push(...result.items);
          totalPages = result.totalPages;
          page += 1;
        } while (page <= totalPages);
        if (!active) return;
        const next = items.map(metricOptionFromConcept);
        if (editGoal && !next.some((item) => item.id === editGoal.metricRef)) {
          next.unshift(metricOptionFromGoal(editGoal));
        }
        setMetrics(next);
        setMetricsError(null);
      } catch (caught) {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setMetricsError(caught instanceof Error ? caught.message : '指标列表读取失败');
      } finally {
        if (active) setMetricsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, editGoal]);

  useEffect(() => {
    if (metricRef || metrics.length === 0) return;
    const preferred = metrics.find((metric) => metric.id === 'steps') ?? metrics[0];
    setMetricRef(preferred.id);
  }, [metricRef, metrics]);

  const selectedMetric = metrics.find((metric) => metric.id === metricRef);

  const handleSubmit = async (): Promise<void> => {
    if (saving) return;
    try {
      const cleanTitle = title.trim();
      if (!cleanTitle) throw new Error('请填写目标标题');
      if (!metricRef) throw new Error('请选择目标指标');
      if (targetValue.trim() === '') throw new Error('请填写目标值');
      const target = Number(targetValue);
      if (!Number.isFinite(target)) throw new Error('目标值应为数字');
      let targetMax: number | null = null;
      if (comparator === 'between') {
        if (targetValueMax.trim() === '') throw new Error('区间目标需要填写目标上限');
        targetMax = Number(targetValueMax);
        if (!Number.isFinite(targetMax)) throw new Error('目标上限应为数字');
        if (targetMax < target) throw new Error('目标上限不能小于目标值');
      }
      if (!startDay || !endDay) throw new Error('请选择开始和结束日期');
      if (startDay > endDay) throw new Error('开始日期不能晚于结束日期');
      const span = daySpan(startDay, endDay) + 1;
      if (span > 366) throw new Error('目标日期范围不能超过 366 天');
      const payload: AngelicaGoalInput = {
        title: cleanTitle,
        metricRef,
        comparator,
        targetValue: target,
        targetValueMax: comparator === 'between' ? targetMax : null,
        period,
        startDay,
        endDay,
        notes: notes.trim() ? notes.trim() : null,
      };
      setSaving(true);
      setError(null);
      if (editGoal) {
        payload.status = status;
        await api.updateGoal(editGoal.id, payload);
      } else {
        await api.createGoal(payload);
      }
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存目标失败');
    } finally {
      setSaving(false);
    }
  };

  const noMetrics = !metricsLoading && metrics.length === 0;

  return (
    <Modal
      title={editGoal ? '编辑目标' : '新建目标'}
      eyebrow="HEALTH GOAL"
      onClose={onClose}
      testId="angelica-goal-modal"
    >
      <form
        className="ag-business-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <label className="ag-form-field">
          <span>目标标题</span>
          <input
            className="ag-input"
            required
            maxLength={120}
            value={title}
            placeholder="例如：每天走 8000 步"
            onChange={(event) => setTitle(event.target.value)}
            data-testid="angelica-goal-title"
          />
        </label>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>目标指标</span>
            <select
              className="ag-select"
              required
              value={metricRef}
              disabled={metricsLoading || noMetrics}
              onChange={(event) => setMetricRef(event.target.value)}
              data-testid="angelica-goal-metric"
            >
              {metrics.length === 0 ? <option value="">加载中…</option> : null}
              {metrics.map((metric) => (
                <option key={metric.id} value={metric.id}>
                  {metric.name}（{metric.id}
                  {metric.unit ? ` · ${metric.unit}` : ''}
                  {metric.agg ? ` · ${formatAgg(metric.agg)}` : ''}
                  {metric.unavailable ? ' · 不可用' : ''}）
                </option>
              ))}
            </select>
            {selectedMetric ? (
              <span className="ag-form-hint">
                日聚合：{formatAgg(selectedMetric.agg) || '—'}；单位：{selectedMetric.unit || '—'}
              </span>
            ) : null}
          </label>
          <label className="ag-form-field">
            <span>评估周期</span>
            <select
              className="ag-select"
              value={period}
              onChange={(event) => setPeriod(event.target.value as AngelicaGoalPeriod)}
              data-testid="angelica-goal-period"
            >
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ag-form-grid ag-form-grid--three">
          <label className="ag-form-field">
            <span>比较方式</span>
            <select
              className="ag-select"
              value={comparator}
              onChange={(event) =>
                setComparator(event.target.value as AngelicaGoalComparator)
              }
              data-testid="angelica-goal-comparator"
            >
              {COMPARATOR_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ag-form-field">
            <span>{comparator === 'between' ? '目标下限' : '目标值'}</span>
            <input
              className="ag-input"
              type="number"
              step="any"
              required
              value={targetValue}
              onChange={(event) => setTargetValue(event.target.value)}
              data-testid="angelica-goal-target"
            />
          </label>
          {comparator === 'between' ? (
            <label className="ag-form-field">
              <span>目标上限</span>
              <input
                className="ag-input"
                type="number"
                step="any"
                required
                value={targetValueMax}
                onChange={(event) => setTargetValueMax(event.target.value)}
                data-testid="angelica-goal-target-max"
              />
            </label>
          ) : (
            <div className="ag-form-field" aria-hidden="true" />
          )}
        </div>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>开始日期</span>
            <input
              className="ag-input"
              type="date"
              required
              value={startDay}
              onChange={(event) => setStartDay(event.target.value)}
              data-testid="angelica-goal-start"
            />
          </label>
          <label className="ag-form-field">
            <span>结束日期</span>
            <input
              className="ag-input"
              type="date"
              required
              value={endDay}
              onChange={(event) => setEndDay(event.target.value)}
              data-testid="angelica-goal-end"
            />
          </label>
        </div>
        {editGoal ? (
          <label className="ag-form-field">
            <span>目标状态</span>
            <select
              className="ag-select"
              value={status}
              onChange={(event) => setStatus(event.target.value as AngelicaGoalStatus)}
              data-testid="angelica-goal-status"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="ag-form-field">
          <span>备注（可选）</span>
          <textarea
            className="ag-input ag-textarea"
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            data-testid="angelica-goal-notes"
          />
        </label>
        <p className="ag-form-hint">
          周期会按本地自然日、周（周一开始）或月裁剪到目标起止日期。进度只从真实观测计算，
          缺失日不补 0；观察日覆盖率不足 80% 会标记为“样本不足”。MVP 目前只支持观测指标。
        </p>
        {metricsError ? (
          <div className="ag-form-error" role="alert">
            指标列表加载失败：{metricsError}
            {editGoal ? '（仍可编辑当前目标的其它字段）' : ''}
          </div>
        ) : null}
        {noMetrics && !metricsError ? (
          <div className="ag-form-error" role="alert">
            当前没有启用的观测指标，暂时无法新建目标。
          </div>
        ) : null}
        {error ? (
          <div className="ag-form-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="ag-form-actions">
          <button type="button" className="ag-text-button" onClick={onClose}>
            取消
          </button>
          <button
            type="submit"
            className="ag-button-primary"
            disabled={saving || noMetrics}
            data-testid="angelica-goal-save"
          >
            {saving ? '正在保存…' : editGoal ? '保存修改' : '创建目标'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
