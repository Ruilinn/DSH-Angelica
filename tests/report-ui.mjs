import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { savePhaReportReview, applyPhaReportAction } from '../lib/report-reviews.js';
import { deleteGoal } from '../lib/business/goals.js';

const url = process.argv[2];
if (!url) throw new Error('usage: node tests/report-ui.mjs <isolated-test-token-url>');
if (!url.includes('token=')) throw new Error('an explicit isolated test token URL is required');
const base = new URL(url).origin;
const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(pluginRoot, '..');
const dbPath = process.env.ANGELICA_TEST_DB ?? path.join(root, '.m1', 'config-test-data', 'angelica.db');
const outDir = path.join(pluginRoot, 'test-results', 'ui');
const profileDir = path.join(pluginRoot, 'test-results', `chrome-${Date.now()}`);
const resultPath = path.join(pluginRoot, 'test-results', 'ui-result.json');
const chromePath = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const weekStart = '2026-11-30';
const weekEnd = '2026-12-06';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const checks = {};
const details = {};
const errors = [];
const browserExceptions = [];
const browserLogEntries = [];
const consoleErrors = [];
const httpErrors = [];
const apiWrites = [];
const observationRequests = [];
const screenshots = [];
let reportId = null;
let reviewId = null;
let approvedGoalId = null;
let chrome;
let ws;
let nextId = 0;
const pending = new Map();
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!response.ok) throw new Error(`${method} ${route} -> ${response.status}: ${data?.error ?? text}`);
  return data;
}

function dbSnapshot() {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const snapshot = {
    observations: Number(db.prepare('SELECT COUNT(*) AS n FROM observations').get().n),
    dietEntries: Number(db.prepare('SELECT COUNT(*) AS n FROM diet_entries').get().n),
    goals: Number(db.prepare('SELECT COUNT(*) AS n FROM goals').get().n),
    trainingPlans: Number(db.prepare('SELECT COUNT(*) AS n FROM training_plans').get().n),
    reportIds: db.prepare('SELECT id FROM pha_reports ORDER BY id').all().map((row) => Number(row.id)),
  };
  db.close();
  return snapshot;
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text ?? 'evaluate failed');
  return response.result?.value;
}

async function waitForEval(expression, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await evaluate(expression);
      if (last) return last;
    } catch (error) { last = String(error); }
    await sleep(150);
  }
  throw new Error(`timeout waiting for ${label}; last=${JSON.stringify(last)}`);
}

async function clickSelector(selector) {
  const point = await evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return null;
    element.scrollIntoView({ block: 'center', inline: 'nearest' });
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  if (!point) throw new Error(`could not click ${selector}`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await sleep(300);
}

async function setInputValue(selector, value) {
  const actual = await evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return null;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter.call(element, ${JSON.stringify(value)});
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return element.value;
  })()`);
  assert.equal(actual, value);
}

async function capture(name) {
  const response = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(path.join(outDir, name), Buffer.from(response.data, 'base64'));
  screenshots.push(path.join('test-results', 'ui', name));
}

async function dismissOverlays() {
  for (let index = 0; index < 4; index += 1) {
    const clicked = await evaluate(`(() => {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"], dialog, .dsh-dialog, .dsh-modal'));
      for (const dialog of dialogs) {
        if (dialog.closest('.angelica-root')) continue;
        const target = Array.from(dialog.querySelectorAll('button')).find((button) => {
          const text = (button.textContent || '').trim();
          const label = (button.getAttribute('aria-label') || '').trim();
          return /^(关闭|close)$/i.test(label) || /^(继续|确认|开始使用|知道了|稍后|关闭|跳过|使用)$/i.test(text);
        });
        if (target) { target.click(); return true; }
      }
      return false;
    })()`);
    if (!clicked) break;
    await sleep(300);
  }
}

async function openAngelica() {
  await waitForEval(`Array.from(document.querySelectorAll('button,a,[role="button"]')).some((element) => {
    const r=element.getBoundingClientRect(); return r.width>0 && r.height>0 && (element.textContent||'').trim()==='Angelica';
  })`, 30000, 'Angelica entry');
  await dismissOverlays();
  await evaluate(`(() => {
    const target = Array.from(document.querySelectorAll('button,a,[role="button"]')).find((element) => (element.textContent||'').trim()==='Angelica');
    if (target) target.click();
  })()`);
  await waitForEval(`document.querySelector('.angelica-root') !== null`, 30000, 'Angelica root');
  await waitForEval(`document.querySelector('[data-testid="angelica-pha-page"]') !== null`, 15000, 'V1.0 overview');
  await sleep(800);
  await dismissOverlays();
}

async function run(name, fn) {
  try {
    const detail = await fn();
    checks[name] = true;
    if (detail !== undefined) details[name] = detail;
    console.log(`PASS ${name}`);
  } catch (error) {
    checks[name] = false;
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    errors.push({ step: name, message });
    console.error(`FAIL ${name}\n${message}`);
    if (ws?.readyState === WebSocket.OPEN) {
      details[`${name}Debug`] = await evaluate(`({text:(document.body?.innerText||'').slice(0,5000),active:document.querySelector('.angelica-tab.is-active')?.textContent||null})`).catch(() => null);
      await capture(`fail-${name}.png`).catch(() => {});
    }
  }
}

async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(450);
}

async function layoutState() {
  return evaluate(`(() => {
    const root=document.querySelector('.angelica-root');
    const scroll=document.querySelector('.angelica-scroll');
    const appendix=document.querySelector('[data-testid="angelica-report-appendix"]');
    const tableScroll=document.querySelector('.ag-pha-report-table-scroll');
    return {
      viewport:innerWidth, documentWidth:document.documentElement.scrollWidth,
      rootClientWidth:root?.clientWidth??null, rootScrollWidth:root?.scrollWidth??null,
      scrollClientWidth:scroll?.clientWidth??null, scrollWidth:scroll?.scrollWidth??null,
      appendixOpen:appendix?.open??false,
      tableClientWidth:tableScroll?.clientWidth??null, tableScrollWidth:tableScroll?.scrollWidth??null,
      tableOverflow:tableScroll?getComputedStyle(tableScroll).overflowX:null,
      rows:document.querySelectorAll('.ag-pha-report-table tbody tr').length,
    };
  })()`);
}

async function ensureAppendixOpen() {
  const open = await evaluate(`document.querySelector('[data-testid="angelica-report-appendix"]')?.open === true`);
  if (!open) {
    await clickSelector('[data-testid="angelica-report-appendix"] > summary');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-appendix"]')?.open === true`, 5000, 'appendix reopened');
  }
}

function assertLayout(state, width) {
  assert.ok(state.documentWidth <= width + 1, `document overflow ${state.documentWidth}>${width}`);
  assert.ok(state.rootScrollWidth <= state.rootClientWidth + 1, `root overflow ${state.rootScrollWidth}>${state.rootClientWidth}`);
  assert.ok(state.scrollWidth <= state.scrollClientWidth + 1, `scroll overflow ${state.scrollWidth}>${state.scrollClientWidth}`);
  assert.equal(state.appendixOpen, true);
  assert.ok(state.rows > 0);
  assert.ok(['auto', 'scroll'].includes(state.tableOverflow), `table overflow=${state.tableOverflow}`);
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

let baseline;
try {
  baseline = dbSnapshot();
  assert.ok(!baseline.reportIds.length || true);
  const existing = await api('GET', '/api/angelica/reports?limit=100');
  assert.ok(!existing.reports.some((item) => item.periodStart === weekStart), 'acceptance week must be unused');
  const ping = await api('GET', '/api/angelica/ping');
  assert.equal(ping.version, '1.0.0');
  assert.equal(ping.schemaVersion, 6);
  const status = await api('GET', '/api/angelica/status');
  assert.equal(status.pollingEnabled, false);
  details.baseline = baseline;

  const chromePort = await getFreePort();
  chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions',
    '--window-size=1440,1200', `--remote-debugging-port=${chromePort}`, '--remote-debugging-address=127.0.0.1',
    '--remote-allow-origins=*', `--user-data-dir=${profileDir}`, 'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  let target = null;
  for (let attempt = 0; attempt < 100 && !target; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${chromePort}/json/list`);
      if (response.ok) target = (await response.json()).find((item) => item.type === 'page' && item.webSocketDebuggerUrl) ?? null;
    } catch { /* Chrome is starting */ }
    if (!target) await sleep(150);
  }
  assert.ok(target, 'Chrome target unavailable');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (message.id) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message ?? 'CDP error'));
      else entry.resolve(message.result ?? {});
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params?.exceptionDetails ?? {};
      browserExceptions.push(detail.exception?.description ?? detail.text ?? '');
    } else if (message.method === 'Log.entryAdded') {
      const entry = message.params?.entry ?? {};
      if (entry.level === 'error' || entry.level === 'warning') browserLogEntries.push({ level: entry.level, text: entry.text ?? '', url: entry.url ?? null });
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
      consoleErrors.push((message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? '').join(' '));
    } else if (message.method === 'Network.responseReceived') {
      const response = message.params?.response;
      if (response?.status >= 400) httpErrors.push({ status: response.status, url: response.url });
    } else if (message.method === 'Network.requestWillBeSent') {
      const request = message.params?.request;
      if (request?.url?.includes('/api/angelica/observations')) observationRequests.push(request.url);
      if (request?.url?.includes('/api/angelica/') && request.method !== 'GET') {
        apiWrites.push({ method: request.method, url: new URL(request.url).pathname });
      }
    }
  });
  ws.addEventListener('close', () => {
    for (const entry of pending.values()) entry.reject(new Error('CDP WebSocket closed'));
    pending.clear();
  });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable');
  await setViewport(1440, 1200);
  const navigationStartedAt = Date.now();
  await send('Page.navigate', { url });
  await sleep(1700);
  await openAngelica();
  details.performance = { initialOpenMs: Date.now() - navigationStartedAt, reportGenerationMs: null };

  await run('V1.0 周报导航与 V3 页面生成', async () => {
    assert.equal(await evaluate(`document.querySelector('.angelica-root').dataset.dshAngelicaView`), 'v1.0');
    await clickSelector('#angelica-tab-reports');
    await waitForEval(`document.querySelector('[data-testid="angelica-reports-page"]') !== null`, 12000, 'reports page');
    await setInputValue('[data-testid="angelica-reports-week-start"]', weekStart);
    const reportStartedAt = Date.now();
    await clickSelector('[data-testid="angelica-reports-generate"]');
    await waitForEval(`document.querySelector('.ag-pha-report-title')?.textContent === '${weekStart} 至 ${weekEnd} 每周复盘'`, 30000, 'report generated');
    details.performance.reportGenerationMs = Date.now() - reportStartedAt;
    const active = await evaluate(`document.querySelector('.ag-pha-report-item.is-active')?.dataset.testid`);
    reportId = Number(active?.replace('angelica-report-item-', ''));
    assert.ok(reportId > 0);
    const payload = await api('GET', `/api/angelica/reports?id=${reportId}`);
    assert.equal(payload.report.content.schemaVersion, 3);
    assert.equal(payload.report.revision, 1);
    assert.equal(payload.review, null);
    assert.equal(payload.report.content.daily.length, 7);
    assert.ok(payload.report.content.clues.length > 0);
    assert.ok(payload.report.content.appendix.metrics.length >= 8);
    details.reportId = reportId;
    details.appendixCount = payload.report.content.appendix.metrics.length;
    return { reportId, clues: payload.report.content.clues.length, appendix: details.appendixCount };
  });
  assert.ok(checks['V1.0 周报导航与 V3 页面生成'], 'generation must succeed');

  await run('变化线索展示样本门槛与非因果提示', async () => {
    const state = await evaluate(`Array.from(document.querySelectorAll('.ag-pha-report-clue')).map((item)=>({text:item.innerText,id:item.dataset.testid}))`);
    assert.ok(state.length > 0);
    assert.ok(state.some((item) => item.text.includes('相关不等于因果') || item.text.includes('不代表因果') || item.text.includes('不推断')));
    return state;
  });

  await run('完整附录展开且原始记录保留报告来源口径', async () => {
    await clickSelector('[data-testid="angelica-report-appendix"] > summary');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-appendix"]')?.open === true`, 5000, 'appendix open');
    assert.equal(await evaluate(`document.querySelectorAll('.ag-pha-report-table tbody tr').length`), details.appendixCount);
    await clickSelector('[data-testid="angelica-report-trace-steps"]');
    await waitForEval(`document.querySelectorAll('[data-testid="angelica-report-trace-list"] article').length > 0`, 12000, 'trace records');
    const first = await evaluate(`(() => ({text:document.querySelector('[data-testid="angelica-report-trace-modal"]').innerText,
      nextDisabled:document.querySelector('[data-testid="angelica-report-trace-next"]').disabled}))()`);
    assert.ok(first.text.includes('共 '));
    assert.ok(observationRequests.length > 0);
    assert.ok(observationRequests.every((request) => !decodeURIComponent(request).includes('excludeSources=xiaomi')));
    assert.ok(observationRequests.every((request) => decodeURIComponent(request).includes('concept=steps')));
    if (!first.nextDisabled) {
      await clickSelector('[data-testid="angelica-report-trace-next"]');
      await waitForEval(`document.querySelector('[data-testid="angelica-report-trace-modal"]').innerText.includes('第 2/')`, 10000, 'trace page 2');
    }
    await capture('02-raw-observations-1440.png');
    await clickSelector('[data-testid="angelica-report-trace-modal"] .ag-modal-close');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-trace-modal"]') === null`, 5000, 'trace closed');
    return { requestCount: observationRequests.length, paginationChecked: !first.nextDisabled };
  });

  await run('独立 AI 解读与两项草案读取', async () => {
    assert.ok(await evaluate(`document.querySelector('[data-testid="angelica-report-review-empty"]') !== null`));
    const detail = await api('GET', `/api/angelica/reports?id=${reportId}`);
    const db = new DatabaseSync(dbPath);
    const review = savePhaReportReview(db, {
      reportId, reportRevision: detail.report.revision,
      interpretation: '【记录事实】本段为 V1.0 隔离 UI 验收数据，不是模型输出。\n\n【统计线索】只展示独立保存与修订绑定；相关不等于因果。\n\n【用户上下文】个人开发测试。\n\n【AI 假设与局限】样本有限，不构成诊断或医疗建议。',
      actions: [
        { kind: 'goal', title: 'V1.0 UI 验收目标', rationale: '隔离草案，批准前不创建目标。', payload: {
          title: 'V1.0 UI 验收目标', metricRef: 'steps', comparator: 'gte', targetValue: 6000,
          period: 'week', startDay: '2026-12-07', endDay: '2026-12-13', notes: 'V1.0 isolated UI test',
        } },
        { kind: 'training_plan', title: 'V1.0 UI 验收训练', rationale: '隔离草案，报告更新后必须禁止转换。', payload: {
          title: 'V1.0 UI 验收训练', startDay: '2026-12-07', endDay: '2026-12-07',
          items: [{ day: '2026-12-07', title: '轻松步行', plannedMinutes: 20, content: '仅隔离验收' }],
        } },
      ],
    });
    db.close();
    reviewId = review.id;
    await clickSelector('[data-testid="angelica-report-refresh-review"]');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-review-copy"]')?.innerText.includes('V1.0 隔离 UI 验收数据')`, 10000, 'review loaded');
    const state = await evaluate(`(() => ({
      section:document.querySelector('[data-testid="angelica-report-ai-review"]').innerText,
      actions:Array.from(document.querySelectorAll('.ag-pha-report-action')).map((item)=>({id:item.dataset.testid,status:item.dataset.status})),
      stale:document.querySelector('[data-testid="angelica-report-review-stale"]')!==null,
      disabled:Array.from(document.querySelectorAll('[data-testid^="angelica-report-apply-action-"]')).map((item)=>item.disabled),
    }))()`);
    assert.ok(state.section.includes('AI · 非事实报告'));
    assert.ok(state.section.includes(`绑定报告 #${reportId} · 修订 1`));
    assert.equal(state.actions.length, 2);
    assert.equal(state.stale, false);
    assert.ok(state.disabled.every((value) => value === false));
    await evaluate(`document.querySelector('[data-testid="angelica-report-ai-review"]').scrollIntoView({block:'start'})`);
    await capture('03-independent-review-1440.png');
    details.reviewActions = review.actions.map((action) => ({ id: action.id, kind: action.kind, title: action.title }));
    return state;
  });

  await run('业务函数批准后 UI 显示已创建并可跳转', async () => {
    const goalAction = details.reviewActions.find((action) => action.kind === 'goal');
    const db = new DatabaseSync(dbPath);
    const applied = applyPhaReportAction(db, 'Asia/Shanghai', goalAction.id);
    approvedGoalId = applied.target.id;
    db.close();
    await clickSelector('[data-testid="angelica-report-refresh-review"]');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-action-${goalAction.id}"]')?.dataset.status === 'approved'`, 10000, 'approved action');
    assert.ok(await evaluate(`document.querySelector('[data-testid="angelica-report-action-${goalAction.id}"]').innerText.includes('已批准并创建')`));
    await clickSelector(`[data-testid="angelica-report-view-action-${goalAction.id}"]`);
    await waitForEval(`document.querySelector('[data-testid="angelica-goals-page"]') !== null`, 10000, 'goals navigation through More directory');
    await waitForEval(`document.querySelector('[data-testid="angelica-goals-page"]').innerText.includes('V1.0 UI 验收目标')`, 10000, 'created goal visible');
    await clickSelector('#angelica-tab-reports');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-item-${reportId}"]') !== null`, 10000, 'report library return');
    await clickSelector(`[data-testid="angelica-report-item-${reportId}"]`);
    await waitForEval(`document.querySelector('[data-testid="angelica-report-review-copy"]') !== null`, 10000, 'report review restored');
    return { goalActionId: goalAction.id, approvedGoalId };
  });

  await run('报告更新后旧解读过期且草案禁止转换', async () => {
    await setInputValue('[data-testid="angelica-reports-week-start"]', weekStart);
    await clickSelector('[data-testid="angelica-reports-generate"]');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-review-stale"]') !== null`, 20000, 'stale review');
    const state = await evaluate(`(() => ({
      stale:document.querySelector('[data-testid="angelica-report-review-stale"]').innerText,
      meta:document.querySelector('.ag-pha-report-meta').innerText,
      disabled:Array.from(document.querySelectorAll('[data-testid^="angelica-report-apply-action-"]')).map((item)=>item.disabled),
      title:document.querySelector('.ag-pha-report-title').innerText,
    }))()`);
    assert.ok(state.stale.includes('绑定报告修订 1') && state.stale.includes('当前报告已是修订 2'));
    assert.ok(state.disabled.length === 1 && state.disabled[0] === true);
    const detail = await api('GET', `/api/angelica/reports?id=${reportId}`);
    assert.equal(detail.report.revision, 2);
    assert.equal(detail.review.stale, true);
    await evaluate(`document.querySelector('[data-testid="angelica-report-ai-review"]').scrollIntoView({block:'start'})`);
    await capture('04-stale-review-1440.png');
    return state;
  });

  await run('桌面完整附录与根布局无横向溢出', async () => {
    await ensureAppendixOpen();
    await evaluate(`document.querySelector('[data-testid="angelica-report-appendix"]').scrollIntoView({block:'start'})`);
    await sleep(300);
    const state = await layoutState();
    assertLayout(state, 1440);
    await capture('01-v10-appendix-1440.png');
    return state;
  });

  for (const [width, height, name] of [
    [1024, 1000, '05-v10-appendix-1024.png'],
    [768, 1000, '06-v10-appendix-768.png'],
    [375, 900, '07-v10-appendix-375.png'],
    [320, 800, '08-v10-appendix-320.png'],
  ]) {
    await run(`响应式附录 ${width}`, async () => {
      await setViewport(width, height);
      await ensureAppendixOpen();
      await evaluate(`document.querySelector('[data-testid="angelica-report-appendix"]').scrollIntoView({block:'start'})`);
      await sleep(300);
      const state = await layoutState();
      assertLayout(state, width);
      await capture(name);
      return state;
    });
  }

  await run('删除报告级联清理解读草案且保留已创建目标', async () => {
    await setViewport(1440, 1100);
    await clickSelector('[data-testid="angelica-report-delete"]');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-delete-confirm"]') !== null`, 5000, 'delete confirmation');
    await clickSelector('[data-testid="angelica-report-delete-confirm"]');
    await waitForEval(`document.querySelector('[data-testid="angelica-report-item-${reportId}"]') === null`, 10000, 'report deleted');
    const db = new DatabaseSync(dbPath, { readOnly: true });
    const reviews = Number(db.prepare('SELECT COUNT(*) AS n FROM pha_report_reviews WHERE report_id=?').get(reportId).n);
    const actions = Number(db.prepare('SELECT COUNT(*) AS n FROM pha_report_actions WHERE report_id=?').get(reportId).n);
    const goal = db.prepare('SELECT id,title FROM goals WHERE id=?').get(approvedGoalId);
    db.close();
    assert.equal(reviews, 0); assert.equal(actions, 0);
    assert.equal(goal?.title, 'V1.0 UI 验收目标');
    reportId = null;
    return { reviews, actions, retainedGoalId: approvedGoalId };
  });

  await run('首屏与周报生成性能在验收预算内', async () => {
    assert.ok(details.performance.initialOpenMs < 30000, `initial open ${details.performance.initialOpenMs}ms`);
    assert.ok(details.performance.reportGenerationMs < 30000, `report generation ${details.performance.reportGenerationMs}ms`);
    return details.performance;
  });

  await run('无同步或模型写入且浏览器诊断为零错误', async () => {
    assert.ok(apiWrites.every((entry) => entry.url === '/api/angelica/reports'));
    assert.ok(!apiWrites.some((entry) => /sync|coach|chat|model|goals|training/.test(entry.url)));
    assert.deepEqual(browserExceptions, []);
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(browserLogEntries.filter((entry) => entry.level === 'error'), []);
    assert.deepEqual(httpErrors.filter((entry) => !entry.url.startsWith('data:')), []);
    return { apiWrites, observationRequests: observationRequests.length, exceptions: 0, consoleErrors: 0, httpErrors: 0 };
  });
} catch (error) {
  errors.push({ step: 'uncaught', message: error instanceof Error ? error.stack ?? error.message : String(error) });
  console.error(error);
} finally {
  try {
    if (reportId !== null) await api('DELETE', `/api/angelica/reports?id=${reportId}`);
    if (approvedGoalId !== null) {
      const db = new DatabaseSync(dbPath);
      deleteGoal(db, approvedGoalId);
      db.close();
      approvedGoalId = null;
    }
  } catch (error) { errors.push({ step: 'cleanup', message: String(error) }); }
  try {
    const finalState = dbSnapshot();
    details.finalState = finalState;
    checks['隔离业务数据恢复基线'] = baseline
      ? finalState.observations === baseline.observations && finalState.dietEntries === baseline.dietEntries
        && finalState.goals === baseline.goals && finalState.trainingPlans === baseline.trainingPlans
        && JSON.stringify(finalState.reportIds) === JSON.stringify(baseline.reportIds)
      : false;
    if (!checks['隔离业务数据恢复基线']) errors.push({ step: 'baseline', message: 'isolated baseline not restored' });
  } catch (error) { errors.push({ step: 'baseline-check', message: String(error) }); }
  try { if (ws?.readyState === WebSocket.OPEN) ws.close(); } catch { /* ignore */ }
  try { chrome?.kill(); } catch { /* ignore */ }
  await sleep(400);
  try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* temporary Chrome profile */ }
  const result = {
    schema: 'dsh-angelica-phms-v10-ui-acceptance-v1', uri: `${base}/`, finishedAt: new Date().toISOString(),
    checks, details, errors, browserExceptions, browserLogEntries, consoleErrors, httpErrors,
    apiWrites, observationRequests, screenshots,
    notes: [
      'Only angelica-m1 isolated profile/database; no production writes or restarts.',
      'AI review/action fixtures are explicitly labelled isolated UI acceptance data and written through business functions, not claimed as model output.',
      'No sync, model prompt, or Host real-model execution was performed.',
    ],
  };
  const failed = Object.entries(checks).filter(([, value]) => !value).map(([name]) => name);
  result.summary = { passed: errors.length === 0 && failed.length === 0, checkCount: Object.keys(checks).length,
    passedCount: Object.keys(checks).length - failed.length, failed, errorCount: errors.length };
  writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ resultPath, summary: result.summary }, null, 2));
  if (!result.summary.passed) process.exitCode = 1;
}
