import { useState } from 'react';
import type { AngelicaApi, AngelicaTrainingSessionInput } from './api.js';
import { localTimeString } from './format.js';
import { Modal } from './ui.js';
import { WORKOUT_TYPES } from './training-types.js';

interface TrainingSessionModalProps {
  api: AngelicaApi;
  timeZone: string;
  initialDay: string;
  onClose: () => void;
  onSaved: (day: string) => void;
}

function optionalNumberValue(raw: string, label: string, allowZero = true): number | null {
  const text = raw.trim();
  if (text === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || (!allowZero && value === 0)) {
    throw new Error(`${label}应为${allowZero ? '非负' : '大于 0 的'}数字`);
  }
  return Math.round(value * 100) / 100;
}

export function TrainingSessionModal({
  api,
  timeZone,
  initialDay,
  onClose,
  onSaved,
}: TrainingSessionModalProps) {
  const [day, setDay] = useState(initialDay);
  const [time, setTime] = useState(localTimeString(Math.floor(Date.now() / 1000), timeZone));
  const [sessionType, setSessionType] = useState('strength');
  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [energyKcal, setEnergyKcal] = useState('');
  const [avgHeartRate, setAvgHeartRate] = useState('');
  const [maxHeartRate, setMaxHeartRate] = useState('');
  const [trainingEffect, setTrainingEffect] = useState('');
  const [sessionLoad, setSessionLoad] = useState('');
  const [recoveryHours, setRecoveryHours] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (): Promise<void> => {
    if (saving) return;
    try {
      const duration = Number(durationMinutes);
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error('训练时长应大于 0 分钟');
      }
      if (duration > 1440) throw new Error('训练时长不能超过 1440 分钟');
      const payload: AngelicaTrainingSessionInput = {
        performedOn: day,
        sessionType,
        durationMinutes: Math.round(duration * 100) / 100,
        title: title.trim() || undefined,
        time: time.trim() || undefined,
        notes: notes.trim() ? notes.trim() : null,
        energyKcal: optionalNumberValue(energyKcal, '训练消耗'),
        avgHeartRate: optionalNumberValue(avgHeartRate, '平均心率'),
        maxHeartRate: optionalNumberValue(maxHeartRate, '最大心率'),
        trainingEffect: optionalNumberValue(trainingEffect, '训练效果'),
        sessionLoad: optionalNumberValue(sessionLoad, '单次训练负荷'),
        recoveryHours: optionalNumberValue(recoveryHours, '恢复时间'),
      };
      if (
        payload.avgHeartRate !== null &&
        payload.maxHeartRate !== null &&
        payload.maxHeartRate !== undefined &&
        payload.avgHeartRate !== undefined &&
        payload.maxHeartRate < payload.avgHeartRate
      ) {
        throw new Error('最大心率不能低于平均心率');
      }
      setSaving(true);
      setError(null);
      const saved = await api.createTrainingSession(payload);
      onSaved(saved.day);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存训练记录失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="记录训练" eyebrow="MANUAL TRAINING" onClose={onClose} testId="angelica-training-modal">
      <form
        className="ag-business-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <div className="ag-form-grid ag-form-grid--three">
          <label className="ag-form-field">
            <span>日期</span>
            <input
              className="ag-input"
              type="date"
              required
              value={day}
              onChange={(event) => setDay(event.target.value)}
              data-testid="angelica-training-modal-day"
            />
          </label>
          <label className="ag-form-field">
            <span>训练类型</span>
            <select
              className="ag-select"
              value={sessionType}
              onChange={(event) => setSessionType(event.target.value)}
              data-testid="angelica-training-modal-type"
            >
              {WORKOUT_TYPES.map((type) => (
                <option key={type.key} value={type.key}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ag-form-field">
            <span>开始时间（可选）</span>
            <input
              className="ag-input"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              data-testid="angelica-training-modal-time"
            />
          </label>
        </div>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>训练标题（可选）</span>
            <input
              className="ag-input"
              value={title}
              maxLength={200}
              placeholder="不填则按类型生成"
              onChange={(event) => setTitle(event.target.value)}
              data-testid="angelica-training-modal-title"
            />
          </label>
          <label className="ag-form-field">
            <span>训练时长（分钟）</span>
            <input
              className="ag-input"
              type="number"
              required
              min="0.1"
              max="1440"
              step="0.1"
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
              data-testid="angelica-training-modal-duration"
            />
          </label>
        </div>
        <div className="ag-form-grid ag-form-grid--three">
          <label className="ag-form-field">
            <span>消耗（kcal，可选）</span>
            <input
              className="ag-input"
              type="number"
              min="0"
              step="0.1"
              value={energyKcal}
              onChange={(event) => setEnergyKcal(event.target.value)}
              data-testid="angelica-training-modal-energy"
            />
          </label>
          <label className="ag-form-field">
            <span>平均心率（次/分，可选）</span>
            <input
              className="ag-input"
              type="number"
              min="0"
              step="1"
              value={avgHeartRate}
              onChange={(event) => setAvgHeartRate(event.target.value)}
            />
          </label>
          <label className="ag-form-field">
            <span>最大心率（次/分，可选）</span>
            <input
              className="ag-input"
              type="number"
              min="0"
              step="1"
              value={maxHeartRate}
              onChange={(event) => setMaxHeartRate(event.target.value)}
            />
          </label>
        </div>
        <div className="ag-form-grid ag-form-grid--three">
          <label className="ag-form-field">
            <span>训练效果（可选）</span>
            <input
              className="ag-input"
              type="number"
              min="0"
              step="0.1"
              value={trainingEffect}
              onChange={(event) => setTrainingEffect(event.target.value)}
            />
          </label>
          <label className="ag-form-field">
            <span>单次训练负荷（可选）</span>
            <input
              className="ag-input"
              type="number"
              min="0"
              step="1"
              value={sessionLoad}
              onChange={(event) => setSessionLoad(event.target.value)}
            />
          </label>
          <label className="ag-form-field">
            <span>恢复时间（小时，可选）</span>
            <input
              className="ag-input"
              type="number"
              min="0"
              step="0.1"
              value={recoveryHours}
              onChange={(event) => setRecoveryHours(event.target.value)}
            />
          </label>
        </div>
        <label className="ag-form-field">
          <span>备注（可选）</span>
          <textarea
            className="ag-input ag-textarea"
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            data-testid="angelica-training-modal-notes"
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
            data-testid="angelica-training-save"
          >
            {saving ? '正在保存…' : '保存训练记录'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
