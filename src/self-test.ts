import type { DatabaseSync } from 'node:sqlite';
import { BusinessError } from './business/errors.js';
import { getConcept, hasSource, insertObservation } from './db.js';
import {
  SELF_TEST_CONCEPT_IDS,
  SELF_TEST_METRICS,
  selfTestRecordId,
  validateSelfTestInput,
  type SelfTestMetricSpec,
  type SelfTestRecord,
} from './self-test-spec.js';

const MANUAL_SOURCE = 'manual';

interface RawRow {
  id: number;
  concept_id: string;
  ts: number;
  value: number;
  notes: string | null;
  source: string;
  superseded: number;
}

function toNumber(value: unknown): number {
  return Number(value ?? 0);
}

function asRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new BusinessError('invalid-self-test', '请求内容格式不正确');
  }
  return raw as Record<string, unknown>;
}

function parseObservationIds(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new BusinessError('invalid-self-test-ids', '请选择要操作的自测记录');
  }
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    if (typeof item !== 'number' || !Number.isSafeInteger(item) || item <= 0) {
      throw new BusinessError('invalid-self-test-ids', '自测记录 ID 不正确');
    }
    if (seen.has(item)) {
      throw new BusinessError('invalid-self-test-ids', '自测记录 ID 不能重复');
    }
    seen.add(item);
    ids.push(item);
  }
  return ids;
}

function conceptMetricMap(): Map<string, { metric: SelfTestMetricSpec; isSecond: boolean }> {
  const map = new Map<string, { metric: SelfTestMetricSpec; isSecond: boolean }>();
  for (const metric of SELF_TEST_METRICS) {
    map.set(metric.concepts[0], { metric, isSecond: false });
    if (metric.concepts.length > 1) {
      map.set(metric.concepts[1], { metric, isSecond: true });
    }
  }
  return map;
}

const CONCEPT_METRICS = conceptMetricMap();

function makeRecord(
  metric: SelfTestMetricSpec,
  ts: number,
  observationIds: number[],
  value: number,
  value2: number | null,
  notes: string | null,
): SelfTestRecord {
  return {
    id: selfTestRecordId(metric.id, observationIds),
    metric: metric.id,
    label: metric.label,
    unit: metric.unit,
    ts,
    value,
    value2,
    notes,
    observationIds,
  };
}

function readSelfTestRows(db: DatabaseSync): RawRow[] {
  const placeholders = SELF_TEST_CONCEPT_IDS.map(() => '?').join(', ');
  return (
    db
      .prepare(
        `SELECT id, concept_id, ts, value, notes, source, superseded
         FROM observations
         WHERE source = ? AND superseded = 0 AND value IS NOT NULL
           AND concept_id IN (${placeholders})
         ORDER BY ts DESC, id DESC`,
      )
      .all(MANUAL_SOURCE, ...SELF_TEST_CONCEPT_IDS) as unknown as Array<{
      id: number | bigint;
      concept_id: string;
      ts: number | bigint;
      value: number | bigint | null;
      notes: string | null;
      source: string;
      superseded: number | bigint;
    }>
  ).map((row) => ({
    id: toNumber(row.id),
    concept_id: row.concept_id,
    ts: toNumber(row.ts),
    value: toNumber(row.value),
    notes: row.notes,
    source: row.source,
    superseded: toNumber(row.superseded),
  }));
}

/**
 * Group the manual history into records the UI can edit. Blood pressure is
 * stored as two observations at one timestamp, so the list recombines them.
 */
export function listSelfTestRecords(db: DatabaseSync): SelfTestRecord[] {
  const rows = readSelfTestRows(db);
  const records: SelfTestRecord[] = [];
  const bloodPressure = new Map<number, { systolic?: RawRow; diastolic?: RawRow }>();
  const bloodPressureMetric = SELF_TEST_METRICS.find((metric) => metric.concepts.length > 1);
  if (!bloodPressureMetric) return records;
  const [systolicConcept, diastolicConcept] = bloodPressureMetric.concepts;

  for (const row of rows) {
    const concept = CONCEPT_METRICS.get(row.concept_id);
    if (!concept) continue;
    if (concept.metric.concepts.length === 1) {
      records.push(
        makeRecord(concept.metric, row.ts, [row.id], row.value, null, row.notes),
      );
      continue;
    }
    const pair = bloodPressure.get(row.ts) ?? {};
    if (row.concept_id === systolicConcept && !pair.systolic) pair.systolic = row;
    if (row.concept_id === diastolicConcept && !pair.diastolic) pair.diastolic = row;
    bloodPressure.set(row.ts, pair);
  }

  for (const [ts, pair] of bloodPressure) {
    if (!pair.systolic || !pair.diastolic) continue;
    records.push(
      makeRecord(
        bloodPressureMetric,
        ts,
        [pair.systolic.id, pair.diastolic.id],
        pair.systolic.value,
        pair.diastolic.value,
        pair.systolic.notes ?? pair.diastolic.notes,
      ),
    );
  }

  return records.sort((a, b) => b.ts - a.ts);
}

function ensureConceptsAvailable(db: DatabaseSync, metric: SelfTestMetricSpec): void {
  for (const conceptId of metric.concepts) {
    const concept = getConcept(db, conceptId);
    if (!concept) {
      throw new BusinessError('unknown-concept', `自测指标概念不存在：${conceptId}`);
    }
    if (concept.status === 'retired') {
      throw new BusinessError('concept-retired', `自测指标已停用：${conceptId}`);
    }
  }
}

function valuesForConcept(
  metric: SelfTestMetricSpec,
  conceptId: string,
  value: number,
  value2: number | null,
): number | null {
  if (metric.concepts.length === 1) return value;
  if (conceptId === metric.concepts[0]) return value;
  if (conceptId === metric.concepts[1]) return value2;
  return null;
}

function assertNoDuplicateSelfTest(
  db: DatabaseSync,
  metric: SelfTestMetricSpec,
  ts: number,
  excludedIds: number[] = [],
): void {
  const excluded = new Set(excludedIds);
  for (const conceptId of metric.concepts) {
    const rows = db
      .prepare(
        `SELECT id FROM observations
         WHERE concept_id = ? AND ts = ? AND source = ? AND superseded = 0`,
      )
      .all(conceptId, ts, MANUAL_SOURCE) as Array<{ id: number | bigint }>;
    if (rows.some((row) => !excluded.has(toNumber(row.id)))) {
      throw new BusinessError(
        'duplicate-self-test',
        '这个时间已经有同类自测记录，请编辑已有记录',
        409,
      );
    }
  }
}

function loadRowsByIds(db: DatabaseSync, ids: number[]): RawRow[] {
  const placeholders = ids.map(() => '?').join(', ');
  const rows = db
    .prepare(
      `SELECT id, concept_id, ts, value, notes, source, superseded
       FROM observations WHERE id IN (${placeholders})`,
    )
    .all(...ids) as unknown as Array<{
    id: number | bigint;
    concept_id: string;
    ts: number | bigint;
    value: number | bigint | null;
    notes: string | null;
    source: string;
    superseded: number | bigint;
  }>;
  return rows.map((row) => ({
    id: toNumber(row.id),
    concept_id: row.concept_id,
    ts: toNumber(row.ts),
    value: toNumber(row.value),
    notes: row.notes,
    source: row.source,
    superseded: toNumber(row.superseded),
  }));
}

export function createSelfTestRecord(db: DatabaseSync, rawInput: unknown): SelfTestRecord {
  const input = asRecord(rawInput);
  const validation = validateSelfTestInput(input);
  if (!validation.ok) throw new BusinessError(validation.issue.code, validation.issue.message);
  const { metric, ts, value, value2, notes } = validation.data;

  ensureConceptsAvailable(db, metric);
  if (!hasSource(db, MANUAL_SOURCE)) {
    throw new BusinessError('manual-source-unavailable', '当前 Host 没有手动数据源', 500);
  }
  assertNoDuplicateSelfTest(db, metric, ts);

  const values = metric.concepts.map((conceptId) => ({
    conceptId,
    value: valuesForConcept(metric, conceptId, value, value2),
  }));
  if (values.some((item) => item.value === null)) {
    throw new BusinessError('invalid-self-test-value2', '自测数值不完整');
  }

  const insertedIds: number[] = [];
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const item of values) {
      const inserted = insertObservation(db, {
        concept_id: item.conceptId,
        ts,
        end_ts: null,
        value: item.value,
        value_text: null,
        unit_recorded: metric.unit,
        granularity: 'event',
        source: MANUAL_SOURCE,
        device: null,
        batch_id: null,
        context: null,
        notes,
      });
      insertedIds.push(inserted.id);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return makeRecord(metric, ts, insertedIds, value, value2, notes);
}

export function updateSelfTestRecord(db: DatabaseSync, rawInput: unknown): SelfTestRecord {
  const input = asRecord(rawInput);
  const validation = validateSelfTestInput(input);
  if (!validation.ok) throw new BusinessError(validation.issue.code, validation.issue.message);
  const { metric, ts, value, value2, notes } = validation.data;
  const ids = parseObservationIds(input.observationIds);
  if (ids.length !== metric.concepts.length) {
    throw new BusinessError(
      'invalid-self-test-ids',
      `${metric.label}记录需要 ${metric.concepts.length} 条观测 ID`,
    );
  }

  ensureConceptsAvailable(db, metric);
  const rows = loadRowsByIds(db, ids);
  if (rows.length !== ids.length) {
    throw new BusinessError('self-test-not-found', '要修改的自测记录不存在', 404);
  }
  const byConcept = new Map<string, RawRow>();
  for (const row of rows) {
    if (row.source !== MANUAL_SOURCE || row.superseded !== 0) {
      throw new BusinessError('self-test-read-only', '只能修改手动自测记录', 409);
    }
    if (!metric.concepts.includes(row.concept_id)) {
      throw new BusinessError('self-test-mismatch', '这条记录不属于当前自测项目', 409);
    }
    if (byConcept.has(row.concept_id)) {
      throw new BusinessError('invalid-self-test-ids', '自测记录 ID 不正确');
    }
    byConcept.set(row.concept_id, row);
  }
  if (metric.concepts.some((conceptId) => !byConcept.has(conceptId))) {
    throw new BusinessError('invalid-self-test-ids', '自测记录 ID 不完整');
  }

  assertNoDuplicateSelfTest(db, metric, ts, ids);

  const orderedRows = metric.concepts.map((conceptId) => byConcept.get(conceptId)!);
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of orderedRows) {
      const nextValue = valuesForConcept(metric, row.concept_id, value, value2);
      if (nextValue === null) {
        throw new BusinessError('invalid-self-test-value2', '自测数值不完整');
      }
      db.prepare(
        `UPDATE observations
         SET ts = ?, value = ?, notes = ?, unit_recorded = ?
         WHERE id = ? AND source = ? AND superseded = 0`,
      ).run(ts, nextValue, notes, metric.unit, row.id, MANUAL_SOURCE);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return makeRecord(
    metric,
    ts,
    orderedRows.map((row) => row.id),
    value,
    value2,
    notes,
  );
}

export function deleteSelfTestRecords(db: DatabaseSync, rawIds: unknown): number[] {
  const ids = parseObservationIds(rawIds);
  const rows = loadRowsByIds(db, ids);
  if (rows.length !== ids.length) {
    throw new BusinessError('self-test-not-found', '要删除的自测记录不存在', 404);
  }

  const byTs = new Map<number, Map<string, RawRow>>();
  for (const row of rows) {
    if (row.source !== MANUAL_SOURCE || row.superseded !== 0) {
      throw new BusinessError('self-test-read-only', '只能删除手动自测记录', 409);
    }
    const concept = CONCEPT_METRICS.get(row.concept_id);
    if (!concept) {
      throw new BusinessError('self-test-mismatch', '这条记录不属于自测项目', 409);
    }
    if (concept.metric.concepts.length > 1) {
      const groups = byTs.get(row.ts) ?? new Map<string, RawRow>();
      groups.set(row.concept_id, row);
      byTs.set(row.ts, groups);
    }
  }
  for (const [, groups] of byTs) {
    const metric = SELF_TEST_METRICS.find(
      (item) => item.concepts.length > 1 && item.concepts.every((conceptId) => groups.has(conceptId)),
    );
    if (!metric) {
      throw new BusinessError('invalid-self-test-ids', '血压记录必须成对删除');
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const id of ids) {
      db.prepare(
        `DELETE FROM observations
         WHERE id = ? AND source = ? AND superseded = 0`,
      ).run(id, MANUAL_SOURCE);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return ids;
}
