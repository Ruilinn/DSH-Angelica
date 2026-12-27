import { useEffect, useRef, useState } from 'react';
import type {
  AngelicaApi,
  AngelicaTrainingPlanInput,
  AngelicaTrainingPlanItemInput,
  AngelicaTrainingPlanRecord,
  AngelicaTrainingPlanStatus,
} from './api.js';
import { SOURCE_LABELS, labelFor } from './format.js';
import { Modal } from './ui.js';
import { PLAN_STATUS_LABELS } from './training-types.js';

interface TrainingPlanModalProps {
  api: AngelicaApi;
  initialDay: string;
  onClose: () => void;
  onChanged: (message: string) => void;
}

interface PlanItemDraft {
  key: string;
  id: number | null;
  day: string;
  title: string;
  content: string;
  plannedMinutes: string;
  status: AngelicaTrainingPlanStatus;
  notes: string;
}

interface PlanFormDraft {
  title: string;
  startDay: string;
  endDay: string;
  notes: string;
  items: PlanItemDraft[];
}

const PLAN_STATUS_OPTIONS: ReadonlyArray<{ value: AngelicaTrainingPlanStatus; label: string }> = [
  { value: 'planned', label: PLAN_STATUS_LABELS.planned },
  { value: 'completed', label: PLAN_STATUS_LABELS.completed },
  { value: 'skipped', label: PLAN_STATUS_LABELS.skipped },
];

function normalizePlanStatus(status: string): AngelicaTrainingPlanStatus {
  if (status === 'completed' || status === 'skipped') return status;
  return 'planned';
}

function makeItemDraft(day: string, nextKey: () => string): PlanItemDraft {
  return {
    key: nextKey(),
    id: null,
    day,
    title: '',
    content: '',
    plannedMinutes: '',
    status: 'planned',
    notes: '',
  };
}

function makeBlankDraft(day: string, nextKey: () => string): PlanFormDraft {
  return {
    title: '',
    startDay: day,
    endDay: day,
    notes: '',
    items: [makeItemDraft(day, nextKey)],
  };
}

function planToDraft(
  plan: AngelicaTrainingPlanRecord,
  day: string,
  nextKey: () => string,
): PlanFormDraft {
  const items =
    plan.items.length > 0
      ? plan.items.map((item) => ({
          key: nextKey(),
          id: item.id,
          day: item.day,
          title: item.title,
          content: item.content ?? '',
          plannedMinutes: item.plannedMinutes === null ? '' : String(item.plannedMinutes),
          status: normalizePlanStatus(item.status),
          notes: item.notes ?? '',
        }))
      : [makeItemDraft(day, nextKey)];
  return {
    title: plan.title,
    startDay: plan.startDay,
    endDay: plan.endDay,
    notes: plan.notes ?? '',
    items,
  };
}

function parsePlannedMinutes(raw: string, index: number): number | null {
  const text = raw.trim();
  if (!text) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > 1440) {
    throw new Error(`第 ${index + 1} 个计划项时长应为 0-1440 分钟`);
  }
  return Math.round(value * 100) / 100;
}

function buildPlanInput(draft: PlanFormDraft, includeIds: boolean): AngelicaTrainingPlanInput {
  const title = draft.title.trim();
  const startDay = draft.startDay.trim();
  const endDay = draft.endDay.trim();
  if (!title) throw new Error('请填写计划标题');
  if (!startDay || !endDay) throw new Error('请选择计划开始和结束日期');
  if (startDay > endDay) throw new Error('计划开始日期不能晚于结束日期');
  if (draft.items.length === 0) throw new Error('训练计划至少需要一个计划项');

  const items = draft.items.map((item, index): AngelicaTrainingPlanItemInput => {
    const itemTitle = item.title.trim();
    if (!itemTitle) throw new Error(`请填写第 ${index + 1} 个计划项标题`);
    if (!item.day) throw new Error(`请选择第 ${index + 1} 个计划项日期`);
    if (item.day < startDay || item.day > endDay) {
      throw new Error(`第 ${index + 1} 个计划项日期必须在计划范围内`);
    }
    const content = item.content.trim();
    const notes = item.notes.trim();
    return {
      ...(includeIds && item.id !== null ? { id: item.id } : {}),
      day: item.day,
      title: itemTitle,
      content: content || null,
      plannedMinutes: parsePlannedMinutes(item.plannedMinutes, index),
      status: item.status,
      notes: notes || null,
    };
  });

  const notes = draft.notes.trim();
  return { title, startDay, endDay, notes: notes || null, items };
}

export function TrainingPlanModal({
  api,
  initialDay,
  onClose,
  onChanged,
}: TrainingPlanModalProps) {
  const keyCounter = useRef(0);
  const nextKey = (): string => {
    keyCounter.current += 1;
    return `plan-item-${keyCounter.current}`;
  };

  const [plans, setPlans] = useState<AngelicaTrainingPlanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PlanFormDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(null);
    api
      .trainingPlans(controller.signal)
      .then((result) => {
        if (!active) return;
        setPlans(result.plans);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setLoadError(caught instanceof Error ? caught.message : '训练计划读取失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, refreshTick]);

  const startNew = (): void => {
    setMode('form');
    setEditingId(null);
    setDraft(makeBlankDraft(initialDay, nextKey));
    setFormError(null);
  };

  const startEdit = (plan: AngelicaTrainingPlanRecord): void => {
    if (!plan.editable) return;
    setMode('form');
    setEditingId(plan.id);
    setDraft(planToDraft(plan, initialDay, nextKey));
    setFormError(null);
  };

  const backToList = (): void => {
    setMode('list');
    setEditingId(null);
    setDraft(null);
    setFormError(null);
  };

  const updateDraft = (patch: Partial<PlanFormDraft>): void => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  };

  const updateItem = (key: string, patch: Partial<PlanItemDraft>): void => {
    setDraft((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) => (item.key === key ? { ...item, ...patch } : item)),
          }
        : current,
    );
  };

  const addItem = (): void => {
    setDraft((current) =>
      current
        ? {
            ...current,
            items: [...current.items, makeItemDraft(current.startDay || initialDay, nextKey)],
          }
        : current,
    );
  };

  const removeItem = (key: string): void => {
    setDraft((current) =>
      current && current.items.length > 1
        ? { ...current, items: current.items.filter((item) => item.key !== key) }
        : current,
    );
  };

  const handleSave = async (): Promise<void> => {
    if (saving || !draft) return;
    try {
      const input = buildPlanInput(draft, editingId !== null);
      setSaving(true);
      setFormError(null);
      if (editingId === null) {
        await api.createTrainingPlan(input);
      } else {
        await api.updateTrainingPlan(editingId, input);
      }
      backToList();
      setRefreshTick((value) => value + 1);
      onChanged(editingId === null ? '训练计划已创建' : '训练计划已更新');
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : '保存训练计划失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plan: AngelicaTrainingPlanRecord): Promise<void> => {
    if (deletingId !== null) return;
    if (!window.confirm(`删除训练计划“${plan.title}”？其中的计划项会一并删除。`)) return;
    setDeletingId(plan.id);
    setLoadError(null);
    try {
      await api.deleteTrainingPlan(plan.id);
      setRefreshTick((value) => value + 1);
      onChanged('训练计划已删除');
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : '删除训练计划失败');
    } finally {
      setDeletingId(null);
    }
  };

  const title = mode === 'form' ? (editingId === null ? '新建训练计划' : '编辑训练计划') : '训练计划管理';

  return (
    <Modal
      title={title}
      eyebrow="TRAINING PLAN"
      onClose={onClose}
      testId="angelica-training-plan-modal"
      className="ag-plan-modal"
    >
      <div className="ag-plan-admin" data-testid="angelica-training-plan-admin">
        {mode === 'list' ? (
          <>
            <div className="ag-plan-admin-toolbar">
              <span className="ag-module-caption">共 {plans.length} 个计划</span>
              <button
                type="button"
                className="ag-button-primary"
                disabled={loading || deletingId !== null}
                onClick={startNew}
                data-testid="angelica-training-plan-new"
              >
                新建计划
              </button>
            </div>

            {loadError ? (
              <div className="ag-form-error" role="alert">
                <span>{loadError}</span>{' '}
                <button
                  type="button"
                  className="ag-text-button"
                  onClick={() => setRefreshTick((value) => value + 1)}
                >
                  重试
                </button>
              </div>
            ) : null}

            {loading && plans.length === 0 ? (
              <div className="ag-data-loading" role="status" aria-live="polite">
                <span className="ag-spinner" aria-hidden="true" />
                <span>正在读取训练计划</span>
              </div>
            ) : null}

            {!loading && !loadError && plans.length === 0 ? (
              <div className="ag-meal-empty">
                <span>还没有训练计划</span>
                <span>点击上方「新建计划」创建第一个计划。</span>
              </div>
            ) : null}

            {plans.length > 0 ? (
              <div className="ag-plan-list">
                {plans.map((plan) => (
                  <article
                    key={plan.id}
                    className="ag-plan-item"
                    data-testid={`angelica-training-plan-row-${plan.id}`}
                  >
                    <header className="ag-plan-head">
                      <div>
                        <h4>{plan.title}</h4>
                        <span>
                          {plan.startDay} 至 {plan.endDay} · {plan.items.length} 个计划项
                        </span>
                      </div>
                      <div className="ag-plan-row-actions">
                        {plan.editable ? (
                          <>
                            <button
                              type="button"
                              className="ag-text-button"
                              disabled={deletingId !== null}
                              onClick={() => startEdit(plan)}
                              data-testid={`angelica-training-plan-edit-${plan.id}`}
                            >
                              编辑
                            </button>
                            <button
                              type="button"
                              className="ag-text-button"
                              disabled={deletingId !== null}
                              onClick={() => {
                                void handleDelete(plan);
                              }}
                              data-testid={`angelica-training-plan-delete-${plan.id}`}
                            >
                              {deletingId === plan.id ? '删除中…' : '删除'}
                            </button>
                          </>
                        ) : (
                          <span className="ag-pill ag-pill--muted">只读</span>
                        )}
                      </div>
                    </header>
                    <div className="ag-plan-meta">
                      <span>{labelFor(SOURCE_LABELS, plan.source)}</span>
                      <span>{plan.batchId === null ? '手动管理' : '导入记录'}</span>
                    </div>
                    {plan.notes ? <p className="ag-plan-content">{plan.notes}</p> : null}
                  </article>
                ))}
              </div>
            ) : null}
          </>
        ) : draft ? (
          <>
            <div className="ag-plan-admin-toolbar">
              <button
                type="button"
                className="ag-text-button"
                onClick={backToList}
                data-testid="angelica-training-plan-back"
              >
                ← 返回列表
              </button>
              <span className="ag-module-caption">
                {editingId === null ? '新计划' : `计划 #${editingId}`}
              </span>
            </div>
            <form
              className="ag-business-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSave();
              }}
            >
              <label className="ag-form-field">
                <span>计划标题</span>
                <input
                  className="ag-input"
                  required
                  maxLength={200}
                  value={draft.title}
                  onChange={(event) => updateDraft({ title: event.target.value })}
                  data-testid="angelica-training-plan-title"
                />
              </label>
              <div className="ag-form-grid ag-form-grid--two">
                <label className="ag-form-field">
                  <span>开始日期</span>
                  <input
                    className="ag-input"
                    type="date"
                    required
                    value={draft.startDay}
                    onChange={(event) => updateDraft({ startDay: event.target.value })}
                    data-testid="angelica-training-plan-start"
                  />
                </label>
                <label className="ag-form-field">
                  <span>结束日期</span>
                  <input
                    className="ag-input"
                    type="date"
                    required
                    value={draft.endDay}
                    onChange={(event) => updateDraft({ endDay: event.target.value })}
                    data-testid="angelica-training-plan-end"
                  />
                </label>
              </div>
              <label className="ag-form-field">
                <span>计划备注（可选）</span>
                <textarea
                  className="ag-input ag-textarea"
                  rows={2}
                  maxLength={2000}
                  value={draft.notes}
                  onChange={(event) => updateDraft({ notes: event.target.value })}
                  data-testid="angelica-training-plan-notes"
                />
              </label>

              <div className="ag-plan-admin-section-head">
                <div>
                  <span className="ag-module-eyebrow">DAILY PLAN</span>
                  <h3 className="ag-module-title">每日计划项</h3>
                </div>
                <button
                  type="button"
                  className="ag-text-button"
                  onClick={addItem}
                  data-testid="angelica-training-plan-item-add"
                >
                  + 添加计划项
                </button>
              </div>
              <p className="ag-form-hint">每个计划项的日期都必须在计划的开始和结束日期之间。</p>

              <div className="ag-plan-draft-list">
                {draft.items.map((item, index) => (
                  <article key={item.key} className="ag-plan-item ag-plan-draft">
                    <div className="ag-plan-draft-head">
                      <strong>计划项 {index + 1}</strong>
                      <button
                        type="button"
                        className="ag-text-button"
                        disabled={draft.items.length === 1}
                        onClick={() => removeItem(item.key)}
                        data-testid={`angelica-training-plan-item-remove-${index}`}
                      >
                        移除
                      </button>
                    </div>
                    <div className="ag-form-grid ag-form-grid--three">
                      <label className="ag-form-field">
                        <span>日期</span>
                        <input
                          className="ag-input"
                          type="date"
                          required
                          value={item.day}
                          onChange={(event) => updateItem(item.key, { day: event.target.value })}
                          data-testid={`angelica-training-plan-item-day-${index}`}
                        />
                      </label>
                      <label className="ag-form-field">
                        <span>状态</span>
                        <select
                          className="ag-select"
                          value={item.status}
                          onChange={(event) =>
                            updateItem(item.key, {
                              status: event.target.value as AngelicaTrainingPlanStatus,
                            })
                          }
                          data-testid={`angelica-training-plan-item-status-${index}`}
                        >
                          {PLAN_STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="ag-form-field">
                        <span>计划分钟（可选）</span>
                        <input
                          className="ag-input"
                          type="number"
                          min="0"
                          max="1440"
                          step="0.1"
                          value={item.plannedMinutes}
                          onChange={(event) =>
                            updateItem(item.key, { plannedMinutes: event.target.value })
                          }
                          data-testid={`angelica-training-plan-item-minutes-${index}`}
                        />
                      </label>
                    </div>
                    <label className="ag-form-field">
                      <span>计划项标题</span>
                      <input
                        className="ag-input"
                        required
                        maxLength={200}
                        value={item.title}
                        onChange={(event) => updateItem(item.key, { title: event.target.value })}
                        data-testid={`angelica-training-plan-item-title-${index}`}
                      />
                    </label>
                    <label className="ag-form-field">
                      <span>训练内容（可选）</span>
                      <textarea
                        className="ag-input ag-textarea"
                        rows={2}
                        maxLength={4000}
                        value={item.content}
                        onChange={(event) => updateItem(item.key, { content: event.target.value })}
                        data-testid={`angelica-training-plan-item-content-${index}`}
                      />
                    </label>
                    <label className="ag-form-field">
                      <span>计划项备注（可选）</span>
                      <input
                        className="ag-input"
                        maxLength={2000}
                        value={item.notes}
                        onChange={(event) => updateItem(item.key, { notes: event.target.value })}
                        data-testid={`angelica-training-plan-item-notes-${index}`}
                      />
                    </label>
                  </article>
                ))}
              </div>

              {formError ? (
                <div className="ag-form-error" role="alert">
                  {formError}
                </div>
              ) : null}
              <div className="ag-form-actions">
                <button type="button" className="ag-text-button" onClick={backToList}>
                  取消
                </button>
                <button
                  type="submit"
                  className="ag-button-primary"
                  disabled={saving}
                  data-testid="angelica-training-plan-save"
                >
                  {saving ? '正在保存…' : '保存训练计划'}
                </button>
              </div>
            </form>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
