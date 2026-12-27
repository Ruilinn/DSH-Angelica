import path from 'node:path';
import type { PluginConfig, ResolvedConfig } from './types.js';

export const DEFAULT_ROOT = 'G:/Intelligent Personal Health Management System';
const DEFAULT_DOCKER_EXE = 'G:/Docker/resources/bin/docker.exe';
const DEFAULT_WATCH_CONTAINER = 'hime-watch-exporter';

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
  const defaultDataDir = path.join(DEFAULT_ROOT, 'Angelica', 'data');
  const dataDir = path.resolve(
    nonEmpty(input.dataDir) ?? envValue('ANGELICA_DATA_DIR') ?? defaultDataDir,
  );
  const databasePath = path.resolve(
    nonEmpty(input.databasePath) ?? envValue('ANGELICA_DB_PATH') ?? path.join(dataDir, 'angelica.db'),
  );
  const filesDir = path.resolve(nonEmpty(input.filesDir) ?? path.join(dataDir, 'files'));
  const watchDbPath = path.resolve(
    nonEmpty(input.watchDbPath) ??
      envValue('HIME_WATCH_DB_PATH') ??
      path.join(DEFAULT_ROOT, 'HiMe', 'data', 'watch', 'watch.db'),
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
