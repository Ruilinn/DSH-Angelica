import { isValidDay } from './business/time.js';
import { BusinessError } from './business/errors.js';
export const PROFILE_SEX_VALUES = ['male', 'female', 'unspecified'];
export const PROFILE_BLOOD_TYPE_VALUES = ['A', 'B', 'AB', 'O', 'unspecified'];
export const PROFILE_DISPLAY_NAME_MAX_LENGTH = 40;
export const PROFILE_BIRTH_DATE_MIN = '1900-01-01';
export const DEFAULT_PROFILE_ID = 'default';
const defaultProfile = Object.freeze({
    id: DEFAULT_PROFILE_ID,
    displayName: '默认档案',
    sex: 'unspecified',
    birthDate: null,
    bloodType: 'unspecified',
});
export const defaultAngelicaProfileProvider = {
    activeProfile: () => defaultProfile,
    listProfiles: () => [defaultProfile],
};
export function isAngelicaProfileSex(value) {
    return typeof value === 'string' && PROFILE_SEX_VALUES.includes(value);
}
export function isAngelicaProfileBloodType(value) {
    return (typeof value === 'string' &&
        PROFILE_BLOOD_TYPE_VALUES.includes(value));
}
function displayNameLength(value) {
    return Array.from(value).length;
}
function normalizeDisplayName(value) {
    if (typeof value !== 'string') {
        throw new BusinessError('invalid-profile-name', '姓名必须是文本');
    }
    const trimmed = value.trim();
    if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
        throw new BusinessError('invalid-profile-name', '姓名不能包含控制字符');
    }
    if (displayNameLength(trimmed) > PROFILE_DISPLAY_NAME_MAX_LENGTH) {
        throw new BusinessError('invalid-profile-name', `姓名最多 ${PROFILE_DISPLAY_NAME_MAX_LENGTH} 个字符`);
    }
    return trimmed;
}
function normalizeSex(value) {
    if (!isAngelicaProfileSex(value)) {
        throw new BusinessError('invalid-profile-sex', '性别选项无效');
    }
    return value;
}
function normalizeBloodType(value) {
    if (!isAngelicaProfileBloodType(value)) {
        throw new BusinessError('invalid-profile-blood-type', '血型选项无效');
    }
    return value;
}
function normalizeBirthDate(value, today) {
    if (value === null || value === '')
        return null;
    if (typeof value !== 'string') {
        throw new BusinessError('invalid-profile-birth-date', '出生日期应为 YYYY-MM-DD');
    }
    const trimmed = value.trim();
    if (trimmed === '')
        return null;
    if (!isValidDay(trimmed)) {
        throw new BusinessError('invalid-profile-birth-date', '出生日期格式应为 YYYY-MM-DD');
    }
    if (trimmed < PROFILE_BIRTH_DATE_MIN || trimmed > today) {
        throw new BusinessError('invalid-profile-birth-date', `出生日期需在 ${PROFILE_BIRTH_DATE_MIN} 与今天之间`);
    }
    return trimmed;
}
/** Merge a validated, partial update over an existing profile. */
export function normalizeProfileUpdate(input, current, today) {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        throw new BusinessError('invalid-profile', '基本信息内容无效');
    }
    const record = input;
    const next = { ...current };
    if ('displayName' in record)
        next.displayName = normalizeDisplayName(record.displayName);
    if ('sex' in record)
        next.sex = normalizeSex(record.sex);
    if ('birthDate' in record)
        next.birthDate = normalizeBirthDate(record.birthDate, today);
    if ('bloodType' in record)
        next.bloodType = normalizeBloodType(record.bloodType);
    return next;
}
/**
 * Read profile values from persisted JSON without letting malformed data stop
 * the API. Values that fail validation fall back to the default profile.
 */
export function sanitizeStoredProfile(raw, fallback, today) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        return { ...fallback };
    }
    const record = raw;
    let displayName = fallback.displayName;
    if (typeof record.displayName === 'string') {
        displayName = record.displayName.trim();
    }
    const sex = isAngelicaProfileSex(record.sex) ? record.sex : fallback.sex;
    let birthDate = fallback.birthDate;
    if (record.birthDate === null || record.birthDate === '') {
        birthDate = null;
    }
    else if (typeof record.birthDate === 'string' &&
        isValidDay(record.birthDate.trim()) &&
        record.birthDate.trim() >= PROFILE_BIRTH_DATE_MIN &&
        record.birthDate.trim() <= today) {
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
