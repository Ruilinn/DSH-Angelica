import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const pluginRoot = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const angelicaRoot = path.resolve(pluginRoot, '..');
const dshCli =
  process.env.ANGELICA_DSH_CLI ??
  'G:\\Tools\\DeepSeek Harness\\deepseek\\resources\\runtime\\cli\\bin\\dsh.cmd';
const args = process.argv.slice(2);
const hasOption = (name) => args.some((arg) => arg === name || arg.startsWith(`${name}=`));
const forwarded = [];

for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (arg === '--host') {
    const host = args[index + 1];
    if (!host) throw new Error('--host requires a value');
    forwarded.push('--host', host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host);
    index += 1;
    continue;
  }
  if (arg.startsWith('--host=')) {
    const host = arg.slice('--host='.length);
    forwarded.push('--host', host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host);
    continue;
  }
  forwarded.push(arg);
}

if (!hasOption('--host')) forwarded.push('--host', '127.0.0.1');
if (!hasOption('--port')) forwarded.push('--port', '7100');
if (!hasOption('--no-open')) forwarded.push('--no-open');

const env = { ...process.env };
env.DSH_HOME = path.join(angelicaRoot, '.dsh-home');
delete env.ANGELICA_DATA_DIR;
delete env.ANGELICA_DB_PATH;
delete env.HIME_WATCH_DB_PATH;
delete env.ANGELICA_TIMEZONE;

console.log('DSH-Angelica-phms V1.0 isolated preview (profile: angelica-m1; production is not used).');
const child = spawn(
  process.platform === 'win32' ? `"${dshCli}"` : dshCli,
  ['--profile', 'angelica-m1', ...forwarded],
  { cwd: pluginRoot, env, stdio: 'inherit', shell: process.platform === 'win32' },
);

let stopping = false;
function stop() {
  if (stopping || !child.pid) return;
  stopping = true;
  if (process.platform === 'win32') {
    const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    killer.on('exit', () => process.exit(0));
  } else {
    child.kill('SIGTERM');
  }
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('error', (error) => {
  console.error(`Unable to start the isolated DSH preview: ${error.message}`);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (!stopping) {
    process.exitCode = code ?? (signal ? 1 : 0);
  }
});
