import { isValidDay } from './business/time.js';
import { BusinessError } from './business/errors.js';

export const PROFILE_SEX_VALUES = ['male', 'female', 'unspecified'] as const;
export type AngelicaProfileSex = (typeof PROFILE_SEX_VALUES)[number];

export const PROFILE_BLOOD_TYPE_VALUES = ['A', 'B', 'AB', 'O', 'unspecified'] as const;
export type AngelicaProfileBloodType = (typeof PROFILE_BLOOD_TYPE_VALUES)[number];

export const PROFILE_DISPLAY_NAME_MAX_LENGTH = 40;
export const PROFILE_BIRTH_DATE_MIN = '1900-01-01';

export interface AngelicaProfile {
  id: string;
  displayName: string;
  sex: AngelicaProfileSex;
  birthDate: string | null;
  bloodType: AngelicaProfileBloodType;
}

export interface AngelicaProfileUpdate {
  displayName?: string;
  sex?: AngelicaProfileSex;
  birthDate?: string | null;
  bloodType?: AngelicaProfileBloodType;
}

/**
 * Reserved boundary for future multi-profile support.
 *
 * The current Host resolves everything to one local database and one default
 * profile. A future multi-profile implementation can provide a different
 * provider (for example a registry that selects a database per profile) without
 * changing the status or profile API contracts.
 */
export interface AngelicaProfileProvider {
  activeProfile(): AngelicaProfile;
  listProfiles(): AngelicaProfile[];
  updateActiveProfile?(input: unknown): AngelicaProfile;
}

export const DEFAULT_PROFILE_ID = 'default';

const defaultProfile: AngelicaProfile = Object.freeze({
  id: DEFAULT_PROFILE_ID,
  displayName: '默认档案',
  sex: 'unspecified',
  birthDate: null,
  bloodType: 'unspecified',
});

export const defaultAngelicaProfileProvider: AngelicaProfileProvider = {
  activeProfile: () => defaultProfile,
  listProfiles: () => [defaultProfile],
};

export function isAngelicaProfileSex(value: unknown): value is AngelicaProfileSex {
  return typeof value === 'string' && (PROFILE_SEX_VALUES as readonly string[]).includes(value);
}

export function isAngelicaProfileBloodType(value: unknown): value is AngelicaProfileBloodType {
  return (
    typeof value === 'string' &&
    (PROFILE_BLOOD_TYPE_VALUES as readonly string[]).includes(value)
  );
}

function displayNameLength(value: string): number {
  return Array.from(value).length;
}

function normalizeDisplayName(value: unknown): string {
  if (typeof value !== 'string') {
    throw new BusinessError('invalid-profile-name', '姓名必须是文本');
  }
  const trimmed = value.trim();
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new BusinessError('invalid-profile-name', '姓名不能包含控制字符');
  }
  if (displayNameLength(trimmed) > PROFILE_DISPLAY_NAME_MAX_LENGTH) {
    throw new BusinessError(
      'invalid-profile-name',
      `姓名最多 ${PROFILE_DISPLAY_NAME_MAX_LENGTH} 个字符`,
    );
  }
  return trimmed;
}

function normalizeSex(value: unknown): AngelicaProfileSex {
  if (!isAngelicaProfileSex(value)) {
    throw new BusinessError('invalid-profile-sex', '性别选项无效');
  }
  return value;
}

function normalizeBloodType(value: unknown): AngelicaProfileBloodType {
  if (!isAngelicaProfileBloodType(value)) {
    throw new BusinessError('invalid-profile-blood-type', '血型选项无效');
  }
  return value;
}

function normalizeBirthDate(value: unknown, today: string): string | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new BusinessError('invalid-profile-birth-date', '出生日期应为 YYYY-MM-DD');
  }
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (!isValidDay(trimmed)) {
    throw new BusinessError('invalid-profile-birth-date', '出生日期格式应为 YYYY-MM-DD');
  }
  if (trimmed < PROFILE_BIRTH_DATE_MIN || trimmed > today) {
    throw new BusinessError(
      'invalid-profile-birth-date',
      `出生日期需在 ${PROFILE_BIRTH_DATE_MIN} 与今天之间`,
    );
  }
  return trimmed;
}

/** Merge a validated, partial update over an existing profile. */
export function normalizeProfileUpdate(
  input: unknown,
  current: AngelicaProfile,
  today: string,
): AngelicaProfile {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new BusinessError('invalid-profile', '基本信息内容无效');
  }
  const record = input as Record<string, unknown>;
  const next: AngelicaProfile = { ...current };
  if ('displayName' in record) next.displayName = normalizeDisplayName(record.displayName);
  if ('sex' in record) next.sex = normalizeSex(record.sex);
  if ('birthDate' in record) next.birthDate = normalizeBirthDate(record.birthDate, today);
  if ('bloodType' in record) next.bloodType = normalizeBloodType(record.bloodType);
  return next;
}

/**
 * Read profile values from persisted JSON without letting malformed data stop
 * the API. Values that fail validation fall back to the default profile.
 */
export function sanitizeStoredProfile(
  raw: unknown,
  fallback: AngelicaProfile,
  today: string,
): AngelicaProfile {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const record = raw as Record<string, unknown>;
  let displayName = fallback.displayName;
  if (typeof record.displayName === 'string') {
    displayName = record.displayName.trim();
  }
  const sex = isAngelicaProfileSex(record.sex) ? record.sex : fallback.sex;
  let birthDate = fallback.birthDate;
  if (record.birthDate === null || record.birthDate === '') {
    birthDate = null;
  } else if (
    typeof record.birthDate === 'string' &&
    isValidDay(record.birthDate.trim()) &&
    record.birthDate.trim() >= PROFILE_BIRTH_DATE_MIN &&
    record.birthDate.trim() <= today
  ) {
    birthDate = record.birthDate.trim();
  }
  const bloodType = isAngelicaProfileBloodType(record.bloodType)
    ? record.bloodType
    : fallback.bloodType;
  return {
    id: fallback.id,
    displayName,
    sex,
    birthDate,
    bloodType,
  };
}
