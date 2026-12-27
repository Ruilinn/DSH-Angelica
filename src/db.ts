import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BUSINESS_CONCEPTS } from './business/concepts.js';
import { FEATURE_SPECS, featureNote } from './features.js';
import { sourceExclusionWhere } from './source-filter.js';
import type { ResolvedConfig } from './types.js';

/** v6 adds report revisions, separate AI reviews and reviewable action drafts. */
export const SCHEMA_VERSION = 6;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS concepts (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  domain      TEXT NOT NULL,
  unit        TEXT NOT NULL,
  value_kind  TEXT NOT NULL,
  agg         TEXT NOT NULL,
  ref_range   TEXT,
  group_name  TEXT,
  status      TEXT NOT NULL DEFAULT 'pending',
  notes       TEXT
);

CREATE TABLE IF NOT EXISTS concept_aliases (
  alias      TEXT PRIMARY KEY,
  concept_id TEXT NOT NULL REFERENCES concepts(id),
  source     TEXT
);

CREATE TABLE IF NOT EXISTS sources (
  id              TEXT PRIMARY KEY,
  kind            TEXT NOT NULL,
  source_priority INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS import_batches (
  id         INTEGER PRIMARY KEY,
  source     TEXT NOT NULL REFERENCES sources(id),
  started_at TEXT NOT NULL,
  meta       TEXT
);

CREATE TABLE IF NOT EXISTS observations (
  id            INTEGER PRIMARY KEY,
  concept_id    TEXT NOT NULL REFERENCES concepts(id),
  ts            REAL NOT NULL,
  end_ts        REAL,
  value         REAL,
  value_text    TEXT,
  unit_recorded TEXT,
  granularity   TEXT NOT NULL,
  source        TEXT NOT NULL REFERENCES sources(id),
  device        TEXT,
  batch_id      INTEGER REFERENCES import_batches(id),
  context       TEXT,
  notes         TEXT,
  superseded    INTEGER NOT NULL DEFAULT 0,
  ref_type      TEXT,
  ref_id        INTEGER
);

CREATE INDEX IF NOT EXISTS idx_obs_concept_ts ON observations(concept_id, ts);
CREATE INDEX IF NOT EXISTS idx_obs_ts ON observations(ts);
CREATE UNIQUE INDEX IF NOT EXISTS idx_obs_apple_watch_active
  ON observations(concept_id, ts)
  WHERE source = 'apple_watch' AND superseded = 0;

CREATE TABLE IF NOT EXISTS daily_rollup (
  day        TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  value      REAL,
  n          INTEGER,
  source     TEXT,
  PRIMARY KEY (day, concept_id)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- RFC-002 business layer (schema v3). All tables are additive.

CREATE TABLE IF NOT EXISTS foods (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  alias         TEXT,
  brand         TEXT,
  category      TEXT,
  energy_kcal   REAL,
  protein_g     REAL,
  fat_g         REAL,
  carb_g        REAL,
  fiber_g       REAL,
  sugar_g       REAL,
  sodium_mg     REAL,
  serving_g     REAL,
  serving_desc  TEXT,
  source        TEXT,
  confidence    TEXT,
  notes         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_foods_name ON foods(name);
CREATE INDEX IF NOT EXISTS idx_foods_category ON foods(category);

CREATE TABLE IF NOT EXISTS diet_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  eaten_at    REAL NOT NULL,
  meal        TEXT NOT NULL,
  notes       TEXT,
  source      TEXT NOT NULL REFERENCES sources(id),
  batch_id    INTEGER REFERENCES import_batches(id),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_diet_entries_at ON diet_entries(eaten_at);

CREATE TABLE IF NOT EXISTS diet_entry_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id    INTEGER NOT NULL REFERENCES diet_entries(id) ON DELETE CASCADE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  food_id     INTEGER REFERENCES foods(id),
  food_name   TEXT NOT NULL,
  grams       REAL,
  energy_kcal REAL,
  protein_g   REAL,
  fat_g       REAL,
  carb_g      REAL,
  fiber_g     REAL,
  sodium_mg   REAL,
  notes       TEXT
);
CREATE INDEX IF NOT EXISTS idx_diet_items_entry ON diet_entry_items(entry_id);

CREATE TABLE IF NOT EXISTS training_plans (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  start_day    TEXT NOT NULL,
  end_day      TEXT NOT NULL,
  notes        TEXT,
  source       TEXT NOT NULL REFERENCES sources(id),
  batch_id     INTEGER REFERENCES import_batches(id),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_training_plans_range ON training_plans(start_day, end_day);

CREATE TABLE IF NOT EXISTS training_plan_items (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id         INTEGER NOT NULL REFERENCES training_plans(id) ON DELETE CASCADE,
  day             TEXT NOT NULL,
  title           TEXT NOT NULL,
  content         TEXT,
  planned_minutes REAL,
  status          TEXT NOT NULL DEFAULT 'planned',
  sort_order      INTEGER NOT NULL DEFAULT 0,
  notes           TEXT
);
CREATE INDEX IF NOT EXISTS idx_training_plan_items_plan ON training_plan_items(plan_id, day, sort_order);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  performed_on  TEXT NOT NULL,
  started_at    REAL,
  title         TEXT,
  session_type  TEXT,
  notes         TEXT,
  source        TEXT NOT NULL REFERENCES sources(id),
  batch_id      INTEGER REFERENCES import_batches(id),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_day ON workout_sessions(performed_on);

CREATE TABLE IF NOT EXISTS goals (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  title            TEXT NOT NULL,
  domain           TEXT NOT NULL,
  metric_ref       TEXT NOT NULL,
  comparator       TEXT NOT NULL,
  target_value     REAL NOT NULL,
  target_value_max REAL,
  unit             TEXT,
  period           TEXT NOT NULL,
  start_day        TEXT,
  end_day          TEXT,
  status           TEXT NOT NULL DEFAULT 'active',
  source           TEXT NOT NULL REFERENCES sources(id),
  batch_id         INTEGER REFERENCES import_batches(id),
  notes            TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_status ON goals(status);

CREATE TABLE IF NOT EXISTS legacy_links (
  legacy_source   TEXT NOT NULL,
  legacy_table    TEXT NOT NULL,
  legacy_key      TEXT NOT NULL,
  entity_type     TEXT NOT NULL,
  entity_id       INTEGER NOT NULL,
  import_batch_id INTEGER REFERENCES import_batches(id),
  created_at      TEXT NOT NULL,
  PRIMARY KEY (legacy_source, legacy_table, legacy_key),
  UNIQUE (entity_type, entity_id)
);

-- M4 PHA (schema v4): controlled reference sources, citations and lightweight memory.

CREATE TABLE IF NOT EXISTS reference_sources (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  organization TEXT NOT NULL,
  source_type  TEXT NOT NULL,
  scope        TEXT NOT NULL,
  url          TEXT NOT NULL UNIQUE,
  description  TEXT,
  edition      TEXT,
  origin       TEXT NOT NULL DEFAULT 'manual',
  enabled      INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reference_sources_enabled ON reference_sources(enabled);

CREATE TABLE IF NOT EXISTS reference_citations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id    INTEGER REFERENCES reference_sources(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  organization TEXT NOT NULL,
  source_type  TEXT NOT NULL,
  origin       TEXT NOT NULL,
  url          TEXT NOT NULL,
  accessed_at  TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reference_citations_url ON reference_citations(url);

CREATE TABLE IF NOT EXISTS agent_memory (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  category   TEXT NOT NULL,
  summary    TEXT NOT NULL,
  details    TEXT,
  source     TEXT NOT NULL DEFAULT 'agent',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_memory_expires ON agent_memory(expires_at);

-- PHA report library (schema v5): one regenerable snapshot per report period.

CREATE TABLE IF NOT EXISTS pha_reports (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end   TEXT NOT NULL,
  timezone     TEXT NOT NULL,
  content      TEXT NOT NULL,
  source       TEXT NOT NULL,
  revision     INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  UNIQUE (kind, period_start, period_end)
);
CREATE INDEX IF NOT EXISTS idx_pha_reports_period
  ON pha_reports(kind, period_end DESC, id DESC);

-- PHA review loop (schema v6). AI text never overwrites the factual snapshot.
CREATE TABLE IF NOT EXISTS pha_report_reviews (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id         INTEGER NOT NULL REFERENCES pha_reports(id) ON DELETE CASCADE,
  report_revision   INTEGER NOT NULL,
  report_updated_at TEXT NOT NULL,
  interpretation    TEXT NOT NULL,
  source            TEXT NOT NULL DEFAULT 'agent',
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pha_report_reviews_report
  ON pha_report_reviews(report_id, id DESC);

CREATE TABLE IF NOT EXISTS pha_report_actions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  review_id       INTEGER NOT NULL REFERENCES pha_report_reviews(id) ON DELETE CASCADE,
  report_id       INTEGER NOT NULL REFERENCES pha_reports(id) ON DELETE CASCADE,
  report_revision INTEGER NOT NULL,
  kind            TEXT NOT NULL,
  title           TEXT NOT NULL,
  rationale       TEXT NOT NULL,
  payload         TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'draft',
  target_id       INTEGER,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pha_report_actions_review
  ON pha_report_actions(review_id, id);
`;

const COUNTED_TABLES = [
  'concepts',
  'concept_aliases',
  'sources',
  'import_batches',
  'observations',
  'daily_rollup',
  'app_settings',
  'foods',
  'diet_entries',
  'diet_entry_items',
  'training_plans',
  'training_plan_items',
  'workout_sessions',
  'goals',
  'legacy_links',
] as const;

export type TableCounts = Record<(typeof COUNTED_TABLES)[number], number>;

export interface ConceptRow {
  id: string;
  name: string;
  domain: string;
  unit: string;
  value_kind: string;
  agg: string;
  ref_range: string | null;
  group_name: string | null;
  status: string;
  notes: string | null;
}

export interface SourceRow {
  id: string;
  kind: string;
  source_priority: number;
}

export interface ObservationRow {
  id: number;
  concept_id: string;
  ts: number;
  end_ts: number | null;
  value: number | null;
  value_text: string | null;
  unit_recorded: string | null;
  granularity: string;
  source: string;
  device: string | null;
  batch_id: number | null;
  context: string | null;
  notes: string | null;
  superseded: number;
  ref_type: string | null;
  ref_id: number | null;
}

export interface ObservationViewRow extends ObservationRow {
  concept_name: string | null;
  concept_unit: string | null;
}

export interface SettingRow {
  key: string;
  value: string;
  updated_at: string;
}

export interface NewConcept {
  id: string;
  name: string;
  domain: string;
  unit: string;
  value_kind: string;
  agg: string;
  ref_range?: string | null;
  group_name?: string | null;
  notes?: string | null;
}

export interface NewObservation {
  concept_id: string;
  ts: number;
  end_ts?: number | null;
  value?: number | null;
  value_text?: string | null;
  unit_recorded?: string | null;
  granularity: string;
  source: string;
  device?: string | null;
  batch_id?: number | null;
  context?: string | null;
  notes?: string | null;
  ref_type?: string | null;
  ref_id?: number | null;
}

export function nowIso(): string {
  return new Date().toISOString();
}

function readUserVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined;
  return Number(row?.user_version ?? 0);
}

function seedSources(db: DatabaseSync): void {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO sources (id, kind, source_priority) VALUES (?, ?, ?)',
  );
  const sources: Array<[string, string, number]> = [
    ['manual', 'manual', 300],
    ['apple_watch', 'device', 200],
    ['agent', 'agent', 150],
    ['xiaomi', 'device', 100],
    ['import_csv', 'file', 50],
  ];
  for (const [id, kind, priority] of sources) insert.run(id, kind, priority);
}

const BUILTIN_REFERENCE_SOURCES: Array<{
  title: string;
  organization: string;
  sourceType: string;
  scope: string;
  url: string;
  description: string;
}> = [
  {
    title: '世界卫生组织（WHO）中文',
    organization: '世界卫生组织',
    sourceType: 'international_organization',
    scope: 'site',
    url: 'https://www.who.int/zh/',
    description: '世界卫生组织官方中文健康主题与事实清单。',
  },
  {
    title: '中国营养学会',
    organization: '中国营养学会',
    sourceType: 'professional_society',
    scope: 'site',
    url: 'https://www.cnsoc.org/',
    description: '中国营养学会官网，含膳食指南与营养科普。',
  },
  {
    title: '默沙东诊疗手册（中文）',
    organization: '默沙东',
    sourceType: 'medical_reference',
    scope: 'site',
    url: 'https://www.msdmanuals.cn/',
    description: '专业医学参考手册的中文页面；引用时指向具体条目。',
  },
  {
    title: 'MedlinePlus',
    organization: '美国国家医学图书馆',
    sourceType: 'government',
    scope: 'site',
    url: 'https://medlineplus.gov/',
    description: '美国国家医学图书馆面向公众的健康信息。',
  },
  {
    title: 'NHS Health A-Z',
    organization: '英国国家医疗服务体系',
    sourceType: 'government',
    scope: 'site',
    url: 'https://www.nhs.uk/conditions/',
    description: 'NHS 健康状况与症状科普页面。',
  },
];

function seedReferenceSources(db: DatabaseSync): void {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO reference_sources
       (title, organization, source_type, scope, url, description, edition, origin, enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, 'builtin', 1, ?, ?)`,
  );
  const timestamp = nowIso();
  for (const source of BUILTIN_REFERENCE_SOURCES) {
    insert.run(
      source.title,
      source.organization,
      source.sourceType,
      source.scope,
      source.url,
      source.description,
      timestamp,
      timestamp,
    );
  }
}

export function seedFeatureCatalog(db: DatabaseSync): number {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO concepts
       (id, name, domain, unit, value_kind, agg, ref_range, group_name, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 'active', ?)`,
  );
  const select = db.prepare(
    `SELECT id, name, domain, unit, value_kind, agg, group_name, status, notes
     FROM concepts WHERE id = ?`,
  );
  const update = db.prepare(
    `UPDATE concepts
     SET name = ?, domain = ?, unit = ?, value_kind = ?, agg = ?, group_name = ?, notes = ?
     WHERE id = ?`,
  );
  let inserted = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const spec of FEATURE_SPECS) {
      const result = insert.run(
        spec.feature,
        spec.name,
        spec.domain,
        spec.unit,
        spec.valueKind,
        spec.agg,
        spec.group,
        featureNote(spec),
      );
      const insertedNow = Number(result.changes);
      inserted += insertedNow;
      if (insertedNow === 0) {
        const existing = select.get(spec.feature) as
          | {
              id: string;
              name: string;
              domain: string;
              unit: string;
              value_kind: string;
              agg: string;
              group_name: string | null;
              status: string;
              notes: string | null;
            }
          | undefined;
        const expectedNotes = featureNote(spec);
        const isCatalogRow =
          existing !== undefined && (existing.notes ?? '').startsWith('HiMe feature=');
        const differs =
          existing !== undefined &&
          (existing.name !== spec.name ||
            existing.domain !== spec.domain ||
            existing.unit !== spec.unit ||
            existing.value_kind !== spec.valueKind ||
            existing.agg !== spec.agg ||
            (existing.group_name ?? null) !== (spec.group ?? null) ||
            (existing.notes ?? null) !== expectedNotes);
        if (isCatalogRow && existing.status !== 'retired' && differs) {
          update.run(
            spec.name,
            spec.domain,
            spec.unit,
            spec.valueKind,
            spec.agg,
            spec.group ?? null,
            expectedNotes,
            spec.feature,
          );
        }
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure; the original error is more useful
    }
    throw error;
  }
  return inserted;
}

/** Insert RFC-002 business concepts that do not exist yet. Retired/edited rows are left alone. */
export function seedBusinessCatalog(db: DatabaseSync): number {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO concepts
       (id, name, domain, unit, value_kind, agg, ref_range, group_name, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 'active', ?)`,
  );
  let inserted = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const concept of BUSINESS_CONCEPTS) {
      const result = insert.run(
        concept.id,
        concept.name,
        concept.domain,
        concept.unit,
        concept.value_kind,
        concept.agg,
        concept.group_name ?? null,
        concept.notes ?? null,
      );
      inserted += Number(result.changes);
    }
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure; the original error is more useful
    }
    throw error;
  }
  return inserted;
}

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name?: string }>;
  return rows.some((row) => row.name === column);
}

function ensureReportRevisionColumn(db: DatabaseSync): void {
  if (!hasColumn(db, 'pha_reports', 'revision')) {
    db.exec('ALTER TABLE pha_reports ADD COLUMN revision INTEGER NOT NULL DEFAULT 1');
  }
}

/** v2 → v3: existing databases need the observation link columns added in place. */
function ensureObservationReferenceColumns(db: DatabaseSync): void {
  if (!hasColumn(db, 'observations', 'ref_type')) {
    db.exec('ALTER TABLE observations ADD COLUMN ref_type TEXT');
  }
  if (!hasColumn(db, 'observations', 'ref_id')) {
    db.exec('ALTER TABLE observations ADD COLUMN ref_id INTEGER');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_obs_ref ON observations(ref_type, ref_id)');
}

function migrate(db: DatabaseSync, timezone: string): void {
  const current = readUserVersion(db);
  if (current > SCHEMA_VERSION) {
    throw new Error(
      `Angelica database schema v${current} is newer than plugin schema v${SCHEMA_VERSION}; update the plugin.`,
    );
  }
  if (current < SCHEMA_VERSION) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(SCHEMA_SQL);
      ensureObservationReferenceColumns(db);
      ensureReportRevisionColumn(db);
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
      db.exec('COMMIT');
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure; the original error is more useful
      }
      throw error;
    }
  } else {
    // Repair interrupted additive upgrades without rewriting business records.
    ensureObservationReferenceColumns(db);
    ensureReportRevisionColumn(db);
    db.exec(SCHEMA_SQL);
  }
  seedSources(db);
  seedReferenceSources(db);
  db.prepare(
    'INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)',
  ).run('timezone', timezone, nowIso());
  seedFeatureCatalog(db);
  seedBusinessCatalog(db);
}

export function openDatabase(config: ResolvedConfig): DatabaseSync {
  mkdirSync(config.dataDir, { recursive: true });
  mkdirSync(path.dirname(config.databasePath), { recursive: true });
  mkdirSync(config.filesDir, { recursive: true });

  const db = new DatabaseSync(config.databasePath);
  try {
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('PRAGMA busy_timeout = 5000');
    migrate(db, config.timezone);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

export function getSchemaVersion(db: DatabaseSync): number {
  return readUserVersion(db);
}

export function tableCounts(db: DatabaseSync): TableCounts {
  const result = {} as TableCounts;
  for (const table of COUNTED_TABLES) {
    const row = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as
      | { n?: number | bigint }
      | undefined;
    result[table] = Number(row?.n ?? 0);
  }
  return result;
}

export function listSources(db: DatabaseSync): SourceRow[] {
  return db
    .prepare('SELECT id, kind, source_priority FROM sources ORDER BY source_priority DESC, id')
    .all() as unknown as SourceRow[];
}

export function hasSource(db: DatabaseSync, id: string): boolean {
  const row = db.prepare('SELECT id FROM sources WHERE id = ?').get(id);
  return row !== undefined;
}

export function listConcepts(
  db: DatabaseSync,
  filters: { query?: string; domain?: string; status?: string; limit?: number } = {},
): ConceptRow[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.query) {
    conditions.push('(id LIKE ? OR name LIKE ? OR COALESCE(notes, \'\') LIKE ?)');
    const like = `%${filters.query}%`;
    params.push(like, like, like);
  }
  if (filters.domain) {
    conditions.push('domain = ?');
    params.push(filters.domain);
  }
  if (filters.status) {
    conditions.push('status = ?');
    params.push(filters.status);
  }

  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 200);
  params.push(limit);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT id, name, domain, unit, value_kind, agg, ref_range, group_name, status, notes
       FROM concepts ${where}
       ORDER BY status = 'pending' DESC, name COLLATE NOCASE
       LIMIT ?`,
    )
    .all(...params) as unknown as ConceptRow[];
}

export function getConcept(db: DatabaseSync, id: string): ConceptRow | undefined {
  return db
    .prepare(
      `SELECT id, name, domain, unit, value_kind, agg, ref_range, group_name, status, notes
       FROM concepts WHERE id = ?`,
    )
    .get(id) as unknown as ConceptRow | undefined;
}

export function createConcept(
  db: DatabaseSync,
  input: NewConcept,
  aliases: string[] = [],
): ConceptRow {
  if (getConcept(db, input.id)) {
    throw new Error(`concept already exists: ${input.id}`);
  }
  for (const alias of aliases) {
    const row = db.prepare('SELECT concept_id FROM concept_aliases WHERE alias = ?').get(alias);
    if (row) throw new Error(`alias already exists: ${alias}`);
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `INSERT INTO concepts
         (id, name, domain, unit, value_kind, agg, ref_range, group_name, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    ).run(
      input.id,
      input.name,
      input.domain,
      input.unit,
      input.value_kind,
      input.agg,
      input.ref_range ?? null,
      input.group_name ?? null,
      input.notes ?? null,
    );
    const insertAlias = db.prepare(
      'INSERT INTO concept_aliases (alias, concept_id, source) VALUES (?, ?, ?)',
    );
    for (const alias of aliases) insertAlias.run(alias, input.id, 'manual');
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw error;
  }

  const created = getConcept(db, input.id);
  if (!created) throw new Error(`failed to read back concept: ${input.id}`);
  return created;
}

export function reviewConcept(
  db: DatabaseSync,
  id: string,
  status: string,
  notes?: string,
): ConceptRow {
  const current = getConcept(db, id);
  if (!current) throw new Error(`unknown concept: ${id}`);
  if (notes === undefined) {
    db.prepare('UPDATE concepts SET status = ? WHERE id = ?').run(status, id);
  } else {
    db.prepare('UPDATE concepts SET status = ?, notes = ? WHERE id = ?').run(status, notes, id);
  }
  const updated = getConcept(db, id);
  if (!updated) throw new Error(`failed to read back concept: ${id}`);
  return updated;
}

export function insertObservation(
  db: DatabaseSync,
  input: NewObservation,
): { id: number; row: ObservationRow } {
  const result = db
    .prepare(
      `INSERT INTO observations
         (concept_id, ts, end_ts, value, value_text, unit_recorded, granularity, source, device, batch_id, context, notes, ref_type, ref_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.concept_id,
      input.ts,
      input.end_ts ?? null,
      input.value ?? null,
      input.value_text ?? null,
      input.unit_recorded ?? null,
      input.granularity,
      input.source,
      input.device ?? null,
      input.batch_id ?? null,
      input.context ?? null,
      input.notes ?? null,
      input.ref_type ?? null,
      input.ref_id ?? null,
    );
  const id = Number(result.lastInsertRowid);
  const row = db
    .prepare('SELECT * FROM observations WHERE id = ?')
    .get(id) as unknown as ObservationRow;
  return { id, row };
}

export function listObservations(
  db: DatabaseSync,
  filters: {
    concept_id?: string;
    source?: string;
    granularity?: string;
    start?: number;
    end?: number;
    include_superseded?: boolean;
    excludeSources?: readonly string[];
    limit?: number;
  } = {},
): ObservationViewRow[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.concept_id) {
    conditions.push('o.concept_id = ?');
    params.push(filters.concept_id);
  }
  if (filters.source) {
    conditions.push('o.source = ?');
    params.push(filters.source);
  }
  const excluded = sourceExclusionWhere('o.source', filters.excludeSources);
  if (excluded.sql) {
    conditions.push(excluded.sql);
    params.push(...excluded.params);
  }
  if (filters.granularity) {
    conditions.push('o.granularity = ?');
    params.push(filters.granularity);
  }
  if (filters.start !== undefined) {
    conditions.push('o.ts >= ?');
    params.push(filters.start);
  }
  if (filters.end !== undefined) {
    conditions.push('o.ts <= ?');
    params.push(filters.end);
  }
  if (!filters.include_superseded) conditions.push('o.superseded = 0');

  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 500);
  params.push(limit);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT o.*, c.name AS concept_name, c.unit AS concept_unit
       FROM observations o
       LEFT JOIN concepts c ON c.id = o.concept_id
       ${where}
       ORDER BY o.ts DESC, o.id DESC
       LIMIT ?`,
    )
    .all(...params) as unknown as ObservationViewRow[];
}

export function listSettings(db: DatabaseSync): SettingRow[] {
  return db
    .prepare('SELECT key, value, updated_at FROM app_settings ORDER BY key')
    .all() as unknown as SettingRow[];
}

export function getSetting(db: DatabaseSync, key: string): SettingRow | undefined {
  return db
    .prepare('SELECT key, value, updated_at FROM app_settings WHERE key = ?')
    .get(key) as unknown as SettingRow | undefined;
}

export function setSetting(db: DatabaseSync, key: string, value: string): SettingRow {
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, value, nowIso());
  const row = getSetting(db, key);
  if (!row) throw new Error(`failed to read back setting: ${key}`);
  return row;
}

export function deleteSetting(db: DatabaseSync, key: string): boolean {
  const result = db.prepare('DELETE FROM app_settings WHERE key = ?').run(key);
  return Number(result.changes) > 0;
}
