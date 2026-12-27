import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resultPath = path.join(pluginRoot, 'test-results', 'package-result.json');
const npmCli = process.env.npm_execpath;
const command = npmCli ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
const args = [...(npmCli ? [npmCli] : []), 'pack', '--dry-run', '--json', '--ignore-scripts'];
const packed = spawnSync(command, args, {
  cwd: pluginRoot,
  encoding: 'utf8',
  shell: false,
  maxBuffer: 10 * 1024 * 1024,
});
assert.equal(packed.status, 0, packed.error?.stack || packed.stderr || packed.stdout);
const [manifest] = JSON.parse(packed.stdout);
assert.equal(manifest.name, 'dsh-angelica');
assert.equal(manifest.version, '1.0.2');
const files = manifest.files.map((file) => file.path);
for (const required of [
  'package.json', 'cordis.patch.yml', 'icon.svg', 'README.md', 'LICENSE',
  'lib/index.js', 'lib/client.js', 'lib/role-policy-plugin.js',
  'locale/en.json', 'locale/zh.json',
]) assert.ok(files.includes(required), `missing package file: ${required}`);
const forbidden = files.filter((file) =>
  /(^|\/)(node_modules|src|tests|test-results|\.git|\.dsh-home|\.m1)(\/|$)/i.test(file)
  || /\.(db|db-shm|db-wal|sqlite|sqlite3|log|tgz|zip|png|jpe?g)$/i.test(file)
  || /(^|\/)(\.env(?:\.|$)|\.credentials\.yaml$)/i.test(file)
  || /(?:token|secret|credential|cookie)/i.test(file));
assert.deepEqual(forbidden, [], `sensitive or development files in package: ${forbidden.join(', ')}`);
assert.ok(manifest.size < 2 * 1024 * 1024, `package too large: ${manifest.size}`);
assert.ok(manifest.unpackedSize < 4 * 1024 * 1024, `unpacked package too large: ${manifest.unpackedSize}`);
const result = {
  schema: 'dsh-angelica-phms-package-audit-v1',
  finishedAt: new Date().toISOString(),
  passed: true,
  name: manifest.name,
  displayName: 'DSH-Angelica-phms',
  version: manifest.version,
  filename: manifest.filename,
  fileCount: files.length,
  size: manifest.size,
  unpackedSize: manifest.unpackedSize,
  files,
  forbidden,
};
mkdirSync(path.dirname(resultPath), { recursive: true });
writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(`PASS 插件包内容审计：${files.length} 个文件，无数据库、凭据、测试数据或截图`);
