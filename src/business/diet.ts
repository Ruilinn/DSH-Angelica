import type { DatabaseSync } from 'node:sqlite';
import { hasSource } from '../db.js';
import { localDay } from '../source-merge.js';
import { BusinessError } from './errors.js';
import {
  addDays,
  currentLocalDay,
  dayStartEpoch,
  ensureDay,
  ensureTime,
  isValidDay,
  localDateTimeToEpochSeconds,
} from './time.js';

export const DIET_MEALS = ['早餐', '午餐', '晚餐', '加餐'] as const;

export type DietMeal = (typeof DIET_MEALS)[number];

export interface NutritionTotals {
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
}

export type NutritionMetric = keyof NutritionTotals;

export const NUTRITION_METRICS: ReadonlyArray<{
  key: NutritionMetric;
  column: string;
  unit: string;
}> = [
  { key: 'energyKcal', column: 'energy_kcal', unit: 'kcal' },
  { key: 'proteinG', column: 'protein_g', unit: 'g' },
  { key: 'fatG', column: 'fat_g', unit: 'g' },
  { key: 'carbG', column: 'carb_g', unit: 'g' },
  { key: 'fiberG', column: 'fiber_g', unit: 'g' },
  { key: 'sodiumMg', column: 'sodium_mg', unit: 'mg' },
];

const metricByKey = new Map(NUTRITION_METRICS.map((metric) => [metric.key, metric]));

export interface DietItemDto {
  id: number;
  entryId: number;
  sortOrder: number;
  foodId: number | null;
  foodName: string;
  grams: number | null;
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
  notes: string | null;
}

export interface DietEntryDto {
  id: number;
  eatenAt: number;
  meal: string;
  notes: string | null;
  source: string;
  batchId: number | null;
  createdAt: string;
  updatedAt: string;
  deletable: boolean;
  items: DietItemDto[];
  totals: NutritionTotals;
}

export interface DietRange {
  firstDay: string | null;
  lastDay: string | null;
}

export interface DietDayResult {
  day: string;
  range: DietRange;
  entries: DietEntryDto[];
  totals: NutritionTotals;
}

export interface DietTrendPoint {
  day: string;
  value: number | null;
  n: number;
}

export interface DietTrendResult {
  metric: NutritionMetric;
  unit: string;
  days: number;
  end: string;
  points: DietTrendPoint[];
}

interface EntryRow {
  id: number | bigint;
  eaten_at: number | bigint;
  meal: string;
  notes: string | null;
  source: string;
  batch_id: number | bigint | null;
  created_at: string;
  updated_at: string;
}

interface ItemRow {
  id: number | bigint;
  entry_id: number | bigint;
  sort_order: number | bigint;
  food_id: number | bigint | null;
  food_name: string;
  grams: number | bigint | null;
  energy_kcal: number | bigint | null;
  protein_g: number | bigint | null;
  fat_g: number | bigint | null;
  carb_g: number | bigint | null;
  fiber_g: number | bigint | null;
  sodium_mg: number | bigint | null;
  notes: string | null;
}

interface FoodRow {
  id: number | bigint;
  name: string;
  energy_kcal: number | bigint | null;
  protein_g: number | bigint | null;
  fat_g: number | bigint | null;
  carb_g: number | bigint | null;
  fiber_g: number | bigint | null;
  sodium_mg: number | bigint | null;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function emptyTotals(): NutritionTotals {
  return {
    energyKcal: null,
    proteinG: null,
    fatG: null,
    carbG: null,
    fiberG: null,
    sodiumMg: null,
  };
}

function sumTotals(parts: NutritionTotals[]): NutritionTotals {
  const totals = emptyTotals();
  for (const part of parts) {
    for (const metric of NUTRITION_METRICS) {
      const value = part[metric.key];
      if (value !== null) {
        totals[metric.key] = round2((totals[metric.key] ?? 0) + value);
      }
    }
  }
  return totals;
}

function mapItem(row: ItemRow): DietItemDto {
  return {
    id: Number(row.id),
    entryId: Number(row.entry_id),
    sortOrder: Number(row.sort_order),
    foodId: numberOrNull(row.food_id),
    foodName: String(row.food_name),
    grams: numberOrNull(row.grams),
    energyKcal: numberOrNull(row.energy_kcal),
    proteinG: numberOrNull(row.protein_g),
    fatG: numberOrNull(row.fat_g),
    carbG: numberOrNull(row.carb_g),
    fiberG: numberOrNull(row.fiber_g),
    sodiumMg: numberOrNull(row.sodium_mg),
    notes: row.notes === null ? null : String(row.notes),
  };
}

function isManageableDietSource(source: string): boolean {
  return source === 'manual' || source === 'agent';
}

function mapEntry(row: EntryRow, items: DietItemDto[]): DietEntryDto {
  const batchId = numberOrNull(row.batch_id);
  return {
    id: Number(row.id),
    eatenAt: Number(row.eaten_at),
    meal: String(row.meal),
    notes: row.notes === null ? null : String(row.notes),
    source: String(row.source),
    batchId,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletable: isManageableDietSource(String(row.source)) && batchId === null,
    items,
    totals: sumTotals(items),
  };
}

function emptyEntryListTotals(): NutritionTotals {
  return emptyTotals();
}

export function readDietRange(db: DatabaseSync, timeZone: string): DietRange {
  const row = db
    .prepare('SELECT MIN(eaten_at) AS first_ts, MAX(eaten_at) AS last_ts FROM diet_entries')
    .get() as { first_ts?: number | bigint | null; last_ts?: number | bigint | null } | undefined;
  const first = numberOrNull(row?.first_ts);
  const last = numberOrNull(row?.last_ts);
  return {
    firstDay: first === null ? null : localDay(first, timeZone),
    lastDay: last === null ? null : localDay(last, timeZone),
  };
}

export function getDietDay(
  db: DatabaseSync,
  timeZone: string,
  requestedDay?: string | null,
): DietDayResult {
  const range = readDietRange(db, timeZone);
  let day: string;
  if (requestedDay !== null && requestedDay !== undefined && requestedDay.trim() !== '') {
    day = ensureDay(requestedDay, '饮食日期');
  } else {
    day = range.lastDay ?? currentLocalDay(timeZone);
  }
  if (!isValidDay(day)) throw new BusinessError('invalid-day', '饮食日期格式应为 YYYY-MM-DD');

  const start = dayStartEpoch(day, timeZone);
  const end = dayStartEpoch(addDays(day, 1), timeZone);
  const entryRows = db
    .prepare(
      `SELECT id, eaten_at, meal, notes, source, batch_id, created_at, updated_at
       FROM diet_entries
       WHERE eaten_at >= ? AND eaten_at < ?
       ORDER BY eaten_at ASC, id ASC`,
    )
    .all(start, end) as unknown as EntryRow[];
  const itemByEntry = new Map<number, DietItemDto[]>();
  if (entryRows.length > 0) {
    const placeholders = entryRows.map(() => '?').join(',');
    const itemRows = db
      .prepare(
        `SELECT id, entry_id, sort_order, food_id, food_name, grams, energy_kcal, protein_g, fat_g,
                carb_g, fiber_g, sodium_mg, notes
         FROM diet_entry_items
         WHERE entry_id IN (${placeholders})
         ORDER BY entry_id ASC, sort_order ASC, id ASC`,
      )
      .all(...entryRows.map((row) => Number(row.id))) as unknown as ItemRow[];
    for (const item of itemRows) {
      const entryId = Number(item.entry_id);
      const list = itemByEntry.get(entryId) ?? [];
      list.push(mapItem(item));
      itemByEntry.set(entryId, list);
    }
  }
  const entries = entryRows.map((row) => mapEntry(row, itemByEntry.get(Number(row.id)) ?? []));
  const totals = sumTotals(entries.map((entry) => entry.totals));
  return { day, range, entries, totals };
}

export function getDietTrend(
  db: DatabaseSync,
  timeZone: string,
  metricKey: string,
  days: number,
  requestedEnd?: string | null,
): DietTrendResult {
  const metric = metricByKey.get(metricKey as NutritionMetric);
  if (!metric) throw new BusinessError('invalid-metric', '未知的营养指标');
  if (!Number.isInteger(days) || days < 1 || days > 366) {
    throw new BusinessError('invalid-days', '趋势天数应为 1–366 天');
  }
  const range = readDietRange(db, timeZone);
  let end: string;
  if (requestedEnd !== null && requestedEnd !== undefined && requestedEnd.trim() !== '') {
    end = ensureDay(requestedEnd, '趋势结束日期');
  } else {
    end = range.lastDay ?? currentLocalDay(timeZone);
  }
  const start = addDays(end, -(days - 1));
  const startEpoch = dayStartEpoch(start, timeZone);
  const endEpoch = dayStartEpoch(addDays(end, 1), timeZone);
  const rows = db
    .prepare(
      `SELECT e.eaten_at AS eaten_at, i.${metric.column} AS value
       FROM diet_entry_items i
       JOIN diet_entries e ON e.id = i.entry_id
       WHERE e.eaten_at >= ? AND e.eaten_at < ? AND i.${metric.column} IS NOT NULL
       ORDER BY e.eaten_at ASC`,
    )
    .all(startEpoch, endEpoch) as unknown as Array<{
    eaten_at: number | bigint;
    value: number | bigint;
  }>;
  const sums = new Map<string, { sum: number; count: number }>();
  for (const row of rows) {
    const day = localDay(Number(row.eaten_at), timeZone);
    const current = sums.get(day) ?? { sum: 0, count: 0 };
    current.sum += Number(row.value);
    current.count += 1;
    sums.set(day, current);
  }
  const points: DietTrendPoint[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const day = addDays(start, offset);
    const current = sums.get(day);
    points.push({
      day,
      value: current && current.count > 0 ? round2(current.sum) : null,
      n: current?.count ?? 0,
    });
  }
  return { metric: metric.key, unit: metric.unit, days, end, points };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BusinessError('invalid-body', `${label}格式不正确`);
  }
  return value as Record<string, unknown>;
}

function optionalText(value: unknown, label: string, maxLength = 1000): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new BusinessError('invalid-text', `${label}应为文本`);
  const text = value.trim();
  if (text.length > maxLength) {
    throw new BusinessError('text-too-long', `${label}不能超过 ${maxLength} 个字符`);
  }
  return text.length > 0 ? text : null;
}

function optionalNonNegativeNumber(value: unknown, label: string): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BusinessError('invalid-number', `${label}应为非负数字`);
  }
  return round2(value);
}

function requirePositiveNumber(value: unknown, label: string): number {
  const number = optionalNonNegativeNumber(value, label);
  if (number === null || number <= 0) {
    throw new BusinessError('invalid-number', `${label}应为正数`);
  }
  return number;
}

function scaleOptional(value: number | null, grams: number): number | null {
  if (value === null) return null;
  return round2((value * grams) / 100);
}

interface ItemInsert {
  foodId: number | null;
  foodName: string;
  grams: number | null;
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
  notes: string | null;
}

function buildItem(db: DatabaseSync, raw: unknown): ItemInsert {
  const item = asRecord(raw, '饮食条目');
  const notes = optionalText(item.notes, '条目备注', 500);
  const foodNameRaw = item.foodName;
  const foodIdRaw = item.foodId;
  if (foodIdRaw !== null && foodIdRaw !== undefined) {
    if (typeof foodIdRaw !== 'number' || !Number.isInteger(foodIdRaw) || foodIdRaw <= 0) {
      throw new BusinessError('invalid-food', '食物 ID 不正确');
    }
    const grams = requirePositiveNumber(item.grams, '食物克数');
    const food = db
      .prepare(
        `SELECT id, name, energy_kcal, protein_g, fat_g, carb_g, fiber_g, sodium_mg
         FROM foods WHERE id = ?`,
      )
      .get(foodIdRaw) as FoodRow | undefined;
    if (!food) throw new BusinessError('unknown-food', `食物不存在：${foodIdRaw}`);
    return {
      foodId: Number(food.id),
      foodName: String(food.name),
      grams,
      energyKcal: scaleOptional(numberOrNull(food.energy_kcal), grams),
      proteinG: scaleOptional(numberOrNull(food.protein_g), grams),
      fatG: scaleOptional(numberOrNull(food.fat_g), grams),
      carbG: scaleOptional(numberOrNull(food.carb_g), grams),
      fiberG: scaleOptional(numberOrNull(food.fiber_g), grams),
      sodiumMg: scaleOptional(numberOrNull(food.sodium_mg), grams),
      notes,
    };
  }
  if (typeof foodNameRaw !== 'string' || foodNameRaw.trim() === '') {
    throw new BusinessError('invalid-food', '自制食物需要填写名称');
  }
  const foodName = foodNameRaw.trim();
  if (foodName.length > 200) throw new BusinessError('text-too-long', '食物名称不能超过 200 个字符');
  return {
    foodId: null,
    foodName,
    grams: optionalNonNegativeNumber(item.grams, '食物克数'),
    energyKcal: optionalNonNegativeNumber(item.energyKcal, '热量'),
    proteinG: optionalNonNegativeNumber(item.proteinG, '蛋白质'),
    fatG: optionalNonNegativeNumber(item.fatG, '脂肪'),
    carbG: optionalNonNegativeNumber(item.carbG, '碳水化合物'),
    fiberG: optionalNonNegativeNumber(item.fiberG, '膳食纤维'),
    sodiumMg: optionalNonNegativeNumber(item.sodiumMg, '钠'),
    notes,
  };
}

export function createDietEntry(
  db: DatabaseSync,
  timeZone: string,
  payload: unknown,
  source: 'manual' | 'agent' = 'manual',
): { id: number; day: string } {
  if (!hasSource(db, source)) {
    throw new BusinessError(
      'missing-source',
      source === 'manual' ? '手动饮食记录来源未配置' : 'AI 饮食记录来源未配置',
    );
  }
  const record = asRecord(payload, '饮食记录');
  const day = ensureDay(typeof record.day === 'string' ? record.day : null, '饮食日期');
  const time = ensureTime(record.time, '12:00');
  const mealRaw = record.meal;
  if (typeof mealRaw !== 'string' || !DIET_MEALS.includes(mealRaw as DietMeal)) {
    throw new BusinessError('invalid-meal', `餐次应为：${DIET_MEALS.join('/')}`);
  }
  const notes = optionalText(record.notes, '餐次备注', 1000);
  if (!Array.isArray(record.items) || record.items.length === 0) {
    throw new BusinessError('items-required', '至少需要一条食物条目');
  }
  if (record.items.length > 50) throw new BusinessError('too-many-items', '一餐最多录入 50 条食物');
  const items = record.items.map((item) => buildItem(db, item));
  const eatenAt = localDateTimeToEpochSeconds(day, time, timeZone);
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = db
      .prepare(
        `INSERT INTO diet_entries (eaten_at, meal, notes, source, batch_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?)`,
      )
      .run(eatenAt, mealRaw, notes, source, now, now);
    const entryId = Number(result.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO diet_entry_items
         (entry_id, sort_order, food_id, food_name, grams, energy_kcal, protein_g, fat_g, carb_g,
          fiber_g, sodium_mg, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    items.forEach((item, index) => {
      insertItem.run(
        entryId,
        index,
        item.foodId,
        item.foodName,
        item.grams,
        item.energyKcal,
        item.proteinG,
        item.fatG,
        item.carbG,
        item.fiberG,
        item.sodiumMg,
        item.notes,
      );
    });
    db.exec('COMMIT');
    return { id: entryId, day };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function deleteDietEntry(
  db: DatabaseSync,
  timeZone: string,
  id: number,
): { day: string | null } {
  if (!Number.isInteger(id) || id <= 0) throw new BusinessError('invalid-id', '记录 ID 不正确');
  const row = db
    .prepare('SELECT id, eaten_at, source, batch_id FROM diet_entries WHERE id = ?')
    .get(id) as
    | { id: number | bigint; eaten_at: number | bigint; source: string; batch_id: number | bigint | null }
    | undefined;
  if (!row) throw new BusinessError('not-found', '饮食记录不存在', 404);
  if (
    !isManageableDietSource(row.source) ||
    numberOrNull(row.batch_id) !== null
  ) {
    throw new BusinessError('read-only-record', '迁移导入的饮食记录为只读，不能删除', 409);
  }
  db.prepare('DELETE FROM diet_entries WHERE id = ?').run(id);
  return { day: localDay(Number(row.eaten_at), timeZone) };
}
