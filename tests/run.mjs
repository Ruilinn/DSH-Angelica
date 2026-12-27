import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
for (const script of ['config.mjs', 'report-api.mjs', 'backup-restore.mjs', 'package.mjs']) {
  const result = spawnSync(process.execPath, [path.join(scriptDir, script)], {
    cwd: path.resolve(scriptDir, '..'),
    stdio: 'inherit',
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('V1.0 core regression, backup/restore and package audit passed.');
