#!/usr/bin/env node
/**
 * RFC-002 Health Trail -> Angelica migration CLI.
 *
 * Default mode is read-only dry-run: the target database is copied to a temp
 * directory with VACUUM INTO, upgraded and migrated there, and the real target
 * is never opened for writing. Pass --apply only after reviewing the report.
 */
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { resolveConfig } from '../lib/config.js';
import { getSetting, openDatabase, tableCounts } from '../lib/db.js';
import {
  migrateLegacyHealth,
  MigrationValidationError,
} from '../lib/business/migration.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, '..');
const angelicaRoot = path.resolve(pluginRoot, '..');
const projectRoot = path.resolve(angelicaRoot, '..');

function usage() {
  return `Usage: node scripts/migrate-legacy-health.mjs [options]

Default mode is a dry-run against a temporary copy of the target.
Options:
  --apply                       Commit changes to the target database (requires backup)
  --target <path>               Angelica database (default: ${path.join(angelicaRoot, 'data', 'angelica.db')})
  --source <path>               Health Trail database (default: ${path.join(projectRoot, 'Data', 'health.db')})
  --source-timezone <iana>      Timezone used to read legacy naive timestamps (default: Asia/Shanghai)
  --target-timezone <iana>      Fallback timezone if the target has no timezone setting
  --report <path>               JSON report path
  --backup-dir <path>           Directory for --apply backups (default: <target dir>/backups)
  --keep-temp                   Keep the dry-run temp directory
  --help                        Show this help

Without --apply this command never writes to the real target.`;
}

function parseArgs(argv) {
  const args = {
    apply: false,
    target: null,
    source: null,
    sourceTimezone: 'Asia/Shanghai',
    targetTimezone: null,
    report: null,
    backupDir: null,
    keepTemp: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`missing value for ${arg}`);
      }
      index += 1;
      return value;
    };
    switch (arg) {
      case '--apply':
        args.apply = true;
        break;
      case '--target':
        args.target = path.resolve(next());
        break;
      case '--source':
        args.source = path.resolve(next());
        break;
      case '--source-timezone':
        args.sourceTimezone = next();
        break;
      case '--target-timezone':
        args.targetTimezone = next();
        break;
      case '--report':
        args.report = path.resolve(next());
        break;
      case '--backup-dir':
        args.backupDir = path.resolve(next());
        break;
      case '--keep-temp':
        args.keepTemp = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`unknown option: ${arg}`);
    }
  }
  if (!args.target) {
    args.target = path.join(angelicaRoot, 'data', 'angelica.db');
  }
  if (!args.source) {
    args.source = path.join(projectRoot, 'Data', 'health.db');
  }
  return args;
}

function sqlLiteral(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

function timestampForFile() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function assertFile(label, filePath) {
  if (!existsSync(filePath)) throw new Error(`${label} not found: ${filePath}`);
  if (!statSync(filePath).isFile()) throw new Error(`${label} is not a file: ${filePath}`);
}

function vacuumCopy(sourcePath, targetPath) {
  const source = new DatabaseSync(sourcePath, { readOnly: true });
  try {
    mkdirSync(path.dirname(targetPath), { recursive: true });
    if (existsSync(targetPath)) {
      throw new Error(`refusing to overwrite existing file: ${targetPath}`);
    }
    source.exec(`VACUUM INTO ${sqlLiteral(targetPath)}`);
  } finally {
    source.close();
  }
}

function relativeLabel(filePath) {
  const relative = path.relative(projectRoot, filePath);
  if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
    return relative.replaceAll('\\', '/');
  }
  return filePath;
}

function printSummary(report) {
  console.log(`result: ${report.ok ? 'OK' : 'FAILED VALIDATION'}`);
  console.log(`metrics: ${report.metrics.sourceRows} legacy rows -> ${report.metrics.importedObservations} observations`);
  console.log(`foods: ${report.countsAfter.foods} (imported ${report.foods.imported})`);
  console.log(
    `diet: ${report.countsAfter.diet_entries} entries / ${report.countsAfter.diet_entry_items} items`,
  );
  console.log(
    `training: ${report.countsAfter.training_plans} plans / ${report.countsAfter.training_plan_items} items / ${report.countsAfter.workout_sessions} sessions`,
  );
  console.log(`batches: ${report.batches.filter((batch) => !batch.reused).length} created, ${report.batches.filter((batch) => batch.reused).length} reused`);
  console.log(`sources used: xiaomi ${report.metrics.bySource.xiaomi?.sourceRows ?? 0}, apple_watch ${report.metrics.bySource.apple_watch?.sourceRows ?? 0}, manual ${report.metrics.bySource.manual?.sourceRows ?? 0}`);
  console.log(
    `metrics dispositions: imported ${report.metrics.importedRows}, duplicate existing ${report.metrics.duplicateExisting}, duplicate same source ${report.metrics.duplicateSameSource}, unmapped ${report.metrics.unmappedRows}`,
  );
  console.log(`sessions: xiaomi ${report.sessions.importedXiaomi}, manual ${report.manualTraining.importedSessions}, duplicate ${report.sessions.duplicate}`);
  console.log(`observations: ${report.countsBefore.observations} -> ${report.countsAfter.observations} (+${report.countsAfter.observations - report.countsBefore.observations})`);
}

function writeReport(report, reportPath) {
  if (!reportPath) return;
  mkdirSync(path.dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return 0;
  }
  assertFile('target', args.target);
  assertFile('legacy source', args.source);

  const stamp = timestampForFile();
  const mode = args.apply ? 'apply' : 'dry-run';
  const reportPath =
    args.report ??
    path.join(
      path.dirname(args.target),
      'migration-reports',
      `health-trail-${mode}-${stamp}.json`,
    );

  let tempDir = null;
  let targetDb = null;
  let legacyDb = null;
  try {
    if (args.apply) {
      const backupDir = args.backupDir ?? path.join(path.dirname(args.target), 'backups');
      const backupPath = path.join(backupDir, `angelica-pre-migration-${stamp}.db`);
      console.log(`creating backup: ${backupPath}`);
      vacuumCopy(args.target, backupPath);
      console.log(`backup created: ${backupPath}`);
    } else {
      tempDir = mkdtempSync(path.join(tmpdir(), 'angelica-migration-'));
      const tempPath = path.join(tempDir, 'angelica.db');
      console.log(`dry-run: copying target to temporary location`);
      vacuumCopy(args.target, tempPath);
    }

    const targetToOpen = args.apply
      ? args.target
      : path.join(tempDir, 'angelica.db');
    const dataDir = path.dirname(targetToOpen);
    targetDb = openDatabase(
      resolveConfig({
        dataDir,
        databasePath: targetToOpen,
        filesDir: path.join(dataDir, 'files'),
        timezone: args.targetTimezone ?? process.env.ANGELICA_TIMEZONE ?? 'Asia/Shanghai',
      }),
    );
    const actualTargetTimezone =
      getSetting(targetDb, 'timezone')?.value ??
      args.targetTimezone ??
      process.env.ANGELICA_TIMEZONE ??
      'Asia/Shanghai';

    legacyDb = new DatabaseSync(args.source, { readOnly: true });
    const legacySha256 = sha256File(args.source);

    console.log(`target: ${args.target}`);
    console.log(`mode: ${mode}${args.apply ? ' (target WILL be modified)' : ' (real target unchanged)'}`);
    console.log(`legacy source: ${args.source}`);
    console.log(`timezones: source ${args.sourceTimezone}, target ${actualTargetTimezone}`);
    console.log(
      `pretarget counts (opened ${args.apply ? 'real' : 'temp'} target): observations ${tableCounts(targetDb).observations}`,
    );

    let report;
    try {
      report = migrateLegacyHealth(targetDb, legacyDb, {
        legacyDbLabel: relativeLabel(args.source),
        legacySha256,
        sourceTimezone: args.sourceTimezone,
        targetTimezone: actualTargetTimezone,
        requireValid: args.apply,
      });
    } catch (error) {
      if (error instanceof MigrationValidationError) {
        writeReport(error.report, reportPath);
        printSummary(error.report);
        console.error(`validation report: ${reportPath}`);
        return 1;
      }
      throw error;
    }

    writeReport(report, reportPath);
    printSummary(report);
    console.log(`validation checks: ${report.validations.filter((check) => check.ok).length}/${report.validations.length} passed`);
    for (const check of report.validations) {
      if (!check.ok) {
        console.error(`  FAILED ${check.name}: expected ${check.expected}, actual ${check.actual}`);
      }
    }
    console.log(`report: ${reportPath}`);
    if (tempDir) {
      if (args.keepTemp) console.log(`kept dry-run copy at: ${tempDir}`);
      else {
        targetDb.close();
        targetDb = null;
        rmSync(tempDir, { recursive: true, force: true });
        console.log('dry-run copy removed');
      }
    }
    if (args.apply) {
      console.log('migration committed to target');
    }
    return report.ok ? 0 : 1;
  } finally {
    if (legacyDb) legacyDb.close();
    if (targetDb) targetDb.close();
  }
}

let exitCode;
try {
  exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  exitCode = 1;
}
process.exitCode = exitCode;
