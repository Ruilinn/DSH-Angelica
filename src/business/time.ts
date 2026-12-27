import { localDay } from '../source-merge.js';
import { BusinessError } from './errors.js';

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

const zonedFormatters = new Map<string, Intl.DateTimeFormat>();

function zonedParts(epochMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  let formatter = zonedFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    zonedFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(new Date(epochMs));
  const value = (type: string): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

function timeZoneOffsetMs(epochMs: number, timeZone: string): number {
  const parts = zonedParts(epochMs, timeZone);
  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    epochMs
  );
}

export function isValidDay(value: string): boolean {
  const match = dayPattern.exec(value);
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

export function ensureDay(value: string | null | undefined, label = '日期'): string {
  if (value === null || value === undefined || value.trim() === '') {
    throw new BusinessError('invalid-day', `${label}必填，格式为 YYYY-MM-DD`);
  }
  const day = value.trim();
  if (!isValidDay(day)) {
    throw new BusinessError('invalid-day', `${label}格式应为 YYYY-MM-DD`);
  }
  return day;
}

export function addDays(day: string, delta: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, date + delta));
  return probe.toISOString().slice(0, 10);
}

export function ensureTime(value: unknown, fallback = '12:00'): string {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value !== 'string' || !timePattern.test(value.trim())) {
    throw new BusinessError('invalid-time', '时间格式应为 HH:mm');
  }
  return value.trim();
}

export function localDateTimeToEpochSeconds(day: string, time: string, timeZone: string): number {
  const [year, month, date] = day.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const guess = Date.UTC(year, month - 1, date, hour, minute, 0);
  let offset = timeZoneOffsetMs(guess, timeZone);
  let epoch = guess - offset;
  const corrected = timeZoneOffsetMs(epoch, timeZone);
  if (corrected !== offset) {
    offset = corrected;
    epoch = guess - offset;
  }
  return Math.floor(epoch / 1000);
}

export function dayStartEpoch(day: string, timeZone: string): number {
  return localDateTimeToEpochSeconds(day, '00:00', timeZone);
}

export function currentLocalDay(timeZone: string, nowMs = Date.now()): string {
  return localDay(Math.floor(nowMs / 1000), timeZone);
}

export function normalizeDayOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = value.trim();
  return isValidDay(day) ? day : null;
}
