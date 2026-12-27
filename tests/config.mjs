import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getDefaultDataDir,
  getDefaultWatchDbPath,
  getPortableDataDir,
  LEGACY_DEFAULT_DATA_DIR,
  resolveConfig,
} from '../lib/config.js';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workDir = path.join(pluginRoot, 'test-results', 'config');
mkdirSync(workDir, { recursive: true });

const envNames = [
  'ANGELICA_DATA_DIR',
  'ANGELICA_DB_PATH',
  'HIME_WATCH_DB_PATH',
  'ANGELICA_DOCKER_EXE',
  'ANGELICA_WATCH_CONTAINER',
  'ANGELICA_WATCH_POLL_SECONDS',
  'LOCALAPPDATA',
  'XDG_DATA_HOME',
];
const savedEnv = new Map(envNames.map((name) => [name, process.env[name]]));

try {
  for (const name of envNames) delete process.env[name];
  const localAppData = path.join(workDir, 'LocalAppData');
  const xdgDataHome = path.join(workDir, 'xdg-data');
  if (process.platform === 'win32') process.env.LOCALAPPDATA = localAppData;
  if (process.platform !== 'win32' && process.platform !== 'darwin') {
    process.env.XDG_DATA_HOME = xdgDataHome;
  }

  const portable = getPortableDataDir();
  if (process.platform === 'win32') {
    assert.equal(portable, path.join(localAppData, 'Angelica'));
  } else if (process.platform === 'darwin') {
    assert.equal(portable, path.join(os.homedir(), 'Library', 'Application Support', 'Angelica'));
  } else {
    assert.equal(portable, path.join(xdgDataHome, 'angelica'));
  }

  const legacyDatabase = path.join(LEGACY_DEFAULT_DATA_DIR, 'angelica.db');
  const onlyLegacyExists = getDefaultDataDir(
    (filePath) => path.resolve(filePath) === path.resolve(legacyDatabase),
  );
  assert.equal(onlyLegacyExists, path.resolve(LEGACY_DEFAULT_DATA_DIR));
  assert.equal(getDefaultDataDir(() => false), portable);
  assert.equal(getDefaultDataDir(() => true), portable);

  const resolved = resolveConfig({ dataDir: portable, timezone: 'UTC' });
  assert.equal(resolved.dataDir, path.resolve(portable));
  assert.equal(resolved.databasePath, path.join(path.resolve(portable), 'angelica.db'));
  assert.equal(resolved.filesDir, path.join(path.resolve(portable), 'files'));
  assert.equal(resolved.watchDbPath, getDefaultWatchDbPath(portable));
  assert.equal(resolved.dockerExe, 'docker');
  assert.equal(resolved.watchContainer, 'hime-watch-exporter');
  assert.equal(resolved.watchPollSeconds, 30);
  assert.equal(
    resolved.watchDbPath,
    path.join(os.homedir(), '.hime', 'data', 'watch', 'watch.db'),
  );

  const result = {
    schema: 'dsh-angelica-phms-config-v1',
    passed: true,
    portableDataDir: portable,
    legacyFallback: onlyLegacyExists === path.resolve(LEGACY_DEFAULT_DATA_DIR),
    newInstallIgnoresLegacy: getDefaultDataDir(() => true) === portable,
    dockerFromPath: resolved.dockerExe === 'docker',
    watchDbPath: resolved.watchDbPath,
  };
  writeFileSync(
    path.join(workDir, 'config-result.json'),
    `${JSON.stringify(result, null, 2)}\n`,
  );
  console.log('PASS 可移植默认路径、旧数据兼容回退与 Docker PATH 配置');
} finally {
  for (const name of envNames) {
    const value = savedEnv.get(name);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}
