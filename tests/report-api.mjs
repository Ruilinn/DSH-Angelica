import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import { resolveConfig } from '../lib/config.js';
import { openDatabase, getSchemaVersion, SCHEMA_VERSION } from '../lib/db.js';
import { registerAngelicaTools } from '../lib/tools.js';
import { registerHealthCoachWriteGate } from '../lib/tool-gate.js';
import {
  ANGELICA_REPORT_READ_TOOLS,
  ANGELICA_REPORT_WRITE_TOOLS,
  isAngelicaReadOnlyTool,
} from '../lib/agent-roles.js';
import {
  deletePhaReport,
  generateWeeklyReport,
  getPhaReport,
} from '../lib/reports.js';
import {
  applyPhaReportAction,
  getPhaReportReview,
  savePhaReportReview,
} from '../lib/report-reviews.js';
import { createTrainingPlan, deleteTrainingPlan } from '../lib/business/training.js';
import { deleteGoal } from '../lib/business/goals.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const pluginRoot = dirname(scriptDir);
const fixturePath = process.env.ANGELICA_TEST_FIXTURE ? resolve(process.env.ANGELICA_TEST_FIXTURE) : null;
const dataDir = join(pluginRoot, 'test-results', 'report-api-data');
const dbPath = join(dataDir, 'angelica.db');
const resultPath = join(pluginRoot, 'test-results', 'report-api-result.json');
const weekStart = '2026-11-30';
const weekEnd = '2026-12-06';
const correlationWeekStart = '2026-12-14';
const correlationWeekEnd = '2026-12-20';
const checks = [];
const failures = [];
const details = { startedAt: new Date().toISOString(), fixturePath, dbPath, weekStart, weekEnd };
let db;
let registered;
let mainReportId = null;
let correlationReportId = null;
let fixturePlanId = null;
const fixtureWorkoutIds = [];
const fixtureObservationIds = [];
const createdTargetIds = { goals: [], trainingPlans: [] };

function formatError(error) {
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

async function check(name, fn) {
  try {
    const detail = await fn();
    checks.push({ name, ok: true, detail: detail ?? null });
    console.log(`PASS ${name}`);
  } catch (error) {
    failures.push({ name, error: formatError(error) });
    checks.push({ name, ok: false });
    console.error(`FAIL ${name}\n${formatError(error)}`);
  }
}

function count(table) {
  return Number(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n);
}

function businessSnapshot() {
  return Object.fromEntries([
    'concepts', 'observations', 'diet_entries', 'diet_entry_items',
    'training_plans', 'training_plan_items', 'workout_sessions', 'goals',
  ].map((table) => [table, count(table)]));
}

function expectBusinessError(code, status, fn) {
  let caught;
  try { fn(); } catch (error) { caught = error; }
  assert.ok(caught, `expected ${code}`);
  assert.equal(caught.code, code, formatError(caught));
  if (status !== undefined) assert.equal(caught.statusCode ?? caught.status, status);
  return caught;
}

function round(value, digits = 4) {
  if (value === null) return null;
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function independentMetric(conceptId, from, to) {
  const concept = db.prepare('SELECT id, agg FROM concepts WHERE id = ?').get(conceptId);
  assert.ok(concept, `unknown independent metric ${conceptId}`);
  const rows = db.prepare(`
    WITH source_days AS (
      SELECT DISTINCT date(o.ts, 'unixepoch') AS day, o.source,
             COALESCE(s.source_priority, 0) AS priority
      FROM observations o
      LEFT JOIN sources s ON s.id = o.source
      WHERE o.concept_id = ? AND o.superseded = 0 AND o.value IS NOT NULL
        AND o.ts >= unixepoch(?) AND o.ts < unixepoch(?, '+1 day')
    ), ranked_sources AS (
      SELECT day, source,
             ROW_NUMBER() OVER (PARTITION BY day ORDER BY priority DESC, source ASC) AS source_rank
      FROM source_days
    )
    SELECT date(o.ts, 'unixepoch') AS day, o.value, o.source
    FROM observations o
    JOIN ranked_sources r ON r.day = date(o.ts, 'unixepoch') AND r.source = o.source AND r.source_rank = 1
    WHERE o.concept_id = ? AND o.superseded = 0 AND o.value IS NOT NULL
      AND o.ts >= unixepoch(?) AND o.ts < unixepoch(?, '+1 day')
    ORDER BY day, o.ts, o.id
  `).all(conceptId, from, to, conceptId, from, to);
  const byDay = new Map();
  for (const row of rows) {
    if (!byDay.has(row.day)) byDay.set(row.day, []);
    byDay.get(row.day).push({ value: Number(row.value), source: row.source });
  }
  const points = [...byDay.entries()].map(([day, entries]) => {
    const values = entries.map((entry) => entry.value);
    const value = concept.agg === 'sum'
      ? values.reduce((sum, item) => sum + item, 0)
      : concept.agg === 'last'
        ? values[values.length - 1]
        : values.reduce((sum, item) => sum + item, 0) / values.length;
    return { day, value: round(value), source: entries[0].source, rows: entries.length };
  });
  const values = points.map((point) => point.value);
  const sourceMap = new Map();
  for (const point of points) sourceMap.set(point.source, (sourceMap.get(point.source) ?? 0) + 1);
  return {
    sampleCount: points.reduce((sum, point) => sum + point.rows, 0),
    observedDays: points.length,
    missingDays: 7 - points.length,
    sources: [...sourceMap.entries()].map(([source, days]) => ({ source, days })).sort((a, b) => a.source.localeCompare(b.source)),
    summary: values.length ? {
      mean: round(values.reduce((sum, value) => sum + value, 0) / values.length),
      median: round(median(values)),
      min: round(Math.min(...values)),
      max: round(Math.max(...values)),
    } : null,
  };
}

function assertCloseOrNull(actual, expected, label, tolerance = 0.00011) {
  if (actual === null || expected === null) {
    assert.equal(actual ?? null, expected ?? null, label);
    return;
  }
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} !== ${expected}`);
}

function assertMetricMatches(metric, expected) {
  assert.equal(metric.sampleCount, expected.sampleCount, `${metric.conceptId} sampleCount`);
  assert.equal(metric.observedDays, expected.observedDays, `${metric.conceptId} observedDays`);
  assert.equal(metric.missingDays, expected.missingDays, `${metric.conceptId} missingDays`);
  assert.deepEqual(metric.sources, expected.sources, `${metric.conceptId} sources`);
  for (const key of ['mean', 'median', 'min', 'max']) {
    assertCloseOrNull(metric.summary?.[key] ?? null, expected.summary?.[key] ?? null, `${metric.conceptId} ${key}`);
  }
}

function goalDraft(title = 'V1.0 隔离目标草案') {
  return {
    kind: 'goal', title, rationale: '仅用于隔离验收，不代表医疗建议。',
    payload: {
      title, metricRef: 'steps', comparator: 'gte', targetValue: 6000,
      period: 'week', startDay: '2026-12-28', endDay: '2027-01-03', notes: 'V1.0 isolated test',
    },
  };
}

function trainingDraft(title = 'V1.0 隔离训练草案') {
  return {
    kind: 'training_plan', title, rationale: '仅用于隔离验收，需用户逐项批准。',
    payload: {
      title, startDay: '2026-12-28', endDay: '2026-12-28', notes: 'V1.0 isolated test',
      items: [{ day: '2026-12-28', title: '轻松步行', plannedMinutes: 20, content: '按个人状态调整' }],
    },
  };
}

function toolReviewArgs(report, actions) {
  return {
    report_id: report.id,
    report_revision: report.revision,
    interpretation: '事实层来自服务器周报；以下为独立 AI 假设，相关不等于因果，样本有限，不构成诊断。',
    actions: actions.map((action) => action.kind === 'goal' ? {
      kind: 'goal', title: action.title, rationale: action.rationale,
      goal: {
        title: action.payload.title, metric_ref: action.payload.metricRef,
        comparator: action.payload.comparator, target_value: action.payload.targetValue,
        period: action.payload.period, start_day: action.payload.startDay,
        end_day: action.payload.endDay, notes: action.payload.notes,
      },
    } : {
      kind: 'training_plan', title: action.title, rationale: action.rationale,
      training_plan: {
        title: action.payload.title, start_day: action.payload.startDay,
        end_day: action.payload.endDay, notes: action.payload.notes,
        items: action.payload.items.map((item) => ({
          day: item.day, title: item.title, content: item.content,
          planned_minutes: item.plannedMinutes,
        })),
      },
    }),
  };
}

function seedDeterministicFixture() {
  const metrics = [
    ['sleep_asleep', 420], ['sleep_core', 240], ['sleep_deep', 80], ['sleep_rem', 100],
    ['sleep_awake', 20], ['steps', 6000], ['active_energy', 350],
    ['resting_heart_rate', 60], ['body_mass', 65], ['heart_rate_variability', 45],
  ];
  const insert = db.prepare(`INSERT INTO observations
    (concept_id, ts, value, granularity, source, superseded) VALUES (?, unixepoch(?, '+12 hours'), ?, 'daily', 'manual', 0)`);
  for (let day = 23; day <= 30; day += 1) {
    for (const [concept, base] of metrics) insert.run(concept, `2026-11-${day}`, base + day - 23);
  }
  for (let day = 1; day <= 6; day += 1) {
    for (const [concept, base] of metrics) insert.run(concept, `2026-12-0${day}`, base + day + 7);
  }
  const now = '2026-12-27T00:00:00.000Z';
  for (const day of ['2026-11-30', '2026-12-01', '2026-12-02']) {
    const entry = db.prepare(`INSERT INTO diet_entries (eaten_at, meal, source, created_at, updated_at)
      VALUES (unixepoch(?, '+8 hours'), 'breakfast', 'manual', ?, ?)`).run(day, now, now);
    db.prepare(`INSERT INTO diet_entry_items
      (entry_id, food_name, grams, energy_kcal, protein_g, fat_g, carb_g) VALUES (?, '测试燕麦餐', 300, 450, 20, 10, 60)`)
      .run(Number(entry.lastInsertRowid));
  }
}

let baseline;
try {
  if (fixturePath) assert.ok(existsSync(fixturePath), `missing isolated fixture ${fixturePath}`);
  rmSync(dataDir, { recursive: true, force: true });
  mkdirSync(dataDir, { recursive: true });
  if (fixturePath) copyFileSync(fixturePath, dbPath);
  const beforeMigration = new DatabaseSync(dbPath);
  details.schemaBeforeMigration = Number(beforeMigration.prepare('PRAGMA user_version').get().user_version);
  beforeMigration.close();

  const config = resolveConfig({ dataDir, databasePath: dbPath, timezone: 'UTC' });
  db = openDatabase(config);
  if (!fixturePath) seedDeterministicFixture();
  baseline = businessSnapshot();

  await check('schema v6 初始化／迁移与 25 个工具注册', async () => {
    assert.ok(fixturePath ? details.schemaBeforeMigration === 5 : details.schemaBeforeMigration === 0);
    assert.equal(SCHEMA_VERSION, 6);
    assert.equal(getSchemaVersion(db), 6);
    const columns = db.prepare('PRAGMA table_info(pha_reports)').all().map((row) => row.name);
    assert.ok(columns.includes('revision'));
    for (const table of ['pha_report_reviews', 'pha_report_actions']) assert.ok(count(table) >= 0);
    registered = new Map();
    const names = registerAngelicaTools({ tools: { register: (tool) => registered.set(tool.name, tool) } }, db, config, {
      search: async () => { throw new Error('web search disabled in isolated acceptance'); },
      fetch: async () => { throw new Error('web fetch disabled in isolated acceptance'); },
    });
    assert.equal(names.length, 25);
    assert.equal(registered.size, 25);
    assert.deepEqual(ANGELICA_REPORT_READ_TOOLS, ['angelica_list_reports', 'angelica_get_report']);
    assert.deepEqual(ANGELICA_REPORT_WRITE_TOOLS, [
      'angelica_generate_weekly_report', 'angelica_save_report_review', 'angelica_apply_report_action',
    ]);
    assert.equal(isAngelicaReadOnlyTool('angelica_save_report_review'), false);
    assert.equal(isAngelicaReadOnlyTool('angelica_apply_report_action'), false);
    details.toolNames = names;
  });

  await check('训练计划同日多训练不重复计数', async () => {
    const plan = createTrainingPlan(db, {
      title: 'V1.0 计数验收计划', startDay: weekStart, endDay: weekStart,
      items: [{ day: weekStart, title: '验收训练项', status: 'completed', plannedMinutes: 30 }],
    }, 'manual');
    fixturePlanId = plan.id;
    for (const [source, title] of [['manual', '第一次'], ['agent', '第二次']]) {
      const inserted = db.prepare(`INSERT INTO workout_sessions
        (performed_on, title, session_type, source, created_at, updated_at)
        VALUES (?, ?, 'strength', ?, '2026-12-27T00:00:00.000Z', '2026-12-27T00:00:00.000Z')`)
        .run(weekStart, `V1.0 ${title}`, source);
      fixtureWorkoutIds.push(Number(inserted.lastInsertRowid));
    }
    const generated = await registered.get('angelica_generate_weekly_report').execute({ week_start: weekStart });
    mainReportId = generated.report.id;
    assert.equal(generated.report.revision, 1);
    assert.equal(generated.report.content.schemaVersion, 3);
    const clue = generated.report.content.clues.find((item) => item.id === 'training-plan-alignment');
    assert.ok(clue, 'missing training alignment clue');
    const expected = db.prepare(`SELECT COUNT(*) AS planned,
      SUM(CASE WHEN i.status='completed' THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN i.status='skipped' THEN 1 ELSE 0 END) AS skipped,
      SUM(CASE WHEN EXISTS (SELECT 1 FROM workout_sessions w WHERE w.performed_on=i.day) THEN 1 ELSE 0 END) AS matched
      FROM training_plan_items i WHERE i.day >= ? AND i.day <= ?`).get(weekStart, weekEnd);
    assert.ok(clue.statement.includes(`本周有 ${Number(expected.planned)} 个计划项`));
    assert.ok(clue.statement.includes(`已标记完成 ${Number(expected.completed)}`));
    assert.ok(clue.statement.includes(`跳过 ${Number(expected.skipped)}`));
    assert.ok(clue.statement.includes(`其中 ${Number(expected.matched)} 个计划日期`));
    assert.ok(clue.statement.includes(`本周共 ${generated.report.content.training.sessionCount} 次训练`));
    assert.ok(Number(expected.planned) >= 1);
    assert.ok(generated.report.content.training.sessionCount >= 2);
    details.trainingAlignment = { clue, expected };
  });
  assert.ok(mainReportId, 'main report generation must succeed');

  await check('V3 附录与独立 SQL 统计口径一致', async () => {
    const report = getPhaReport(db, mainReportId);
    const appendix = report.content.appendix;
    assert.ok(appendix.metrics.length >= 8);
    assert.equal(report.content.coverage.appendixMetricsCount, appendix.metrics.length);
    const currentIds = db.prepare(`SELECT DISTINCT concept_id AS id FROM observations
      WHERE superseded=0 AND value IS NOT NULL AND ts >= unixepoch(?) AND ts < unixepoch(?, '+1 day')`)
      .all(weekStart, weekEnd).map((row) => row.id);
    for (const id of currentIds) assert.ok(appendix.metrics.some((metric) => metric.conceptId === id), `missing appendix metric ${id}`);
    let compared = 0;
    for (const metric of appendix.metrics) {
      if (metric.conceptId === 'sleep_deep_ratio') continue;
      const current = independentMetric(metric.conceptId, weekStart, weekEnd);
      assertMetricMatches(metric, current);
      const previous = independentMetric(metric.conceptId, '2026-11-23', '2026-11-29');
      assert.equal(metric.previousWeek.observedDays, previous.observedDays);
      assertCloseOrNull(metric.previousWeek.mean, previous.summary?.mean ?? null, `${metric.conceptId} previous mean`);
      const comparable = current.observedDays >= 7 && previous.observedDays >= 7
        && current.summary?.mean !== null && previous.summary?.mean !== null && previous.summary.mean !== 0;
      const expectedChange = comparable
        ? Math.round(((current.summary.mean - previous.summary.mean) / Math.abs(previous.summary.mean)) * 1000) / 10
        : null;
      assert.equal(metric.changePercent, expectedChange, `${metric.conceptId} changePercent`);
      compared += 1;
    }
    assert.ok(compared >= 8);
    details.appendixComparedMetrics = compared;
    details.appendixMetricCount = appendix.metrics.length;
  });

  await check('V1、V2、V3 历史内容均可读取', async () => {
    const original = getPhaReport(db, mainReportId).content;
    for (const version of [1, 2, 3]) {
      const content = structuredClone(original);
      content.schemaVersion = version;
      if (version === 1) {
        delete content.daily; delete content.diet; delete content.training;
        delete content.clues; delete content.appendix;
      } else if (version === 2) {
        delete content.clues; delete content.appendix;
      }
      db.prepare('UPDATE pha_reports SET content=? WHERE id=?').run(JSON.stringify(content), mainReportId);
      assert.equal(getPhaReport(db, mainReportId).content.schemaVersion, version);
    }
    db.prepare('UPDATE pha_reports SET content=? WHERE id=?').run(JSON.stringify(original), mainReportId);
  });

  await check('少于 7 个配对日不生成相关线索，第 7 天后才生成', async () => {
    const addPair = (day, index) => {
      for (const [concept, value] of [['sleep_asleep', 360 + index * 10], ['steps', 4000 + index * 500]]) {
        const inserted = db.prepare(`INSERT INTO observations
          (concept_id, ts, value, granularity, source, superseded)
          VALUES (?, unixepoch(?, '+12 hours'), ?, 'daily', 'manual', 0)`).run(concept, day, value);
        fixtureObservationIds.push(Number(inserted.lastInsertRowid));
      }
    };
    for (let index = 0; index < 6; index += 1) addPair(`2026-12-${14 + index}`, index);
    const six = generateWeeklyReport(db, config, { weekStart: correlationWeekStart, source: 'manual' });
    correlationReportId = six.report.id;
    assert.equal(six.report.content.clues.some((item) => item.category === 'same_day_correlation'), false);
    addPair(correlationWeekEnd, 6);
    const seven = generateWeeklyReport(db, config, { weekStart: correlationWeekStart, source: 'manual' });
    assert.equal(seven.report.id, correlationReportId);
    assert.equal(seven.report.revision, 2);
    const clue = seven.report.content.clues.find((item) => item.id === 'same-day-sleep_asleep-steps');
    assert.ok(clue, 'seven paired days should produce clue');
    assert.equal(clue.pairedDays, 7);
    assert.ok(clue.caution.includes('相关不等于因果'));
  });

  await check('0 条和 4 条行动被拒绝，1–3 条可独立保存且事实报告不变', async () => {
    const report = getPhaReport(db, mainReportId);
    const factualBefore = db.prepare('SELECT content FROM pha_reports WHERE id=?').get(mainReportId).content;
    const beforeReviews = count('pha_report_reviews');
    expectBusinessError('invalid-action-count', undefined, () => savePhaReportReview(db, {
      reportId: report.id, reportRevision: report.revision, interpretation: '隔离验收', actions: [],
    }));
    expectBusinessError('invalid-action-count', undefined, () => savePhaReportReview(db, {
      reportId: report.id, reportRevision: report.revision, interpretation: '隔离验收',
      actions: [goalDraft('A'), goalDraft('B'), goalDraft('C'), goalDraft('D')],
    }));
    assert.equal(count('pha_report_reviews'), beforeReviews);
    const goalsBefore = count('goals');
    const plansBefore = count('training_plans');
    const saved = await registered.get('angelica_save_report_review').execute(
      toolReviewArgs(report, [goalDraft(), trainingDraft()]),
    );
    assert.equal(saved.ok, true);
    assert.equal(saved.review.actions.length, 2);
    assert.equal(saved.review.stale, false);
    assert.equal(saved.review.reportRevision, report.revision);
    assert.equal(saved.review.source, 'agent');
    assert.equal(db.prepare('SELECT content FROM pha_reports WHERE id=?').get(mainReportId).content, factualBefore);
    assert.equal(count('goals'), goalsBefore);
    assert.equal(count('training_plans'), plansBefore);
    const read = await registered.get('angelica_get_report').execute({ id: mainReportId });
    assert.equal(read.review.id, saved.review.id);
    assert.equal(read.report.content.schemaVersion, 3);
    details.savedReviewId = saved.review.id;
  });

  await check('错误修订号与旧解读草案均拒绝写入', async () => {
    const report = getPhaReport(db, mainReportId);
    expectBusinessError('report-review-stale', 409, () => savePhaReportReview(db, {
      ...{ reportId: report.id, reportRevision: report.revision + 1, interpretation: '过期修订', actions: [goalDraft('错误修订')] },
    }));
    const first = savePhaReportReview(db, {
      reportId: report.id, reportRevision: report.revision, interpretation: '旧解读 A', actions: [goalDraft('旧解读草案')],
    });
    savePhaReportReview(db, {
      reportId: report.id, reportRevision: report.revision, interpretation: '最新解读 B', actions: [goalDraft('最新解读草案')],
    });
    const beforeGoals = count('goals');
    expectBusinessError('report-action-stale', 409, () => applyPhaReportAction(db, 'UTC', first.actions[0].id));
    assert.equal(count('goals'), beforeGoals);
  });

  await check('批准前不写业务表；逐项批准后仅创建对应目标或训练计划', async () => {
    const report = getPhaReport(db, mainReportId);
    const review = savePhaReportReview(db, {
      reportId: report.id, reportRevision: report.revision, interpretation: '逐项审批隔离验收',
      actions: [goalDraft('V1.0 批准目标'), trainingDraft('V1.0 批准训练')],
    });
    const before = { goals: count('goals'), plans: count('training_plans') };
    assert.ok(review.actions.every((action) => action.status === 'draft' && action.targetId === null));
    assert.deepEqual({ goals: count('goals'), plans: count('training_plans') }, before);
    const goalAction = review.actions.find((action) => action.kind === 'goal');
    const planAction = review.actions.find((action) => action.kind === 'training_plan');
    const goalResult = await registered.get('angelica_apply_report_action').execute({ action_id: goalAction.id });
    assert.equal(goalResult.action.status, 'approved');
    assert.equal(goalResult.target.kind, 'goal');
    assert.ok(goalResult.target.id > 0);
    createdTargetIds.goals.push(goalResult.target.id);
    assert.equal(count('goals'), before.goals + 1);
    assert.equal(count('training_plans'), before.plans);
    assert.equal(db.prepare('SELECT source FROM goals WHERE id=?').get(goalResult.target.id).source, 'agent');
    expectBusinessError('report-action-already-applied', 409, () => applyPhaReportAction(db, 'UTC', goalAction.id));
    assert.equal(count('goals'), before.goals + 1);
    const planResult = applyPhaReportAction(db, 'UTC', planAction.id);
    createdTargetIds.trainingPlans.push(planResult.target.id);
    assert.equal(planResult.target.kind, 'training_plan');
    assert.equal(count('goals'), before.goals + 1);
    assert.equal(count('training_plans'), before.plans + 1);
    assert.equal(db.prepare('SELECT source FROM training_plans WHERE id=?').get(planResult.target.id).source, 'agent');
    expectBusinessError('report-action-already-applied', 409, () => applyPhaReportAction(db, 'UTC', planAction.id));
    assert.equal(count('training_plans'), before.plans + 1);
  });

  await check('报告更新保留 ID、递增 revision，并将旧解读标记过期', async () => {
    const before = getPhaReport(db, mainReportId);
    const oldReview = savePhaReportReview(db, {
      reportId: before.id, reportRevision: before.revision, interpretation: '报告更新前的草案',
      actions: [goalDraft('报告更新前草案')],
    });
    assert.equal(oldReview.stale, false);
    const updated = generateWeeklyReport(db, config, { weekStart, source: 'manual' });
    assert.equal(updated.created, false);
    assert.equal(updated.report.id, before.id);
    assert.equal(updated.report.revision, before.revision + 1);
    const stale = getPhaReportReview(db, mainReportId);
    assert.equal(stale.stale, true);
    const beforeGoals = count('goals');
    expectBusinessError('report-action-stale', 409, () => applyPhaReportAction(db, 'UTC', stale.actions[0].id));
    assert.equal(count('goals'), beforeGoals);
    expectBusinessError('report-review-stale', 409, () => savePhaReportReview(db, {
      reportId: before.id, reportRevision: before.revision, interpretation: '旧修订不可覆盖', actions: [goalDraft('旧修订')],
    }));
    details.mainReportRevision = updated.report.revision;
  });

  await check('Host 审批门：专家拒绝、协调员询问、只读拒绝且拒绝路径不执行', async () => {
    let handler;
    const gateCtx = {
      on(event, callback) { assert.equal(event, 'tools/pre-execute'); handler = callback; return () => {}; },
      get(name) {
        if (name !== 'sessionProjections') return undefined;
        return { stateOf: (session, key) => key === 'agentPreset' ? session?.preset : undefined };
      },
    };
    let writesEnabled = true;
    const dispose = registerHealthCoachWriteGate(gateCtx, { timezone: 'UTC', writeToolsEnabled: () => writesEnabled });
    assert.equal(typeof dispose, 'function');
    const coordinator = { preset: 'angelica-health-coach' };
    const specialist = { preset: 'angelica-poria' };
    const other = { preset: 'standard' };
    let executions = 0;
    const next = async () => { executions += 1; return { kind: 'allow' }; };
    const gate = (name, session, args = {}) => handler({ name, arguments: args, agent: { session } }, next);
    for (const name of ANGELICA_REPORT_WRITE_TOOLS) {
      executions = 0;
      for (const session of [specialist, other, undefined]) {
        const denied = await gate(name, session, { action_id: 1 });
        assert.equal(denied.kind, 'deny');
      }
      assert.equal(executions, 0);
      const asked = await gate(name, coordinator, {
        report_id: mainReportId, report_revision: 1, interpretation: '审批摘要', action_id: 1,
        actions: [{ kind: 'goal', title: '审批草案' }],
      });
      assert.equal(asked.kind, 'ask');
      assert.equal(asked.reason, asked.displayReason);
      assert.ok(asked.reason.includes('只有你明确批准后'));
      assert.equal(executions, 0);
    }
    writesEnabled = false;
    for (const name of ['angelica_save_report_review', 'angelica_apply_report_action']) {
      const denied = await gate(name, coordinator, { action_id: 1 });
      assert.equal(denied.kind, 'deny');
      assert.ok(denied.reason.includes('只读模式'));
    }
    assert.equal(executions, 0);
    executions = 0;
    const read = await gate('angelica_get_report', coordinator, { id: mainReportId });
    assert.equal(read.kind, 'allow');
    assert.equal(executions, 1);
    dispose();
  });

  await check('删除报告级联清理解读和草案，不删除已批准业务记录', async () => {
    const goals = count('goals');
    const plans = count('training_plans');
    const observations = count('observations');
    assert.ok(count('pha_report_reviews') > 0 && count('pha_report_actions') > 0);
    deletePhaReport(db, mainReportId);
    assert.equal(count('pha_report_reviews'), 0);
    assert.equal(count('pha_report_actions'), 0);
    assert.equal(count('goals'), goals);
    assert.equal(count('training_plans'), plans);
    assert.equal(count('observations'), observations);
    mainReportId = null;
  });
} catch (error) {
  failures.push({ name: 'unexpected-fatal', error: formatError(error) });
  console.error(formatError(error));
} finally {
  if (db) {
    try {
      for (const id of createdTargetIds.goals) deleteGoal(db, id);
      for (const id of createdTargetIds.trainingPlans) deleteTrainingPlan(db, id);
      if (mainReportId !== null) deletePhaReport(db, mainReportId);
      if (correlationReportId !== null) deletePhaReport(db, correlationReportId);
      if (fixturePlanId !== null) deleteTrainingPlan(db, fixturePlanId);
      for (const id of fixtureWorkoutIds) db.prepare('DELETE FROM workout_sessions WHERE id=?').run(id);
      for (const id of fixtureObservationIds) db.prepare('DELETE FROM observations WHERE id=?').run(id);
      details.finalBusiness = businessSnapshot();
      details.baselineBusiness = baseline;
      details.cleanupRestored = baseline ? JSON.stringify(details.finalBusiness) === JSON.stringify(baseline) : false;
      if (!details.cleanupRestored) failures.push({ name: 'cleanup-restored', error: 'disposable database business counts differ from baseline' });
      db.close();
    } catch (error) {
      failures.push({ name: 'cleanup', error: formatError(error) });
      try { db.close(); } catch { /* already closed */ }
    }
  }
  const result = {
    schema: 'dsh-angelica-phms-v10-report-api-regression-v1',
    startedAt: details.startedAt ?? null,
    finishedAt: new Date().toISOString(),
    checks,
    details,
    failures,
    summary: {
      passed: failures.length === 0 && checks.every((entry) => entry.ok),
      checkCount: checks.length,
      passedCount: checks.filter((entry) => entry.ok).length,
      failureCount: failures.length,
    },
  };
  writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ resultPath, summary: result.summary }, null, 2));
  if (!result.summary.passed) process.exitCode = 1;
}
