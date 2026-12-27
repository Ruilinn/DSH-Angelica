export const DOMAIN_LABELS: Record<string, string> = {
  activity: '活动',
  body: '身体',
  environment: '环境',
  hearing: '听力',
  mindfulness: '正念',
  nutrition: '营养',
  sleep: '睡眠',
  training: '训练',
  vitals: '生命体征',
  unknown: '未分类',
};

import type { AngelicaBloodType, AngelicaSex } from './api.js';

export const SOURCE_LABELS: Record<string, string> = {
  apple_watch: 'Apple Watch',
  manual: '手动',
  agent: 'AI',
  xiaomi: '小米',
  import_csv: 'CSV',
};

export const PROFILE_SEX_LABELS: Record<AngelicaSex, string> = {
  male: '男',
  female: '女',
  unspecified: '未提供',
};

export const PROFILE_BLOOD_TYPE_LABELS: Record<AngelicaBloodType, string> = {
  A: 'A 型',
  B: 'B 型',
  AB: 'AB 型',
  O: 'O 型',
  unspecified: '未提供',
};

export const GRANULARITY_LABELS: Record<string, string> = {
  event: '事件',
  hourly: '小时级',
  daily: '每日',
};

export function labelFor(map: Record<string, string>, key: string): string {
  return map[key] ?? key;
}

export function formatNumber(value: number, maximumFractionDigits = 1): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatValueWithUnit(value: number | null, unit: string | null, valueText?: string | null): string {
  if (value === null || !Number.isFinite(value)) {
    return valueText && valueText.length > 0 ? valueText : '—';
  }
  const digits = Math.abs(value) >= 10 ? 1 : 2;
  const text = formatNumber(value, digits);
  return unit ? `${text} ${unit}` : text;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${formatNumber(bytes, 0)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${formatNumber(value, 1)} ${units[index]}`;
}

function dateFormatter(timeZone: string | undefined, withSeconds: boolean, withYear: boolean): Intl.DateTimeFormat {
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    hour12: false,
    ...(withYear ? { year: 'numeric' as const, month: '2-digit' as const, day: '2-digit' as const } : { month: '2-digit' as const, day: '2-digit' as const }),
    hour: '2-digit' as const,
    minute: '2-digit' as const,
    ...(withSeconds ? { second: '2-digit' as const } : {}),
  };
  return new Intl.DateTimeFormat('zh-CN', options);
}

export function formatTimestamp(seconds: number, timeZone?: string, mode: 'short' | 'full' = 'short'): string {
  if (!Number.isFinite(seconds)) return '—';
  const formatter = dateFormatter(timeZone, mode === 'full', mode === 'full');
  return formatter.format(new Date(seconds * 1000));
}

export function formatIso(iso: string | null | undefined, timeZone?: string, mode: 'short' | 'full' = 'short'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter(timeZone, mode === 'full', mode === 'full').format(date);
}

export function formatDayLabel(day: string): string {
  if (day.length >= 10) return `${day.slice(5, 7)}/${day.slice(8, 10)}`;
  return day;
}

export function formatWeekday(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  const [year, month, date] = day.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'UTC',
      weekday: 'short',
    }).format(new Date(Date.UTC(year, month - 1, date)));
  } catch {
    return '';
  }
}

export function formatTimezoneOffset(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const raw = parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
    return raw.replace(/^GMT/, 'UTC');
  } catch {
    return timeZone;
  }
}

export function formatSnapshotMode(mode: string | null | undefined): string {
  if (mode === 'docker-cp') return 'Docker 快照';
  if (mode === 'host-copy') return '宿主文件快照';
  return mode && mode.length > 0 ? mode : '—';
}

export function formatAgg(agg: string): string {
  if (agg === 'sum') return '合计';
  if (agg === 'mean') return '平均';
  if (agg === 'last') return '末次';
  return agg;
}

export function formatPollSeconds(seconds: number): string {
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} 分钟`;
  return `${seconds} 秒`;
}

export function localDayString(seconds: number, timeZone?: string): string {
  if (!Number.isFinite(seconds)) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(seconds * 1000));
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  return year && month && day ? `${year}-${month}-${day}` : '';
}

export function localTimeString(seconds: number, timeZone?: string): string {
  if (!Number.isFinite(seconds)) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(seconds * 1000));
}

export function currentLocalDay(timeZone?: string): string {
  return localDayString(Math.floor(Date.now() / 1000), timeZone);
}

export function shiftDay(day: string, delta: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  const [year, month, date] = day.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, date + delta));
  return value.toISOString().slice(0, 10);
}

export function weekRangeFor(day: string): { from: string; to: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { from: day, to: day };
  const [year, month, date] = day.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, date));
  const offset = (value.getUTCDay() + 6) % 7;
  const from = shiftDay(day, -offset);
  return { from, to: shiftDay(from, 6) };
}

function isValidCalendarDay(day: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, date));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === date
  );
}

/** Age in completed years on `today` (both dates are YYYY-MM-DD). */
export function ageFromBirthDate(
  birthDate: string | null | undefined,
  today: string,
): number | null {
  if (!birthDate || !isValidCalendarDay(birthDate.trim()) || !isValidCalendarDay(today.trim())) {
    return null;
  }
  const birth = birthDate.trim();
  const current = today.trim();
  if (birth > current) return null;
  const [birthYear, birthMonth, birthDay] = birth.split('-').map(Number);
  const [currentYear, currentMonth, currentDay] = current.split('-').map(Number);
  let age = currentYear - birthYear;
  if (
    currentMonth < birthMonth ||
    (currentMonth === birthMonth && currentDay < birthDay)
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}
