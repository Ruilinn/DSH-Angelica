import type { DatabaseSync } from 'node:sqlite';
import { nowIso } from './db.js';
import { BusinessError } from './business/errors.js';

export const MEMORY_CATEGORIES = ['recent_status', 'habit', 'preference', 'barrier'] as const;
export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];
export type MemorySource = 'agent' | 'manual';

export const MEMORY_CATEGORY_TTL_DAYS: Record<MemoryCategory, number> = {
  recent_status: 30,
  habit: 90,
  preference: 180,
  barrier: 180,
};

export const MEMORY_MAX_TTL_DAYS = 365;

export interface MemoryEntry {
  id: number;
  category: MemoryCategory;
  summary: string;
  details: string | null;
  source: MemorySource;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  expired: boolean;
}

interface MemoryRow {
  id: number;
  category: MemoryCategory;
  summary: string;
  details: string | null;
  source: MemorySource;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BusinessError('invalid-memory-input', '请求内容必须是记忆对象。');
  }
  return value as Record<string, unknown>;
}

function hasValue(record: Record<string, unknown>, key: string): boolean {
  return record[key] !== undefined && record[key] !== null;
}

function readCategory(value: unknown): MemoryCategory {
  if (typeof value !== 'string' || !(MEMORY_CATEGORIES as readonly string[]).includes(value)) {
    throw new BusinessError('invalid-memory-category', '记忆类别不在支持列表中。');
  }
  return value as MemoryCategory;
}

function readSummary(value: unknown): string {
  if (typeof value !== 'string') {
    throw new BusinessError('invalid-memory-input', '摘要必须是文本。');
  }
  const summary = value.trim();
  if (summary.length === 0) {
    throw new BusinessError('invalid-memory-input', '摘要不能为空。');
  }
  if (summary.length > 240) {
    throw new BusinessError('invalid-memory-input', '摘要不能超过 240 个字符。');
  }
  return summary;
}

function readDetails(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new BusinessError('invalid-memory-input', '补充说明必须是文本。');
  }
  const details = value.trim();
  if (details.length > 1200) {
    throw new BusinessError('invalid-memory-input', '补充说明不能超过 1200 个字符。');
  }
  return details.length === 0 ? null : details;
}

function readTtl(value: unknown, fallback: MemoryCategory): number {
  if (value === undefined || value === null) return MEMORY_CATEGORY_TTL_DAYS[fallback];
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new BusinessError('invalid-memory-ttl', '保留天数必须是整数。');
  }
  if (value < 1 || value > MEMORY_MAX_TTL_DAYS) {
    throw new BusinessError(
      'invalid-memory-ttl',
      `保留天数必须在 1 到 ${MEMORY_MAX_TTL_DAYS} 之间。`,
    );
  }
  return value;
}

function expiryFor(ttlDays: number): string {
  return new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
}

function toEntry(row: MemoryRow, now: string): MemoryEntry {
  return {
    id: row.id,
    category: row.category,
    summary: row.summary,
    details: row.details,
    source: row.source,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expired: row.expires_at <= now,
  };
}

const MEMORY_COLUMNS = 'id, category, summary, details, source, expires_at, created_at, updated_at';

export function listMemoryEntries(
  db: DatabaseSync,
  options: { includeExpired?: boolean; limit?: number } = {},
): MemoryEntry[] {
  const limit = Math.max(1, Math.min(options.limit ?? 50, 100));
  const now = nowIso();
  const includeExpired = options.includeExpired ?? false;
  const rows = db
    .prepare(
      `SELECT ${MEMORY_COLUMNS} FROM agent_memory
       WHERE (? = 1 OR expires_at > ?)
       ORDER BY CASE WHEN expires_at > ? THEN 0 ELSE 1 END, updated_at DESC, id DESC
       LIMIT ?`,
    )
    .all(includeExpired ? 1 : 0, now, now, limit) as unknown as MemoryRow[];
  return rows.map((row) => toEntry(row, now));
}

export function getMemoryEntry(db: DatabaseSync, id: number): MemoryEntry | null {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new BusinessError('invalid-memory-id', '记忆 id 无效。');
  }
  const row = db
    .prepare(`SELECT ${MEMORY_COLUMNS} FROM agent_memory WHERE id = ?`)
    .get(id) as unknown as MemoryRow | undefined;
  return row ? toEntry(row, nowIso()) : null;
}

function requireMemory(db: DatabaseSync, id: number): MemoryEntry {
  const entry = getMemoryEntry(db, id);
  if (!entry) throw new BusinessError('memory-not-found', '记忆条目不存在。', 404);
  return entry;
}

export function createMemoryEntry(db: DatabaseSync, input: unknown): MemoryEntry {
  const payload = asRecord(input);
  const category = readCategory(payload.category);
  const summary = readSummary(payload.summary);
  const details = readDetails(payload.details);
  const source: MemorySource = payload.source === 'manual' ? 'manual' : 'agent';
  const ttlDays = readTtl(payload.ttlDays, category);
  const timestamp = nowIso();
  const result = db
    .prepare(
      `INSERT INTO agent_memory
         (category, summary, details, source, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(category, summary, details, source, expiryFor(ttlDays), timestamp, timestamp);
  return requireMemory(db, Number(result.lastInsertRowid));
}

export function updateMemoryEntry(db: DatabaseSync, id: number, input: unknown): MemoryEntry {
  const current = requireMemory(db, id);
  const payload = asRecord(input);
  let category = current.category;
  let summary = current.summary;
  let details = current.details;
  let expiresAt = current.expiresAt;
  let changed = false;

  if (hasValue(payload, 'category')) {
    category = readCategory(payload.category);
    changed = true;
  }
  if (hasValue(payload, 'summary')) {
    summary = readSummary(payload.summary);
    changed = true;
  }
  if (hasValue(payload, 'details')) {
    details = readDetails(payload.details);
    changed = true;
  }
  if (hasValue(payload, 'ttlDays')) {
    expiresAt = expiryFor(readTtl(payload.ttlDays, category));
    changed = true;
  } else if (category !== current.category) {
    // Re-entering a category uses its default retention window from now.
    expiresAt = expiryFor(MEMORY_CATEGORY_TTL_DAYS[category]);
  }
  if (!changed) return current;

  db.prepare(
    `UPDATE agent_memory
     SET category = ?, summary = ?, details = ?, expires_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(category, summary, details, expiresAt, nowIso(), id);
  return requireMemory(db, id);
}

export function deleteMemoryEntry(db: DatabaseSync, id: number): void {
  requireMemory(db, id);
  db.prepare('DELETE FROM agent_memory WHERE id = ?').run(id);
}
