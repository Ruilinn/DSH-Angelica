import { useState } from 'react';
import type {
  AngelicaApi,
  AngelicaSelfTestInput,
  AngelicaSelfTestMetricId,
  AngelicaSelfTestRecord,
} from './api.js';
import { SELF_TEST_METRICS } from '../self-test-spec.js';
import { Modal } from './ui.js';

interface SelfTestFormModalProps {
  api: AngelicaApi;
  editRecord: AngelicaSelfTestRecord | null;
  onClose: () => void;
  onSaved: () => void;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

function toLocalDateTime(seconds: number): string {
  const date = new Date(seconds * 1000);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

function fromLocalDateTime(value: string): number | null {
  if (!value) return null;
  const milliseconds = new Date(value).getTime();
  if (!Number.isFinite(milliseconds)) return null;
  return Math.floor(milliseconds / 1000);
}

export function SelfTestFormModal({
  api,
  editRecord,
  onClose,
  onSaved,
}: SelfTestFormModalProps) {
  const [metricId, setMetricId] = useState<AngelicaSelfTestMetricId>(
    editRecord?.metric ?? 'body_mass',
  );
  const [timeText, setTimeText] = useState(
    toLocalDateTime(editRecord?.ts ?? Math.floor(Date.now() / 1000)),
  );
  const [valueText, setValueText] = useState(
    editRecord ? String(editRecord.value) : '',
  );
  const [value2Text, setValue2Text] = useState(
    editRecord?.value2 !== null && editRecord?.value2 !== undefined
      ? String(editRecord.value2)
      : '',
  );
  const [notes, setNotes] = useState(editRecord?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const metric =
    SELF_TEST_METRICS.find((item) => item.id === metricId) ?? SELF_TEST_METRICS[0];

  const handleSubmit = async (): Promise<void> => {
    if (saving) return;
    try {
      const ts = fromLocalDateTime(timeText);
      if (ts === null) throw new Error('请选择有效的自测时间');
      if (!metric) throw new Error('请选择自测项目');

      if (valueText.trim() === '') throw new Error(`请填写${metric.value.label}`);
      const value = Number(valueText);
      if (!Number.isFinite(value)) throw new Error(`${metric.value.label}应为数字`);

      let value2: number | null = null;
      if (metric.value2) {
        if (value2Text.trim() === '') throw new Error(`请填写${metric.value2.label}`);
        value2 = Number(value2Text);
        if (!Number.isFinite(value2)) throw new Error(`${metric.value2.label}应为数字`);
      }

      const payload: AngelicaSelfTestInput = {
        metric: metric.id,
        ts,
        value,
        value2,
        notes: notes.trim() ? notes.trim() : null,
      };
      if (editRecord) payload.observationIds = editRecord.observationIds;

      setSaving(true);
      setError(null);
      if (editRecord) {
        await api.updateSelfTest(payload);
      } else {
        await api.createSelfTest(payload);
      }
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存自测记录失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={editRecord ? '编辑自测' : '添加自测'}
      eyebrow="SELF TEST"
      onClose={onClose}
      testId="angelica-selftest-modal"
    >
      <form
        className="ag-business-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>自测项目</span>
            <select
              className="ag-select"
              value={metricId}
              disabled={Boolean(editRecord)}
              onChange={(event) => {
                setMetricId(event.target.value as AngelicaSelfTestMetricId);
                setValueText('');
                setValue2Text('');
              }}
              data-testid="angelica-selftest-metric"
            >
              {SELF_TEST_METRICS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ag-form-field">
            <span>测量时间</span>
            <input
              className="ag-input"
              type="datetime-local"
              step={1}
              required
              value={timeText}
              onChange={(event) => setTimeText(event.target.value)}
              data-testid="angelica-selftest-time"
            />
          </label>
        </div>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>
              {metric.value.label}（{metric.unit}）
            </span>
            <input
              className="ag-input"
              type="number"
              inputMode="decimal"
              step={metric.value.step}
              min={metric.value.min}
              max={metric.value.max}
              required
              value={valueText}
              onChange={(event) => setValueText(event.target.value)}
              data-testid="angelica-selftest-value"
            />
          </label>
          {metric.value2 ? (
            <label className="ag-form-field">
              <span>
                {metric.value2.label}（{metric.unit}）
              </span>
              <input
                className="ag-input"
                type="number"
                inputMode="decimal"
                step={metric.value2.step}
                min={metric.value2.min}
                max={metric.value2.max}
                required
                value={value2Text}
                onChange={(event) => setValue2Text(event.target.value)}
                data-testid="angelica-selftest-value2"
              />
            </label>
          ) : (
            <div className="ag-form-field" aria-hidden="true" />
          )}
        </div>
        <label className="ag-form-field">
          <span>备注（可选）</span>
          <textarea
            className="ag-input ag-textarea"
            rows={3}
            maxLength={1000}
            value={notes}
            placeholder="例如：晨起空腹、测量前状态"
            onChange={(event) => setNotes(event.target.value)}
            data-testid="angelica-selftest-notes"
          />
        </label>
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
            disabled={saving}
            data-testid="angelica-selftest-save"
          >
            {saving ? '正在保存…' : editRecord ? '保存修改' : '保存自测'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
