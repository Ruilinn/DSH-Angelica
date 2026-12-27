import { useState } from 'react';
import type {
  AngelicaApi,
  AngelicaBloodType,
  AngelicaProfile,
  AngelicaProfileUpdate,
  AngelicaSex,
} from './api.js';
import {
  PROFILE_BLOOD_TYPE_LABELS,
  PROFILE_SEX_LABELS,
  ageFromBirthDate,
} from './format.js';
import { Modal } from './ui.js';

const SEX_OPTIONS: AngelicaSex[] = ['unspecified', 'male', 'female'];
const BLOOD_TYPE_OPTIONS: AngelicaBloodType[] = ['unspecified', 'A', 'B', 'AB', 'O'];
const BIRTH_DATE_MIN = '1900-01-01';
const DISPLAY_NAME_MAX_LENGTH = 40;

interface ProfileFormModalProps {
  api: AngelicaApi;
  profile: AngelicaProfile;
  today: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export function ProfileFormModal({
  api,
  profile,
  today,
  onClose,
  onSaved,
}: ProfileFormModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [sex, setSex] = useState<AngelicaSex>(profile.sex ?? 'unspecified');
  const [birthDate, setBirthDate] = useState(profile.birthDate ?? '');
  const [bloodType, setBloodType] = useState<AngelicaBloodType>(
    profile.bloodType ?? 'unspecified',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewAge = ageFromBirthDate(birthDate, today);

  const handleSubmit = async (): Promise<void> => {
    setError(null);
    const trimmedName = displayName.trim();
    if (Array.from(trimmedName).length > DISPLAY_NAME_MAX_LENGTH) {
      setError(`姓名最多 ${DISPLAY_NAME_MAX_LENGTH} 个字符`);
      return;
    }
    if (birthDate && (birthDate < BIRTH_DATE_MIN || birthDate > today)) {
      setError(`出生日期需在 ${BIRTH_DATE_MIN} 与今天之间`);
      return;
    }
    setSaving(true);
    try {
      const payload: AngelicaProfileUpdate = {
        displayName: trimmedName,
        sex,
        birthDate: birthDate || null,
        bloodType,
      };
      await api.updateProfile(payload);
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存基本信息失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="编辑基本信息"
      eyebrow="PROFILE"
      onClose={onClose}
      testId="angelica-profile-modal"
    >
      <form
        className="ag-business-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <label className="ag-form-field">
          <span>姓名</span>
          <input
            className="ag-input"
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            value={displayName}
            placeholder="例如：张三"
            onChange={(event) => setDisplayName(event.target.value)}
            data-testid="angelica-profile-name"
          />
        </label>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>性别</span>
            <select
              className="ag-select"
              value={sex}
              onChange={(event) => setSex(event.target.value as AngelicaSex)}
              data-testid="angelica-profile-sex"
            >
              {SEX_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {PROFILE_SEX_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="ag-form-field">
            <span>血型</span>
            <select
              className="ag-select"
              value={bloodType}
              onChange={(event) => setBloodType(event.target.value as AngelicaBloodType)}
              data-testid="angelica-profile-blood"
            >
              {BLOOD_TYPE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {PROFILE_BLOOD_TYPE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="ag-form-field">
          <span>出生日期</span>
          <input
            className="ag-input"
            type="date"
            min={BIRTH_DATE_MIN}
            max={today || undefined}
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            data-testid="angelica-profile-birth-date"
          />
        </label>
        <p className="ag-form-hint">
          {birthDate
            ? previewAge !== null
              ? `年龄将自动显示为 ${previewAge} 岁。`
              : '出生日期无效或晚于今天。'
            : '未填写出生日期时，年龄显示为“未提供”。'}
          身高和体重仍来自健康观测。
        </p>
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
            data-testid="angelica-profile-save"
          >
            {saving ? '正在保存…' : '保存基本信息'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
