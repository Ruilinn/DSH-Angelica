import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PluginConfig, ResolvedConfig } from './types.js';

export const LEGACY_DEFAULT_DATA_DIR = 'G:/Intelligent Personal Health Management System/Angelica/data';
const LEGACY_DEFAULT_WATCH_DB =
  'G:/Intelligent Personal Health Management System/HiMe/data/watch/watch.db';
const DEFAULT_DOCKER_EXE = 'docker';
const DEFAULT_WATCH_CONTAINER = 'hime-watch-exporter';

export function getPortableDataDir(): string {
  if (process.platform === 'win32') {
    return path.join(
      nonEmpty(process.env.LOCALAPPDATA) ?? path.join(os.homedir(), 'AppData', 'Local'),
      'Angelica',
    );
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Angelica');
  }
  return path.join(
    nonEmpty(process.env.XDG_DATA_HOME) ?? path.join(os.homedir(), '.local', 'share'),
    'angelica',
  );
}

export function getDefaultDataDir(fileExists: (filePath: string) => boolean = existsSync): string {
  const portable = getPortableDataDir();
  const portableDatabase = path.join(portable, 'angelica.db');
  const legacyDatabase = path.join(LEGACY_DEFAULT_DATA_DIR, 'angelica.db');
  return !fileExists(portableDatabase) && fileExists(legacyDatabase)
    ? path.resolve(LEGACY_DEFAULT_DATA_DIR)
    : portable;
}

export function getDefaultWatchDbPath(dataDir: string): string {
  const normalized = path.resolve(dataDir);
  const legacy = path.resolve(LEGACY_DEFAULT_DATA_DIR);
  const isLegacy =
    process.platform === 'win32'
      ? normalized.toLowerCase() === legacy.toLowerCase()
      : normalized === legacy;
  return isLegacy
    ? path.resolve(LEGACY_DEFAULT_WATCH_DB)
    : path.join(os.homedir(), '.hime', 'data', 'watch', 'watch.db');
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function envValue(name: string): string | undefined {
  return nonEmpty(process.env[name]);
}

function envNumber(name: string): number | undefined {
  const value = envValue(name);
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizePollSeconds(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 30;
  return Math.max(5, Math.floor(value));
}

export function resolveConfig(input: PluginConfig = {}): ResolvedConfig {
  const dataDir = path.resolve(
    nonEmpty(input.dataDir) ?? envValue('ANGELICA_DATA_DIR') ?? getDefaultDataDir(),
  );
  const databasePath = path.resolve(
    nonEmpty(input.databasePath) ?? envValue('ANGELICA_DB_PATH') ?? path.join(dataDir, 'angelica.db'),
  );
  const filesDir = path.resolve(nonEmpty(input.filesDir) ?? path.join(dataDir, 'files'));
  const watchDbPath = path.resolve(
    nonEmpty(input.watchDbPath) ??
      envValue('HIME_WATCH_DB_PATH') ??
      getDefaultWatchDbPath(dataDir),
  );
  const timezone =
    nonEmpty(input.timezone) ??
    envValue('ANGELICA_TIMEZONE') ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    'Asia/Shanghai';
  const watchPollSeconds = normalizePollSeconds(
    typeof input.watchPollSeconds === 'number'
      ? input.watchPollSeconds
      : (envNumber('ANGELICA_WATCH_POLL_SECONDS') ?? 30),
  );
  const dockerExe =
    nonEmpty(input.dockerExe) ?? envValue('ANGELICA_DOCKER_EXE') ?? DEFAULT_DOCKER_EXE;
  const watchContainer =
    nonEmpty(input.watchContainer) ??
    envValue('ANGELICA_WATCH_CONTAINER') ??
    DEFAULT_WATCH_CONTAINER;

  return {
    dataDir,
    databasePath,
    filesDir,
    watchDbPath,
    timezone,
    watchPollSeconds,
    dockerExe,
    watchContainer,
  };
}
