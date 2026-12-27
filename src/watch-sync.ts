import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_ROOT } from './config.js';
import {
  getConcept,
  getSetting,
  insertObservation,
  nowIso,
  setSetting,
} from './db.js';
import type { ConceptRow } from './db.js';
import { FEATURE_SPEC_MAP, featureNote } from './features.js';
import type { ResolvedConfig } from './types.js';

const CURSOR_KEY = 'watch_sync_cursor';
const WATCH_SOURCE_ID = 'apple_watch';
const WATCH_TABLE = 'health_samples_eav';
const CONTAINER_WATCH_DIR = '/app/watch-data';
const DEFAULT_WATCH_DB = path.resolve(DEFAULT_ROOT, 'HiMe', 'data', 'watch', 'watch.db');

interface WatchRow {
  id: number;
  ts: number;
  f: string;
  v: number;
  updated_at: number;
}

interface ExistingObservation {
  id: number;
  value: number | null;
  unit_recorded: string | null;
  granularity: string;
}

export type WatchSnapshotMode = 'docker-cp' | 'host-copy';

export interface WatchSnapshot {
  path: string;
  mode: WatchSnapshotMode;
  cleanup: () => void;
}

export interface WatchSyncResult {
  skipped: boolean;
  reason?: string;
  snapshotMode?: WatchSnapshotMode;
  rowsRead: number;
  inserted: number;
  updated: number;
  unchanged: number;
  skippedRows: number;
  conceptsCreated: number;
  batchId: number | null;
  cursor: number | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function samePath(a: string, b: string): boolean {
  const normalize = (p: string): string => {
    const resolved = path.resolve(p);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  };
  return normalize(a) === normalize(b);
}

function readCursor(db: DatabaseSync): number | null {
  const stored = getSetting(db, CURSOR_KEY);
  if (!stored) return null;
  try {
    const parsed = JSON.parse(stored.value) as { updatedAt?: unknown };
    if (typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)) {
      return parsed.updatedAt;
    }
  } catch {
    // corrupt cursors are ignored; the next run scans from the beginning
  }
  return null;
}

function writeCursor(db: DatabaseSync, updatedAt: number): void {
  setSetting(db, CURSOR_KEY, JSON.stringify({ updatedAt }));
}

function readWatchRows(watchPath: string, cursor: number | null): WatchRow[] {
  const watch = new DatabaseSync(watchPath);
  try {
    const table = watch
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(WATCH_TABLE);
    if (!table) throw new Error(`HiMe watch table missing: ${WATCH_TABLE}`);

    const base = `SELECT id, ts, f, v, updated_at FROM ${WATCH_TABLE}`;
    const order = 'ORDER BY updated_at ASC, id ASC';
    const rows =
      cursor === null
        ? watch.prepare(`${base} ${order}`).all()
        : watch.prepare(`${base} WHERE updated_at >= ? ${order}`).all(cursor);
    return rows as unknown as WatchRow[];
  } finally {
    watch.close();
  }
}

/**
 * Copy the HiMe watch database into a private temporary directory so the
 * plugin never opens the live WAL database that the WatchExporter owns.
 *
 * When the configured path is the standard host path and the container is
 * running, use `docker cp` to obtain a consistent copy. Otherwise copy the
 * host file and its WAL/SHM siblings. Tests and custom paths use host copy.
 */
export function snapshotWatchDatabase(config: ResolvedConfig): WatchSnapshot | null {
  if (!existsSync(config.watchDbPath)) return null;

  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'angelica-watch-'));
  let mode: WatchSnapshotMode = 'host-copy';
  try {
    const containerWatch = samePath(config.watchDbPath, DEFAULT_WATCH_DB);
    if (containerWatch) {
      let running = false;
      try {
        const output = execFileSync(
          config.dockerExe,
          ['inspect', '-f', '{{.State.Running}}', config.watchContainer],
          {
            encoding: 'utf8',
            timeout: 5000,
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'ignore'],
          },
        );
        running = String(output).trim().toLowerCase() === 'true';
      } catch {
        // Docker is unavailable or the container does not exist; fall back.
        running = false;
      }
      if (running) {
        execFileSync(
          config.dockerExe,
          ['cp', `${config.watchContainer}:${CONTAINER_WATCH_DIR}/.`, tempDir],
          { timeout: 30000, windowsHide: true, stdio: 'ignore' },
        );
        mode = 'docker-cp';
      }
    }

    if (mode === 'host-copy') {
      const base = path.basename(config.watchDbPath);
      for (const suffix of ['', '-wal', '-shm']) {
        const source = `${config.watchDbPath}${suffix}`;
        if (existsSync(source)) {
          copyFileSync(source, path.join(tempDir, `${base}${suffix}`));
        }
      }
    }

    const snapshotPath = path.join(
      tempDir,
      mode === 'docker-cp' ? 'watch.db' : path.basename(config.watchDbPath),
    );
    if (!existsSync(snapshotPath)) {
      throw new Error(`watch.db snapshot missing: ${snapshotPath}`);
    }

    return {
      path: snapshotPath,
      mode,
      cleanup: () => {
        rmSync(tempDir, { recursive: true, force: true });
      },
    };
  } catch (error) {
    rmSync(tempDir, { recursive: true, force: true });
    throw new Error(`cannot snapshot HiMe watch.db: ${errorMessage(error)}`);
  }
}

export function syncWatchOnce(db: DatabaseSync, config: ResolvedConfig): WatchSyncResult {
  const base: WatchSyncResult = {
    skipped: true,
    rowsRead: 0,
    inserted: 0,
    updated: 0,
    unchanged: 0,
    skippedRows: 0,
    conceptsCreated: 0,
    batchId: null,
    cursor: null,
  };

  const cursorBefore = readCursor(db);
  const snapshot = snapshotWatchDatabase(config);
  if (!snapshot) {
    return { ...base, cursor: cursorBefore, reason: `watch.db not found: ${config.watchDbPath}` };
  }

  let rows: WatchRow[];
  try {
    rows = readWatchRows(snapshot.path, cursorBefore);
  } finally {
    snapshot.cleanup();
  }

  if (rows.length === 0) {
    return {
      ...base,
      skipped: false,
      snapshotMode: snapshot.mode,
      cursor: cursorBefore,
    };
  }

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;
  let skippedRows = 0;
  let conceptsCreated = 0;
  let batchId: number | null = null;
  let cursorAfter = cursorBefore;

  db.exec('BEGIN IMMEDIATE');
  try {
    const batchResult = db
      .prepare('INSERT INTO import_batches (source, started_at, meta) VALUES (?, ?, ?)')
      .run(WATCH_SOURCE_ID, nowIso(), JSON.stringify({ mode: snapshot.mode, cursorBefore }));
    batchId = Number(batchResult.lastInsertRowid);

    const selectObservation = db.prepare(
      `SELECT id, value, unit_recorded, granularity
       FROM observations
       WHERE concept_id = ? AND ts = ? AND source = ? AND superseded = 0
       LIMIT 1`,
    );
    const updateObservation = db.prepare(
      `UPDATE observations
       SET value = ?, unit_recorded = ?, granularity = ?, batch_id = ?, notes = ?, device = ?, context = ?, superseded = 0
       WHERE id = ?`,
    );
    const insertConcept = db.prepare(
      `INSERT OR IGNORE INTO concepts
         (id, name, domain, unit, value_kind, agg, ref_range, group_name, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    );

    const conceptCache = new Map<string, ConceptRow | null>();
    const getOrCreateConcept = (feature: string): ConceptRow | null => {
      const cached = conceptCache.get(feature);
      if (cached !== undefined) return cached;

      let concept = getConcept(db, feature);
      if (!concept) {
        const spec = FEATURE_SPEC_MAP.get(feature);
        const result = spec
          ? insertConcept.run(
              feature,
              spec.name,
              spec.domain,
              spec.unit,
              spec.valueKind,
              spec.agg,
              null,
              spec.group,
              `${featureNote(spec)}; auto-created by watch-sync`,
            )
          : insertConcept.run(
              feature,
              feature,
              'unknown',
              '',
              'continuous',
              'last',
              null,
              '未分类',
              `Unknown HiMe watch feature; automatically registered by watch-sync; pending review.`,
            );
        conceptsCreated += Number(result.changes);
        concept = getConcept(db, feature);
      }
      conceptCache.set(feature, concept ?? null);
      return concept ?? null;
    };

    for (const row of rows) {
      const feature = String(row.f ?? '').trim();
      const ts = Number(row.ts);
      const rawValue = Number(row.v);
      if (!feature || !Number.isFinite(ts) || !Number.isFinite(rawValue)) {
        skippedRows += 1;
        continue;
      }

      const spec = FEATURE_SPEC_MAP.get(feature);
      const concept = getOrCreateConcept(feature);
      if (!concept || concept.status === 'retired') {
        skippedRows += 1;
        continue;
      }

      const value = rawValue * (spec?.scale ?? 1);
      const eventLike =
        spec?.valueKind === 'event' ||
        spec?.valueKind === 'interval' ||
        feature.startsWith('workout_');
      const granularity = eventLike ? 'event' : 'hourly';
      const unitRecorded = spec?.unit ?? null;
      const notes = `HiMe watch row=${row.id}; raw=${rawValue}${
        spec?.sourceUnit ? ` ${spec.sourceUnit}` : ''
      }; updated_at=${row.updated_at}`;

      const existing = selectObservation.get(
        concept.id,
        ts,
        WATCH_SOURCE_ID,
      ) as unknown as ExistingObservation | undefined;
      if (existing) {
        const sameValue = existing.value !== null && Number(existing.value) === value;
        const sameUnit = (existing.unit_recorded ?? null) === unitRecorded;
        if (sameValue && sameUnit && existing.granularity === granularity) {
          unchanged += 1;
          continue;
        }
        updateObservation.run(
          value,
          unitRecorded,
          granularity,
          batchId,
          notes,
          'HiMe WatchExporter',
          'hime-watch',
          existing.id,
        );
        updated += 1;
      } else {
        insertObservation(db, {
          concept_id: concept.id,
          ts,
          value,
          unit_recorded: unitRecorded,
          granularity,
          source: WATCH_SOURCE_ID,
          device: 'HiMe WatchExporter',
          batch_id: batchId,
          context: 'hime-watch',
          notes,
        });
        inserted += 1;
      }
    }

    if (inserted + updated === 0) {
      db.prepare('DELETE FROM import_batches WHERE id = ?').run(batchId);
      batchId = null;
    } else {
      const meta = {
        mode: snapshot.mode,
        cursorBefore,
        rowsRead: rows.length,
        inserted,
        updated,
        unchanged,
        skippedRows,
        conceptsCreated,
        finishedAt: nowIso(),
      };
      db.prepare('UPDATE import_batches SET meta = ? WHERE id = ?').run(JSON.stringify(meta), batchId);
    }

    for (const row of rows) {
      const updatedAt = Number(row.updated_at);
      if (Number.isFinite(updatedAt) && (cursorAfter === null || updatedAt > cursorAfter)) {
        cursorAfter = updatedAt;
      }
    }
    if (cursorAfter !== null) writeCursor(db, cursorAfter);

    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure; the original error is more useful
    }
    throw error;
  }

  return {
    skipped: false,
    snapshotMode: snapshot.mode,
    rowsRead: rows.length,
    inserted,
    updated,
    unchanged,
    skippedRows,
    conceptsCreated,
    batchId,
    cursor: cursorAfter,
  };
}
