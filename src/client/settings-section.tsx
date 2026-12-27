import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AngelicaApi, AngelicaStatus } from './api.js';
import {
  formatBytes,
  formatIso,
  formatNumber,
  formatPollSeconds,
  formatSnapshotMode,
  formatTimezoneOffset,
  formatTimestamp,
} from './format.js';

type SettingsNotice = {
  kind: 'success' | 'warning' | 'error';
  message: string;
};

type PendingChange = {
  title: string;
  from: string;
  to: string;
  detail: string;
};

const SUGGESTED_DEFAULT_POLLING_ENABLED = false;
const SUGGESTED_DEFAULT_WRITE_TOOLS_ENABLED = true;

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatLastSyncSummary(status: AngelicaStatus): string {
  const lastSync = status.lastSync;
  if (!lastSync) return '尚无同步记录';
  if (lastSync.skipped) return `未执行：${lastSync.reason ?? '当前不可用'}`;

  const parts: string[] = [];
  if (lastSync.rowsRead !== undefined) parts.push(`读取 ${formatNumber(lastSync.rowsRead)}`);
  if (lastSync.inserted !== undefined) parts.push(`新增 ${formatNumber(lastSync.inserted)}`);
  if (lastSync.updated !== undefined) parts.push(`更新 ${formatNumber(lastSync.updated)}`);
  if (lastSync.skippedRows !== undefined && lastSync.skippedRows > 0) {
    parts.push(`跳过 ${formatNumber(lastSync.skippedRows)}`);
  }
  return parts.length > 0 ? parts.join(' · ') : '已完成';
}

function SettingsSkeleton() {
  return (
    <div
      className="ag-dsh-settings"
      data-testid="angelica-dsh-settings-loading"
      aria-busy="true"
    >
      <div className="ag-dsh-settings__skeleton-line ag-dsh-settings__skeleton-line--eyebrow" />
      <div className="ag-dsh-settings__skeleton-line ag-dsh-settings__skeleton-line--title" />
      <div className="ag-dsh-settings__skeleton-line" />
      <div className="ag-dsh-settings__skeleton-line ag-dsh-settings__skeleton-line--short" />
      <div className="ag-dsh-settings__skeleton-card" />
      <div className="ag-dsh-settings__skeleton-card" />
    </div>
  );
}

export interface AngelicaSettingsSectionProps {
  api: AngelicaApi;
}

export function AngelicaSettingsSection({ api }: AngelicaSettingsSectionProps) {
  const [status, setStatus] = useState<AngelicaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<SettingsNotice | null>(null);

  const [draftPollingEnabled, setDraftPollingEnabled] = useState(
    SUGGESTED_DEFAULT_POLLING_ENABLED,
  );
  const [draftWriteToolsEnabled, setDraftWriteToolsEnabled] = useState(
    SUGGESTED_DEFAULT_WRITE_TOOLS_ENABLED,
  );
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const statusRequestId = useRef(0);
  const syncInFlight = useRef(false);

  const loadStatus = useCallback(
    async (options: { silent?: boolean; preserveDrafts?: boolean } = {}): Promise<boolean> => {
      const requestId = ++statusRequestId.current;
      const silent = options.silent ?? false;
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const next = await api.status();
        if (requestId !== statusRequestId.current) return false;
        setStatus(next);
        if (!options.preserveDrafts) {
          setDraftPollingEnabled(next.pollingEnabled);
          setDraftWriteToolsEnabled(next.writeToolsEnabled !== false);
        }
        setLastLoadedAt(Date.now() / 1000);
        setLoadError(null);
        return true;
      } catch (error) {
        if (requestId !== statusRequestId.current) return false;
        if (silent) setActionError(formatError(error));
        else setLoadError(formatError(error));
        return false;
      } finally {
        if (requestId === statusRequestId.current && !silent) setLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    void loadStatus();
    return () => {
      statusRequestId.current += 1;
    };
  }, [loadStatus]);

  const currentWriteToolsEnabled = status?.writeToolsEnabled !== false;

  const pendingChanges = useMemo<PendingChange[]>(() => {
    if (!status) return [];
    const changes: PendingChange[] = [];

    if (draftPollingEnabled !== status.pollingEnabled) {
      changes.push({
        title: '后台自动同步',
        from: status.pollingEnabled ? '已开启' : '已暂停',
        to: draftPollingEnabled ? '已开启' : '已暂停',
        detail: draftPollingEnabled
          ? '保存后从下一次轮询开始，Host 会按当前间隔读取 Apple Watch 健康快照；无需重启。'
          : '保存后 Host 将停止自动读取；手动同步仍可使用。',
      });
    }

    if (draftWriteToolsEnabled !== currentWriteToolsEnabled) {
      changes.push({
        title: 'Angelica 写入权限',
        from: currentWriteToolsEnabled ? '允许写入（数据逐次确认）' : '只读',
        to: draftWriteToolsEnabled ? '允许写入（数据逐次确认）' : '只读',
        detail: draftWriteToolsEnabled
          ? '保存后 Angelica 可以请求写工具；健康数据写入仍逐次确认，轻量健康记忆可由协调员自动保存。'
          : '保存后所有 Angelica 写工具都会被拒绝；读取工具和已有数据不受影响。',
      });
    }

    return changes;
  }, [currentWriteToolsEnabled, draftPollingEnabled, draftWriteToolsEnabled, status]);

  const dirty = pendingChanges.length > 0;
  const busy = saving || syncing;

  const handleRefresh = useCallback((): void => {
    setNotice(null);
    setActionError(null);
    setConfirming(false);
    void loadStatus({ preserveDrafts: dirty });
  }, [dirty, loadStatus]);

  const handleUndo = useCallback((): void => {
    if (!status) return;
    setDraftPollingEnabled(status.pollingEnabled);
    setDraftWriteToolsEnabled(status.writeToolsEnabled !== false);
    setConfirming(false);
    setNotice(null);
    setActionError(null);
  }, [status]);

  const handleRestoreDefaults = useCallback((): void => {
    setDraftPollingEnabled(SUGGESTED_DEFAULT_POLLING_ENABLED);
    setDraftWriteToolsEnabled(SUGGESTED_DEFAULT_WRITE_TOOLS_ENABLED);
    setConfirming(false);
    setNotice(null);
    setActionError(null);
  }, []);

  const toggleDraftPolling = useCallback((): void => {
    setDraftPollingEnabled((previous) => !previous);
    setNotice(null);
    setActionError(null);
  }, []);

  const toggleDraftWriteTools = useCallback((): void => {
    setDraftWriteToolsEnabled((previous) => !previous);
    setNotice(null);
    setActionError(null);
  }, []);

  const handleConfirmSave = useCallback(async (): Promise<void> => {
    if (!status || saving) return;

    const currentPolling = status.pollingEnabled;
    const currentWriteTools = status.writeToolsEnabled !== false;
    let nextPolling = currentPolling;
    let nextWriteTools = currentWriteTools;

    setSaving(true);
    setActionError(null);
    setNotice(null);
    try {
      if (draftPollingEnabled !== currentPolling) {
        const response = await api.setPolling(draftPollingEnabled);
        nextPolling = response.pollingEnabled;
      }
      if (draftWriteToolsEnabled !== currentWriteTools) {
        const response = await api.setWriteToolsEnabled(draftWriteToolsEnabled);
        nextWriteTools = response.writeToolsEnabled;
      }
      setStatus((previous) =>
        previous
          ? { ...previous, pollingEnabled: nextPolling, writeToolsEnabled: nextWriteTools }
          : previous,
      );
      setDraftPollingEnabled(nextPolling);
      setDraftWriteToolsEnabled(nextWriteTools);
      setConfirming(false);
      setNotice({ kind: 'success', message: '设置已保存并立即生效，无需重启。' });
    } catch (error) {
      setConfirming(false);
      setActionError(`保存失败：${formatError(error)}`);
      await loadStatus({ silent: true });
    } finally {
      setSaving(false);
    }
  }, [api, draftPollingEnabled, draftWriteToolsEnabled, loadStatus, saving, status]);

  const handleSync = useCallback(async (): Promise<void> => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;
    setSyncing(true);
    setNotice(null);
    setActionError(null);
    try {
      const response = await api.sync();
      const result = response.result;
      if (result.skipped) {
        setNotice({
          kind: 'warning',
          message: `未同步：${result.reason ?? '当前不可用'}`,
        });
      } else if (result.inserted + result.updated > 0) {
        setNotice({
          kind: 'success',
          message: `同步完成：新增 ${formatNumber(result.inserted)} 条，更新 ${formatNumber(result.updated)} 条。`,
        });
      } else {
        setNotice({
          kind: 'success',
          message: `同步完成：没有新的观测（读取 ${formatNumber(result.rowsRead)} 条）。`,
        });
      }
      await loadStatus({ silent: true, preserveDrafts: dirty });
    } catch (error) {
      setActionError(`同步失败：${formatError(error)}`);
    } finally {
      syncInFlight.current = false;
      setSyncing(false);
    }
  }, [api, dirty, loadStatus]);

  if (!status) {
    if (loading) return <SettingsSkeleton />;
    return (
      <div className="ag-dsh-settings" data-testid="angelica-dsh-settings">
        <header className="ag-dsh-settings__header">
          <div className="ag-dsh-settings__heading">
            <span className="ag-dsh-settings__eyebrow">ANGELICA</span>
            <h2 className="ag-dsh-settings__title">健康数据与 Angelica</h2>
            <p className="ag-dsh-settings__subtitle">
              管理 Apple Watch 健康快照同步、Angelica 工具写入权限和连接诊断。
            </p>
          </div>
          <div className="ag-dsh-settings__header-actions">
            <button
              type="button"
              className="ag-dsh-settings__button"
              onClick={() => void loadStatus()}
              data-testid="angelica-dsh-refresh"
            >
              重新读取
            </button>
          </div>
        </header>
        <div className="ag-dsh-settings__banner is-error" role="alert">
          读取 Host 设置失败：{loadError ?? 'Host 暂时没有返回数据。'}
        </div>
      </div>
    );
  }

  const counts = status.counts;
  const lastSync = status.lastSync;
  const lastSyncTime = lastSync
    ? formatIso(lastSync.at, status.timezone, 'full')
    : '尚无同步记录';
  const lastSyncMode = formatSnapshotMode(
    lastSync?.mode ?? status.lastBatch?.meta?.mode ?? status.docker.lastSnapshotMode,
  );
  const lastSyncSummary = formatLastSyncSummary(status);
  const lastBatchText = status.lastBatch
    ? `#${status.lastBatch.id} · 读取 ${formatNumber(status.lastBatch.meta?.rowsRead ?? 0)} · 新增 ${formatNumber(status.lastBatch.meta?.inserted ?? 0)} · 更新 ${formatNumber(status.lastBatch.meta?.updated ?? 0)}`
    : '暂无写入批次';

  return (
    <div
      className="ag-dsh-settings"
      data-testid="angelica-dsh-settings"
      aria-busy={loading || busy || undefined}
    >
      <header className="ag-dsh-settings__header">
        <div className="ag-dsh-settings__heading">
          <span className="ag-dsh-settings__eyebrow">ANGELICA</span>
          <h2 className="ag-dsh-settings__title">健康数据与 Angelica</h2>
          <p className="ag-dsh-settings__subtitle">
            管理 Apple Watch 健康快照同步、Angelica 工具写入权限和连接诊断。更改只影响之后的同步与工具调用。
          </p>
          <p className="ag-dsh-settings__meta">
            {lastLoadedAt !== null
              ? `最近读取：${formatTimestamp(lastLoadedAt, status.timezone)}`
              : '尚未读取 Host 状态'}
            {dirty ? (
              <span className="ag-dsh-settings__dirty-pill">有未保存更改</span>
            ) : null}
          </p>
        </div>
        <div className="ag-dsh-settings__header-actions">
          <button
            type="button"
            className="ag-dsh-settings__button"
            onClick={handleRefresh}
            disabled={loading || busy || confirming}
            data-testid="angelica-dsh-refresh"
          >
            {loading ? '读取中…' : '重新读取'}
          </button>
          <button
            type="button"
            className="ag-dsh-settings__button"
            onClick={handleUndo}
            disabled={!dirty || busy || confirming}
          >
            撤销更改
          </button>
          <button
            type="button"
            className="ag-dsh-settings__button is-primary"
            onClick={() => {
              setNotice(null);
              setActionError(null);
              setConfirming(true);
            }}
            disabled={!dirty || busy || confirming}
            data-testid="angelica-dsh-save"
          >
            保存更改
          </button>
        </div>
      </header>

      {loadError ? (
        <div className="ag-dsh-settings__banner is-error" role="alert">
          读取 Host 设置失败：{loadError}
        </div>
      ) : null}

      {actionError ? (
        <div className="ag-dsh-settings__banner is-error" role="alert">
          {actionError}
        </div>
      ) : null}

      {notice ? (
        <div
          className={`ag-dsh-settings__banner is-${notice.kind}`}
          role={notice.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {notice.message}
        </div>
      ) : null}

      {confirming && pendingChanges.length > 0 ? (
        <section
          className="ag-dsh-settings__confirm"
          data-testid="angelica-dsh-confirm-panel"
          aria-label="确认保存 Angelica 设置"
        >
          <h3 className="ag-dsh-settings__confirm-title">确认保存以下更改？</h3>
          <ul className="ag-dsh-settings__confirm-list">
            {pendingChanges.map((change) => (
              <li key={change.title} className="ag-dsh-settings__confirm-item">
                <span className="ag-dsh-settings__confirm-change">
                  <strong>{change.title}</strong>：{change.from} → {change.to}
                </span>
                <span className="ag-dsh-settings__confirm-detail">{change.detail}</span>
              </li>
            ))}
          </ul>
          <p className="ag-dsh-settings__confirm-note">
            这些更改会影响之后的同步与工具调用，不会修改已完成的写入；设置保存在 Angelica
            本地数据库，DSH 重启后仍然生效。
          </p>
          <div className="ag-dsh-settings__confirm-actions">
            <button
              type="button"
              className="ag-dsh-settings__button is-primary"
              onClick={() => void handleConfirmSave()}
              disabled={saving}
              data-testid="angelica-dsh-confirm-save"
            >
              {saving ? '保存中…' : '确认保存'}
            </button>
            <button
              type="button"
              className="ag-dsh-settings__button"
              onClick={() => setConfirming(false)}
              disabled={saving}
            >
              返回修改
            </button>
          </div>
        </section>
      ) : null}

      <section className="ag-dsh-settings__group" data-testid="angelica-dsh-sync-group">
        <div className="ag-dsh-settings__group-head">
          <h3 className="ag-dsh-settings__group-title">同步</h3>
          <p className="ag-dsh-settings__group-desc">
            后台读取 Apple Watch 健康快照；关闭后仍可手动同步。
          </p>
        </div>

        <div className="ag-dsh-settings__row">
          <div className="ag-dsh-settings__row-copy">
            <span className="ag-dsh-settings__label">后台自动同步</span>
            <span className="ag-dsh-settings__hint">
              每 {formatPollSeconds(status.watchPollSeconds)} 读取一次 Apple Watch 健康快照。
              当前生效：{status.pollingEnabled ? '已开启' : '已暂停'}
              {draftPollingEnabled !== status.pollingEnabled
                ? `；保存后：${draftPollingEnabled ? '开启' : '暂停'}`
                : ''}
              。
            </span>
          </div>
          <div className="ag-dsh-settings__row-side">
            <button
              type="button"
              role="switch"
              className="ag-dsh-settings__switch"
              aria-checked={draftPollingEnabled}
              aria-label="后台自动同步"
              onClick={toggleDraftPolling}
              disabled={busy || confirming}
              data-testid="angelica-dsh-polling-toggle"
            >
              <span className="ag-dsh-settings__switch-thumb" />
            </button>
          </div>
        </div>

        <div className="ag-dsh-settings__row">
          <div className="ag-dsh-settings__row-copy">
            <span className="ag-dsh-settings__label">上次同步</span>
            <span className="ag-dsh-settings__hint">
              {lastSyncSummary}
              {lastSyncMode !== '—' ? ` · ${lastSyncMode}` : ''}
            </span>
          </div>
          <div className="ag-dsh-settings__row-side">
            <span className="ag-dsh-settings__value">{lastSyncTime}</span>
          </div>
        </div>

        <div className="ag-dsh-settings__row">
          <div className="ag-dsh-settings__row-copy">
            <span className="ag-dsh-settings__label">立即同步</span>
            <span className="ag-dsh-settings__hint">
              立即从当前配置的同步来源读取 Apple Watch 健康快照并写入 Angelica；不依赖后台同步开关。
            </span>
          </div>
          <div className="ag-dsh-settings__row-side">
            <button
              type="button"
              className="ag-dsh-settings__button"
              onClick={() => void handleSync()}
              disabled={syncing || saving}
              data-testid="angelica-dsh-sync"
            >
              {syncing ? '同步中…' : '立即同步'}
            </button>
          </div>
        </div>
      </section>

      <section className="ag-dsh-settings__group" data-testid="angelica-dsh-permissions">
        <div className="ag-dsh-settings__group-head">
          <h3 className="ag-dsh-settings__group-title">工具权限</h3>
          <p className="ag-dsh-settings__group-desc">
            控制 Angelica 工具是否可以请求写入数据；已有数据不会被追溯修改。
          </p>
        </div>

        <div className="ag-dsh-settings__row">
          <div className="ag-dsh-settings__row-copy">
            <span className="ag-dsh-settings__label">允许 Angelica 写入数据</span>
            <span className="ag-dsh-settings__hint">
              开启后，Angelica 工具可以请求新增或修改数据；健康数据写入仍需你逐次确认，轻量健康记忆可由协调员自动保存。
              关闭后为只读模式，所有 Angelica 写工具都会被拒绝，读取工具不受影响。当前生效：
              {currentWriteToolsEnabled ? '允许写入' : '只读'}
              {draftWriteToolsEnabled !== currentWriteToolsEnabled
                ? `；保存后：${draftWriteToolsEnabled ? '允许写入' : '只读'}`
                : ''}
              。
            </span>
          </div>
          <div className="ag-dsh-settings__row-side">
            <button
              type="button"
              role="switch"
              className="ag-dsh-settings__switch"
              aria-checked={draftWriteToolsEnabled}
              aria-label="允许 Angelica 写入数据"
              onClick={toggleDraftWriteTools}
              disabled={busy || confirming}
              data-testid="angelica-dsh-write-tools-toggle"
            >
              <span className="ag-dsh-settings__switch-thumb" />
            </button>
          </div>
        </div>
      </section>

      <section className="ag-dsh-settings__group" data-testid="angelica-dsh-diagnostics">
        <div className="ag-dsh-settings__group-head">
          <h3 className="ag-dsh-settings__group-title">诊断</h3>
          <p className="ag-dsh-settings__group-desc">
            Host 状态、存储与数据量的只读摘要。
          </p>
        </div>
        <dl className="ag-dsh-settings__kv">
          <div className="ag-dsh-settings__kv-row">
            <dt>Host / 面板</dt>
            <dd>
              {status.plugin} · v{status.version}
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>API / schema</dt>
            <dd>
              v{status.apiVersion} / v{status.schemaVersion}
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>数据时区</dt>
            <dd>
              {status.timezone} · {formatTimezoneOffset(status.timezone)}
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>后台同步间隔</dt>
            <dd>{formatPollSeconds(status.watchPollSeconds)}</dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>数据文件</dt>
            <dd>
              <span>{status.database.exists ? '已连接' : '未找到'}</span>
              <span className="ag-dsh-settings__value-sub">
                {formatBytes(status.database.sizeBytes)}
              </span>
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>数据库路径</dt>
            <dd>
              <code className="ag-dsh-settings__mono">{status.database.path}</code>
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>数据量</dt>
            <dd>
              {formatNumber(counts.observations)} 条观测 · {formatNumber(counts.conceptsActive)}{' '}
              个启用指标 · {formatNumber(counts.conceptsPending)} 个待审核 ·{' '}
              {formatNumber(counts.conceptsRetired)} 个停用
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>来源 / 批次</dt>
            <dd>
              {formatNumber(counts.sources)} 个来源 · {formatNumber(counts.importBatches)} 个导入批次
              {counts.observedFeatures > 0
                ? ` · ${formatNumber(counts.observedFeatures)} 个已观测特征`
                : ''}
            </dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>最近写入批次</dt>
            <dd>{lastBatchText}</dd>
          </div>
          <div className="ag-dsh-settings__kv-row">
            <dt>Docker CLI</dt>
            <dd>{status.docker.cliAvailable ? '可用' : '不可用（使用宿主文件快照）'}</dd>
          </div>
        </dl>
      </section>

      <footer className="ag-dsh-settings__footer">
        <div className="ag-dsh-settings__footer-copy">
          <span className="ag-dsh-settings__label">恢复建议默认值</span>
          <p className="ag-dsh-settings__footer-note">
            后台自动同步关闭，写入权限开启（健康数据写入仍逐次确认；轻量健康记忆可自动保存）。恢复只修改草稿，保存前仍需确认。
          </p>
        </div>
        <button
          type="button"
          className="ag-dsh-settings__button"
          onClick={handleRestoreDefaults}
          disabled={busy || confirming}
        >
          恢复建议默认值
        </button>
      </footer>
    </div>
  );
}
