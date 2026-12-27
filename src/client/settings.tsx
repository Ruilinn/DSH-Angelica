import { useCallback, useEffect, useRef, useState } from 'react';
import type { AngelicaProfiles, AngelicaStatus } from './api.js';
import type { PageProps } from './registry.js';
import {
  SOURCE_LABELS,
  formatBytes,
  formatIso,
  formatNumber,
  formatPollSeconds,
  formatSnapshotMode,
  formatTimestamp,
  formatTimezoneOffset,
  labelFor,
} from './format.js';

type ToastState = {
  kind: 'success' | 'warning' | 'error';
  message: string;
};

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function profileInitial(displayName: string): string {
  return Array.from(displayName.trim())[0] ?? 'A';
}

function profileNameText(displayName: string): string {
  return displayName.trim() || '未设置';
}

function sourceLabel(source: string): string {
  return labelFor(SOURCE_LABELS, source);
}

function SettingsSkeleton() {
  return (
    <div className="ag-settings" aria-busy="true">
      <div className="ag-settings-head">
        <div className="ag-settings-heading">
          <div className="ag-skeleton-line ag-skeleton-line--title" />
          <div className="ag-skeleton-line ag-skeleton-line--short" />
        </div>
      </div>
      <div className="ag-settings-grid">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="ag-skeleton-card">
            <div className="ag-skeleton-line ag-skeleton-line--title" />
            <div className="ag-skeleton-line" />
            <div className="ag-skeleton-line" />
            <div className="ag-skeleton-line ag-skeleton-line--short" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPage({ api, ping, refreshPing, navigate }: PageProps) {
  const [status, setStatus] = useState<AngelicaStatus | null>(null);
  const [profiles, setProfiles] = useState<AngelicaProfiles | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profilesError, setProfilesError] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<number | null>(null);

  const [pollingEnabled, setPollingEnabled] = useState(false);
  const [pollingBusy, setPollingBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const statusRequestId = useRef(0);
  const profilesRequestId = useRef(0);
  const syncInFlight = useRef(false);
  const syncDoneTimer = useRef<number | undefined>(undefined);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = undefined;
    }, 3600);
  }, []);

  const loadStatus = useCallback(
    async (silent: boolean): Promise<boolean> => {
      const requestId = ++statusRequestId.current;
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const next = await api.status();
        if (requestId !== statusRequestId.current) return false;
        setStatus(next);
        setLastLoadedAt(Date.now() / 1000);
        setLoadError(null);
        return true;
      } catch (error) {
        if (requestId !== statusRequestId.current) return false;
        if (!silent) setLoadError(formatError(error));
        return false;
      } finally {
        if (requestId === statusRequestId.current && !silent) setLoading(false);
      }
    },
    [api],
  );

  const loadProfiles = useCallback(
    async (silent: boolean): Promise<void> => {
      const requestId = ++profilesRequestId.current;
      try {
        const next = await api.profiles();
        if (requestId !== profilesRequestId.current) return;
        setProfiles(next);
        setProfilesError(null);
      } catch (error) {
        if (requestId !== profilesRequestId.current) return;
        if (!silent) setProfilesError(formatError(error));
      }
    },
    [api],
  );

  const refreshAll = useCallback(
    async (options?: { silent?: boolean }): Promise<void> => {
      const silent = options?.silent ?? false;
      await Promise.all([loadStatus(silent), loadProfiles(silent)]);
    },
    [loadProfiles, loadStatus],
  );

  useEffect(() => {
    void refreshAll();
    return () => {
      statusRequestId.current += 1;
      profilesRequestId.current += 1;
    };
  }, [refreshAll]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshAll({ silent: true });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [refreshAll]);

  useEffect(() => {
    if (status) setPollingEnabled(status.pollingEnabled);
  }, [status?.pollingEnabled]);

  useEffect(
    () => () => {
      if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
      if (syncDoneTimer.current !== undefined) window.clearTimeout(syncDoneTimer.current);
    },
    [],
  );

  const handleSync = useCallback(async (): Promise<void> => {
    if (syncInFlight.current) return;
    syncInFlight.current = true;
    setSyncing(true);
    setSyncDone(false);
    const started = Date.now();
    try {
      const response = await api.sync();
      const remaining = Math.max(0, 1400 - (Date.now() - started));
      if (remaining > 0) await wait(remaining);
      await loadStatus(true);
      const result = response.result;
      if (result.skipped) {
        showToast({ kind: 'warning', message: `未同步：${result.reason ?? '当前不可用'}` });
      } else if (result.inserted + result.updated > 0) {
        showToast({
          kind: 'success',
          message: `同步完成：新增 ${formatNumber(result.inserted)} 条，更新 ${formatNumber(result.updated)} 条`,
        });
      } else {
        showToast({ kind: 'success', message: `同步完成：没有新的观测（读取 ${formatNumber(result.rowsRead)} 条）` });
      }
      setSyncDone(true);
      if (syncDoneTimer.current !== undefined) window.clearTimeout(syncDoneTimer.current);
      syncDoneTimer.current = window.setTimeout(() => {
        setSyncDone(false);
        syncDoneTimer.current = undefined;
      }, 1800);
    } catch (error) {
      showToast({ kind: 'error', message: `同步失败：${formatError(error)}` });
    } finally {
      syncInFlight.current = false;
      setSyncing(false);
    }
  }, [api, loadStatus, showToast]);

  const togglePolling = useCallback(async (): Promise<void> => {
    if (pollingBusy) return;
    const previous = pollingEnabled;
    const next = !previous;
    setPollingBusy(true);
    setPollingEnabled(next);
    try {
      const response = await api.setPolling(next);
      setPollingEnabled(response.pollingEnabled);
      showToast({
        kind: 'success',
        message: response.pollingEnabled ? '后台轮询已开启' : '后台轮询已暂停',
      });
      void loadStatus(true);
    } catch (error) {
      setPollingEnabled(previous);
      showToast({ kind: 'error', message: `轮询开关更新失败：${formatError(error)}` });
    } finally {
      setPollingBusy(false);
    }
  }, [api, loadStatus, pollingBusy, pollingEnabled, showToast]);

  if (loading && !status) return <SettingsSkeleton />;

  if (!status) {
    return (
      <div className="ag-settings">
        <div className="ag-error-card" role="alert">
          <div className="ag-error-mark" aria-hidden="true">!</div>
          <div className="ag-error-copy">
            <h2>无法读取 Angelica 设置</h2>
            <p>{loadError ?? 'Host 暂时没有返回数据，请稍后再试。'}</p>
            <button
              type="button"
              className="ag-button-primary"
              onClick={() => {
                void refreshAll();
                refreshPing();
              }}
            >
              重新读取
            </button>
          </div>
        </div>
      </div>
    );
  }

  const counts = status.counts;
  const lastSync = status.lastSync;
  const lastSyncTime = lastSync ? formatIso(lastSync.at, status.timezone) : '尚无同步记录';
  const syncMode = formatSnapshotMode(
    lastSync?.mode ?? status.lastBatch?.meta?.mode ?? status.docker.lastSnapshotMode,
  );
  const cursorText = status.cursor ? formatTimestamp(status.cursor.updatedAt, status.timezone) : '—';
  const lastBatchText = status.lastBatch
    ? `#${status.lastBatch.id} · 读取 ${formatNumber(status.lastBatch.meta?.rowsRead ?? 0)} · 新增 ${formatNumber(status.lastBatch.meta?.inserted ?? 0)} · 更新 ${formatNumber(status.lastBatch.meta?.updated ?? 0)}`
    : '暂无写入批次';
  const observationRangeText = status.observationRange
    ? `${formatTimestamp(status.observationRange.firstTs, status.timezone)} – ${formatTimestamp(status.observationRange.lastTs, status.timezone)}`
    : '暂无观测';
  const activeSources = status.observationSources.filter((item) => item.count > 0);
  const activeSourceText =
    activeSources.length > 0
      ? activeSources
          .map((item) => `${sourceLabel(item.source)} ${formatNumber(item.count)} 条`)
          .join('、')
      : '暂无';
  const profileList = profiles?.profiles ?? [{ ...status.profile, active: true }];
  const activeProfile = profileList.find((profile) => profile.active) ?? profileList[0];
  const hostVersion = ping?.version ?? status.version;

  return (
    <div className="ag-settings" data-testid="angelica-settings-page">
      <header className="ag-settings-head">
        <div className="ag-settings-heading">
          <span className="ag-settings-eyebrow">SETTINGS</span>
          <h2 className="ag-settings-title">设置</h2>
          <p className="ag-settings-subtitle">
            同步、档案与 Host 诊断
            {lastLoadedAt ? ` · 读取于 ${formatTimestamp(lastLoadedAt, status.timezone)}` : ''}
          </p>
        </div>
        <div className="ag-settings-head-actions">
          {navigate ? (
            <button type="button" className="ag-text-button" onClick={() => navigate('data')}>
              全部数据
            </button>
          ) : null}
          <button
            type="button"
            className="ag-text-button"
            onClick={() => {
              void refreshAll();
              refreshPing();
            }}
            disabled={loading}
            data-testid="angelica-settings-refresh"
          >
            {loading ? '刷新中…' : '刷新'}
          </button>
        </div>
      </header>

      <div className="ag-settings-grid">
        <section className="ag-module" data-testid="angelica-settings-profiles">
          <header className="ag-module-header">
            <div className="ag-module-heading">
              <span className="ag-module-eyebrow">PROFILES</span>
              <h2 className="ag-module-title">档案</h2>
              <p className="ag-module-caption">
                {profileNameText(activeProfile ? activeProfile.displayName : status.profile.displayName)}
                {' · '}
                多档案接口已预留
              </p>
            </div>
          </header>
          <div className="ag-module-body">
            {profilesError ? (
              <p className="ag-settings-error" role="status">
                档案列表暂时无法读取：{profilesError}
              </p>
            ) : null}
            <ul className="ag-profile-list">
              {profileList.map((profile) => (
                <li key={profile.id} className={profile.active ? 'ag-profile-row is-active' : 'ag-profile-row'}>
                  <span className="ag-profile-avatar" aria-hidden="true">
                    {profileInitial(profile.displayName)}
                  </span>
                  <span className="ag-profile-copy">
                    <span className="ag-profile-name">{profileNameText(profile.displayName)}</span>
                    <span className="ag-profile-id">档案 ID：{profile.id}</span>
                  </span>
                  <span className="ag-settings-badge">{profile.active ? '当前' : '未启用'}</span>
                </li>
              ))}
            </ul>
            <p className="ag-settings-note">
              当前页面共 {formatNumber(profileList.length)} 个可读档案；多档案的数据隔离与切换将在后续增量提供，页面接口已按可扩展的方式预留。
              基本信息的编辑入口在个人总览右侧的“基本信息”卡片。
            </p>
          </div>
        </section>

        <section className="ag-module" data-testid="angelica-settings-sync">
          <header className="ag-module-header">
            <div className="ag-module-heading">
              <span className="ag-module-eyebrow">SYNC</span>
              <h2 className="ag-module-title">同步与轮询</h2>
              <p className="ag-module-caption">从 HiMe WatchExporter 读取观测快照，并控制后台轮询。</p>
            </div>
          </header>
          <div className="ag-module-body">
            <dl className="ag-kv-list">
              <div className="ag-kv-row">
                <dt>最近同步</dt>
                <dd>{lastSyncTime}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>同步方式</dt>
                <dd>{syncMode}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>游标时间</dt>
                <dd>{cursorText}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>上次批次</dt>
                <dd>{lastBatchText}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>Docker CLI</dt>
                <dd>{status.docker.cliAvailable ? '可用' : '不可用（使用宿主文件快照）'}</dd>
              </div>
            </dl>
            {lastSync?.skipped ? (
              <div className="ag-sync-note">上次同步未执行：{lastSync.reason ?? '当前不可用'}</div>
            ) : null}
            <div className="ag-sync-actions">
              <button
                type="button"
                className="ag-button-primary"
                onClick={() => void handleSync()}
                disabled={syncing}
                data-testid="angelica-settings-sync-button"
              >
                {syncing ? (
                  <>
                    <span className="ag-spinner" aria-hidden="true" />
                    同步中
                  </>
                ) : syncDone ? (
                  '已完成'
                ) : (
                  '立即同步'
                )}
              </button>
              <span className="ag-sync-caption">读取 watch.db 的增量记录</span>
            </div>
            <div className="ag-switch-row">
              <div className="ag-switch-copy">
                <span className="ag-switch-title">后台轮询</span>
                <span className="ag-switch-caption">
                  每 {formatPollSeconds(status.watchPollSeconds)} 检查一次 watch.db；当前状态：
                  {pollingEnabled ? '已开启' : '已暂停'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pollingEnabled}
                aria-label="后台轮询开关"
                className="ag-switch"
                onClick={() => void togglePolling()}
                disabled={pollingBusy}
                data-testid="angelica-settings-polling"
              >
                <span className="ag-switch-thumb" />
              </button>
            </div>
          </div>
        </section>

        <section className="ag-module" data-testid="angelica-settings-diagnostics">
          <header className="ag-module-header">
            <div className="ag-module-heading">
              <span className="ag-module-eyebrow">HOST</span>
              <h2 className="ag-module-title">存储与诊断</h2>
              <p className="ag-module-caption">只读诊断信息；不会修改数据库或同步配置。</p>
            </div>
          </header>
          <div className="ag-module-body">
            <dl className="ag-kv-list">
              <div className="ag-kv-row">
                <dt>数据库文件</dt>
                <dd>{status.database.exists ? '已连接' : '未找到'}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>文件大小</dt>
                <dd>{formatBytes(status.database.sizeBytes)}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>Host 版本</dt>
                <dd>{hostVersion}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>schema / API</dt>
                <dd>v{status.schemaVersion} / v{status.apiVersion}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>数据时区</dt>
                <dd>{status.timezone} · {formatTimezoneOffset(status.timezone)}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>指标</dt>
                <dd>
                  {formatNumber(counts.conceptsActive)} 启用 · {formatNumber(counts.conceptsPending)} 待审核 ·{' '}
                  {formatNumber(counts.conceptsRetired)} 停用
                </dd>
              </div>
              <div className="ag-kv-row">
                <dt>来源 / 批次</dt>
                <dd>
                  {formatNumber(counts.sources)} 个 / {formatNumber(counts.importBatches)} 批
                </dd>
              </div>
              <div className="ag-kv-row">
                <dt>观测范围</dt>
                <dd>{observationRangeText}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>数据源</dt>
                <dd>{activeSourceText}</dd>
              </div>
            </dl>
            <div className="ag-settings-path">
              <span className="ag-settings-path-label">数据库路径</span>
              <code>{status.database.path}</code>
            </div>
          </div>
        </section>

        <section className="ag-module" data-testid="angelica-settings-about">
          <header className="ag-module-header">
            <div className="ag-module-heading">
              <span className="ag-module-eyebrow">ABOUT</span>
              <h2 className="ag-module-title">界面与扩展</h2>
              <p className="ag-module-caption">Angelica 是 DSH 的健康数据插件；本页只展示真实 Host 数据。</p>
            </div>
          </header>
          <div className="ag-module-body">
            <dl className="ag-kv-list">
              <div className="ag-kv-row">
                <dt>插件</dt>
                <dd>{status.plugin}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>面板版本</dt>
                <dd>UI-4 · v{hostVersion}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>当前档案</dt>
                <dd>{status.profile.displayName}</dd>
              </div>
              <div className="ag-kv-row">
                <dt>写入</dt>
                <dd>观测层只读；健康自测、饮食与运动手动记录在对应页面维护</dd>
              </div>
            </dl>
            <p className="ag-settings-note">
              扩展接口：registerPage / registerVisualization / registerWidget。可视化与部件注册表目前未注册具体实现，数据接入仍以 Host API 为准。
            </p>
            <div className="ag-settings-actions">
              {navigate ? (
                <>
                  <button type="button" className="ag-text-button" onClick={() => navigate('health')}>
                    返回健康
                  </button>
                  <button type="button" className="ag-text-button" onClick={() => navigate('data')}>
                    打开全部数据
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </section>
      </div>

      <footer className="ag-footnote">
        <span>数据源：{activeSourceText} · Angelica SQLite</span>
        <span>
          schema v{status.schemaVersion} · {status.timezone} · Host v{hostVersion}
        </span>
      </footer>
      {toast ? (
        <div className="ag-toast" data-kind={toast.kind} role="status" aria-live="polite">
          <span className="ag-toast-dot" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
