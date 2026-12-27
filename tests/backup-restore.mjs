import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, backup } from 'node:sqlite';
import { openDatabase } from '../lib/db.js';
import { resolveConfig } from '../lib/config.js';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workDir = path.join(pluginRoot, 'test-results', 'backup-restore');
const sourcePath = path.join(workDir, 'source.db');
const backupPath = path.join(workDir, 'backup.db');
const restoredPath = path.join(workDir, 'restored.db');
const resultPath = path.join(pluginRoot, 'test-results', 'backup-restore-result.json');
const startedAt = new Date().toISOString();
rmSync(workDir, { recursive: true, force: true });
mkdirSync(workDir, { recursive: true });

const source = openDatabase(resolveConfig({ dataDir: workDir, databasePath: sourcePath, timezone: 'UTC' }));
source.prepare(`INSERT INTO observations
  (concept_id, ts, value, granularity, source, superseded)
  VALUES ('steps', unixepoch('2026-12-01T12:00:00Z'), 6789, 'daily', 'manual', 0)`).run();
const marker = `backup-restore-${Date.now()}`;
source.prepare('INSERT INTO app_settings(key, value, updated_at) VALUES (?, ?, ?)').run('v10_restore_test', JSON.stringify(marker), new Date().toISOString());
await backup(source, backupPath);
source.prepare('DELETE FROM app_settings WHERE key = ?').run('v10_restore_test');
source.close();

const backupDb = new DatabaseSync(backupPath, { readOnly: true });
const backupIntegrity = backupDb.prepare('PRAGMA integrity_check').get().integrity_check;
const backupMarker = JSON.parse(backupDb.prepare("SELECT value FROM app_settings WHERE key='v10_restore_test'").get().value);
const backupSteps = Number(backupDb.prepare("SELECT value FROM observations WHERE concept_id='steps' AND source='manual'").get().value);
backupDb.close();
assert.equal(backupIntegrity, 'ok');
assert.equal(backupMarker, marker);
assert.equal(backupSteps, 6789);

copyFileSync(backupPath, restoredPath);
const restored = new DatabaseSync(restoredPath, { readOnly: true });
const restoredIntegrity = restored.prepare('PRAGMA integrity_check').get().integrity_check;
const restoredMarker = JSON.parse(restored.prepare("SELECT value FROM app_settings WHERE key='v10_restore_test'").get().value);
const restoredSteps = Number(restored.prepare("SELECT value FROM observations WHERE concept_id='steps' AND source='manual'").get().value);
const schemaVersion = Number(restored.prepare('PRAGMA user_version').get().user_version);
restored.close();
assert.equal(restoredIntegrity, 'ok');
assert.equal(restoredMarker, marker);
assert.equal(restoredSteps, 6789);
assert.equal(schemaVersion, 6);

const result = {
  schema: 'dsh-angelica-phms-backup-restore-v1',
  startedAt,
  finishedAt: new Date().toISOString(),
  passed: true,
  checks: {
    backupIntegrity,
    backupMarker: backupMarker === marker,
    backupSteps,
    restoredIntegrity,
    restoredMarker: restoredMarker === marker,
    restoredSteps,
    schemaVersion,
  },
};
writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
console.log('PASS SQLite 在线备份、完整性检查与恢复后数据一致性');
