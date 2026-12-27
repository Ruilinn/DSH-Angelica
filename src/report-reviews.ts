import type { DatabaseSync } from 'node:sqlite';
import { BusinessError } from './business/errors.js';
import {
  createGoal,
  deleteGoal,
  validateGoalInput,
  GOAL_COMPARATORS,
  GOAL_PERIODS,
} from './business/goals.js';
import {
  createTrainingPlan,
  deleteTrainingPlan,
  validateTrainingPlanInput,
} from './business/training.js';
import { getPhaReport } from './reports.js';

export const PHA_REPORT_ACTION_KINDS = ['goal', 'training_plan'] as const;
export type PhaReportActionKind = (typeof PHA_REPORT_ACTION_KINDS)[number];
export const PHA_REPORT_ACTION_STATUSES = ['draft', 'approved'] as const;
export type PhaReportActionStatus = (typeof PHA_REPORT_ACTION_STATUSES)[number];
export const PHA_REPORT_REVIEW_MAX_INTERPRETATION = 12_000;
export const PHA_REPORT_REVIEW_MAX_ACTIONS = 3;

export interface PhaReportAction {
  id: number;
  reviewId: number;
  reportId: number;
  reportRevision: number;
  kind: PhaReportActionKind;
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
  status: PhaReportActionStatus;
  targetId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PhaReportReview {
  id: number;
  reportId: number;
  reportRevision: number;
  reportUpdatedAt: string;
  interpretation: string;
  source: 'agent';
  stale: boolean;
  createdAt: string;
  updatedAt: string;
  actions: PhaReportAction[];
}

interface ReviewRow {
  id: number | bigint;
  report_id: number | bigint;
  report_revision: number | bigint;
  report_updated_at: string;
  interpretation: string;
  source: string;
  created_at: string;
  updated_at: string;
}

interface ActionRow {
  id: number | bigint;
  review_id: number | bigint;
  report_id: number | bigint;
  report_revision: number | bigint;
  kind: string;
  title: string;
  rationale: string;
  payload: string;
  status: string;
  target_id: number | bigint | null;
  created_at: string;
  updated_at: string;
}

export interface SavePhaReportReviewInput {
  reportId: number;
  reportRevision: number;
  interpretation: string;
  actions: Array<{
    kind: PhaReportActionKind;
    title: string;
    rationale: string;
    payload: Record<string, unknown>;
  }>;
  nowMs?: number;
}

function requiredText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string') throw new BusinessError('invalid-review-text', `${label}应为文本。`);
  const text = value.trim();
  if (!text) throw new BusinessError('review-text-required', `${label}不能为空。`);
  if (text.length > maxLength) {
    throw new BusinessError('review-text-too-long', `${label}不能超过 ${maxLength} 个字符。`);
  }
  return text;
}

function requiredId(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new BusinessError('invalid-review-id', `${label}不正确。`);
  }
  return value;
}

function requiredPayload(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new BusinessError('invalid-action-payload', '行动草案内容必须是 JSON 对象。');
  }
  return value as Record<string, unknown>;
}

function toAction(row: ActionRow): PhaReportAction {
  if (!(PHA_REPORT_ACTION_KINDS as readonly string[]).includes(row.kind)) {
    throw new Error(`Unsupported stored report action kind: ${row.kind}`);
  }
  if (!(PHA_REPORT_ACTION_STATUSES as readonly string[]).includes(row.status)) {
    throw new Error(`Unsupported stored report action status: ${row.status}`);
  }
  return {
    id: Number(row.id),
    reviewId: Number(row.review_id),
    reportId: Number(row.report_id),
    reportRevision: Number(row.report_revision),
    kind: row.kind as PhaReportActionKind,
    title: row.title,
    rationale: row.rationale,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    status: row.status as PhaReportActionStatus,
    targetId: row.target_id === null ? null : Number(row.target_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function latestReviewRow(db: DatabaseSync, reportId: number): ReviewRow | undefined {
  return db.prepare(
    `SELECT id, report_id, report_revision, report_updated_at, interpretation, source, created_at, updated_at
     FROM pha_report_reviews WHERE report_id = ? ORDER BY id DESC LIMIT 1`,
  ).get(reportId) as ReviewRow | undefined;
}

function readReview(db: DatabaseSync, row: ReviewRow): PhaReportReview {
  const report = getPhaReport(db, Number(row.report_id));
  const actions = db.prepare(
    `SELECT id, review_id, report_id, report_revision, kind, title, rationale, payload, status,
            target_id, created_at, updated_at
     FROM pha_report_actions WHERE review_id = ? ORDER BY id`,
  ).all(Number(row.id)) as unknown as ActionRow[];
  return {
    id: Number(row.id),
    reportId: Number(row.report_id),
    reportRevision: Number(row.report_revision),
    reportUpdatedAt: row.report_updated_at,
    interpretation: row.interpretation,
    source: 'agent',
    stale:
      Number(row.report_revision) !== report.revision || row.report_updated_at !== report.updatedAt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    actions: actions.map(toAction),
  };
}

export function getPhaReportReview(db: DatabaseSync, reportId: number): PhaReportReview | null {
  const report = getPhaReport(db, reportId);
  const row = latestReviewRow(db, report.id);
  return row ? readReview(db, row) : null;
}

export function savePhaReportReview(
  db: DatabaseSync,
  input: SavePhaReportReviewInput,
): PhaReportReview {
  const reportId = requiredId(input.reportId, '报告 ID');
  const reportRevision = requiredId(input.reportRevision, '报告修订号');
  const report = getPhaReport(db, reportId);
  if (report.revision !== reportRevision) {
    throw new BusinessError(
      'report-review-stale',
      `报告已更新到修订 ${report.revision}，请重新读取后再生成解读。`,
      409,
    );
  }
  const interpretation = requiredText(
    input.interpretation,
    'AI 解读',
    PHA_REPORT_REVIEW_MAX_INTERPRETATION,
  );
  if (!Array.isArray(input.actions) || input.actions.length < 1 || input.actions.length > PHA_REPORT_REVIEW_MAX_ACTIONS) {
    throw new BusinessError('invalid-action-count', '每次必须保存 1–3 个下周行动草案。');
  }
  const actions = input.actions.map((action, index) => {
    if (action === null || typeof action !== 'object' || Array.isArray(action)) {
      throw new BusinessError('invalid-action', `第 ${index + 1} 个行动草案格式不正确。`);
    }
    if (!(PHA_REPORT_ACTION_KINDS as readonly string[]).includes(action.kind)) {
      throw new BusinessError('invalid-action-kind', '行动类型仅支持 goal 或 training_plan。');
    }
    const payload = requiredPayload(action.payload);
    const validated = action.kind === 'goal'
      ? validateGoalInput(db, payload)
      : validateTrainingPlanInput(payload);
    return {
      kind: action.kind,
      title: requiredText(action.title, `第 ${index + 1} 个行动标题`, 120),
      rationale: requiredText(action.rationale, `第 ${index + 1} 个行动依据`, 1000),
      payload: JSON.stringify(validated),
    };
  });
  const now = new Date(input.nowMs ?? Date.now()).toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    const inserted = db.prepare(
      `INSERT INTO pha_report_reviews
         (report_id, report_revision, report_updated_at, interpretation, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'agent', ?, ?)`,
    ).run(report.id, report.revision, report.updatedAt, interpretation, now, now);
    const reviewId = Number(inserted.lastInsertRowid);
    const insertAction = db.prepare(
      `INSERT INTO pha_report_actions
         (review_id, report_id, report_revision, kind, title, rationale, payload, status, target_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', NULL, ?, ?)`,
    );
    for (const action of actions) {
      insertAction.run(
        reviewId,
        report.id,
        report.revision,
        action.kind,
        action.title,
        action.rationale,
        action.payload,
        now,
        now,
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  const row = latestReviewRow(db, report.id);
  if (!row) throw new Error('The report review was written but could not be read back.');
  return readReview(db, row);
}

export function applyPhaReportAction(
  db: DatabaseSync,
  timezone: string,
  actionId: number,
): { review: PhaReportReview; action: PhaReportAction; target: { kind: PhaReportActionKind; id: number; title: string } } {
  const id = requiredId(actionId, '行动草案 ID');
  const row = db.prepare(
    `SELECT id, review_id, report_id, report_revision, kind, title, rationale, payload, status,
            target_id, created_at, updated_at
     FROM pha_report_actions WHERE id = ?`,
  ).get(id) as ActionRow | undefined;
  if (!row) throw new BusinessError('report-action-not-found', '行动草案不存在。', 404);
  const action = toAction(row);
  if (action.status !== 'draft') {
    throw new BusinessError('report-action-already-applied', '该行动草案已经转换，不能重复创建。', 409);
  }
  const report = getPhaReport(db, action.reportId);
  const latest = latestReviewRow(db, report.id);
  if (!latest || Number(latest.id) !== action.reviewId || action.reportRevision !== report.revision) {
    throw new BusinessError('report-action-stale', '报告或解读已更新，请基于最新解读重新审批。', 409);
  }

  let targetId: number | null = null;
  let targetTitle = action.title;
  try {
    if (action.kind === 'goal') {
      const goal = createGoal(db, timezone, action.payload, 'agent');
      targetId = goal.id;
      targetTitle = goal.title;
    } else {
      const plan = createTrainingPlan(db, action.payload, 'agent');
      targetId = plan.id;
      targetTitle = plan.title;
    }
    const updated = db.prepare(
      `UPDATE pha_report_actions SET status = 'approved', target_id = ?, updated_at = ?
       WHERE id = ? AND status = 'draft'`,
    ).run(targetId, new Date().toISOString(), action.id);
    if (Number(updated.changes) !== 1) {
      throw new BusinessError('report-action-already-applied', '该行动草案已经转换，不能重复创建。', 409);
    }
  } catch (error) {
    if (targetId !== null) {
      try {
        if (action.kind === 'goal') deleteGoal(db, targetId);
        else deleteTrainingPlan(db, targetId);
      } catch {
        // Preserve the original failure; the write gate still prevents silent conversion.
      }
    }
    throw error;
  }
  const latestRow = latestReviewRow(db, report.id);
  if (!latestRow) throw new Error('The report review disappeared after action conversion.');
  const review = readReview(db, latestRow);
  const applied = review.actions.find((item) => item.id === action.id);
  if (!applied) throw new Error('The converted action could not be read back.');
  return {
    review,
    action: applied,
    target: { kind: action.kind, id: targetId, title: targetTitle },
  };
}

export const PHA_REPORT_GOAL_COMPARATORS = GOAL_COMPARATORS;
export const PHA_REPORT_GOAL_PERIODS = GOAL_PERIODS;
