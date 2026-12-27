import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AngelicaApi, AngelicaPing, AngelicaStatus } from './api.js';
import type { AngelicaClientRegistry, PageProps } from './registry.js';
import { listPages, pagePlacement } from './registry.js';
import { EmptyState } from './ui.js';
import { HealthCoachChatRail, type HealthCoachChatPrefill } from './health-coach-chat.js';
import {
  HEALTH_COACH_AGENT_PRESET,
  clearHealthCoachStoredSessionId,
  getHealthCoachSessions,
  healthCoachErrorText,
  isHealthCoachSessionAvailable,
  readHealthCoachStoredSessionId,
  resolveHealthCoachWorkspaceId,
  storeHealthCoachStoredSessionId,
} from './health-coach.js';

export interface AngelicaAppProps {
  registry: AngelicaClientRegistry;
  api: AngelicaApi;
}

const STATUS_POLL_MS = 30_000;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function GearIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M8.6 1.8h2.8l.5 2.1c.5.2 1 .4 1.4.7l2-.8 1.4 2.4-1.6 1.4c.1.3.1.6.1.9s0 .6-.1.9l1.6 1.4-1.4 2.4-2-.8c-.4.3-.9.5-1.4.7l-.5 2.1H8.6l-.5-2.1c-.5-.2-1-.4-1.4-.7l-2 .8-1.4-2.4 1.6-1.4c-.1-.3-.1-.6-.1-.9s0-.6.1-.9L3.3 7.2l1.4-2.4 2 .8c.4-.3.9-.5 1.4-.7l.5-2.1Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10.6" r="2.3" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function HealthCoachIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M9.4 2.6c.4 3.3 1.8 4.7 5.1 5.1-3.3.4-4.7 1.8-5.1 5.1-.4-3.3-1.8-4.7-5.1-5.1 3.3-.4 4.7-1.8 5.1-5.1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M15.1 13.1c.2 1.5.8 2.1 2.3 2.3-1.5.2-2.1.8-2.3 2.3-.2-1.5-.8-2.1-2.3-2.3 1.5-.2 2.1-.8 2.3-2.3Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AngelicaApp({ registry, api }: AngelicaAppProps) {
  const pages = useMemo(() => listPages(registry), [registry]);
  const primaryPages = useMemo(
    () => pages.filter((page) => pagePlacement(page) === 'primary'),
    [pages],
  );
  const morePages = useMemo(
    () => pages.filter((page) => pagePlacement(page) === 'more'),
    [pages],
  );
  const settingsPage = useMemo(
    () => pages.find((page) => pagePlacement(page) === 'system'),
    [pages],
  );
  const contentPages = useMemo(
    () => [...primaryPages, ...morePages],
    [primaryPages, morePages],
  );
  const [activeId, setActiveId] = useState(
    () => primaryPages[0]?.id ?? contentPages[0]?.id ?? '',
  );
  const [ping, setPing] = useState<AngelicaPing | null>(null);
  const [pingLoading, setPingLoading] = useState(true);
  const [pingError, setPingError] = useState<string | null>(null);
  const [status, setStatus] = useState<AngelicaStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [healthCoachOpen, setHealthCoachOpen] = useState(false);
  const [healthCoachSessionId, setHealthCoachSessionId] = useState<string | null>(() => {
    const stored = readHealthCoachStoredSessionId();
    if (!stored) return null;
    const list = getHealthCoachSessions()?.list;
    const snapshot = list?.getSnapshot();
    return snapshot?.phase === 'ready' && isHealthCoachSessionAvailable(snapshot, stored)
      ? stored
      : null;
  });
  const [healthCoachCreating, setHealthCoachCreating] = useState(false);
  const [healthCoachCreateError, setHealthCoachCreateError] = useState<string | null>(null);
  const [healthCoachRestoreNotice, setHealthCoachRestoreNotice] = useState<string | null>(null);
  const [healthCoachPrefill, setHealthCoachPrefill] = useState<HealthCoachChatPrefill | null>(null);
  const [coachLayout, setCoachLayout] = useState({ compact: false, tight: false });
  const healthCoachPrefillIdRef = useRef(0);
  const requestId = useRef(0);
  const statusRequestId = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const settingsPanelRef = useRef<HTMLDivElement>(null);
  const settingsCloseRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const healthCoachCreateRef = useRef<Promise<void> | null>(null);
  const healthCoachSessionIdRef = useRef<string | null>(healthCoachSessionId);

  const refreshPing = useCallback(() => {
    const current = ++requestId.current;
    setPingLoading(true);
    setPingError(null);
    api
      .ping()
      .then((value) => {
        if (requestId.current !== current) return;
        setPing(value);
        setPingLoading(false);
      })
      .catch((error: unknown) => {
        if (requestId.current !== current) return;
        setPing(null);
        setPingError(errorText(error));
        setPingLoading(false);
      });
  }, [api]);

  const refreshStatus = useCallback(
    async (options?: { silent?: boolean }): Promise<void> => {
      const silent = options?.silent ?? false;
      const current = ++statusRequestId.current;
      if (!silent) {
        setStatusLoading(true);
        setStatusError(null);
      }
      try {
        const next = await api.status();
        if (statusRequestId.current !== current) return;
        setStatus(next);
        setStatusError(null);
      } catch (error: unknown) {
        if (statusRequestId.current !== current) return;
        setStatusError(errorText(error));
      } finally {
        if (statusRequestId.current === current && !silent) setStatusLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    refreshPing();
    return () => {
      requestId.current += 1;
    };
  }, [refreshPing]);

  useEffect(() => {
    void refreshStatus();
    return () => {
      statusRequestId.current += 1;
    };
  }, [refreshStatus]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshStatus({ silent: true });
    }, STATUS_POLL_MS);
    return () => window.clearInterval(timer);
  }, [refreshStatus]);

  useEffect(() => {
    if (contentPages.length === 0) {
      if (activeId !== '') setActiveId('');
      return;
    }
    if (!contentPages.some((page) => page.id === activeId)) {
      setActiveId(primaryPages[0]?.id ?? contentPages[0].id);
    }
  }, [activeId, contentPages, primaryPages]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setCompact(false);
  }, [activeId]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const update = (): void => {
      const width = element.clientWidth;
      const next = { compact: width < 980, tight: width < 820 };
      setCoachLayout((current) =>
        current.compact === next.compact && current.tight === next.tight ? current : next,
      );
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!settingsPage && settingsOpen) setSettingsOpen(false);
  }, [settingsOpen, settingsPage]);

  useEffect(() => {
    if (!settingsOpen || !settingsPage) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => settingsCloseRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setSettingsOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = settingsPanelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || !panel.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !panel.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown);
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      if (previous?.isConnected) previous.focus();
    };
  }, [settingsOpen, settingsPage]);

  const handleScroll = useCallback(() => {
    const next = (scrollRef.current?.scrollTop ?? 0) > 24;
    setCompact((previous) => (previous === next ? previous : next));
  }, []);

  const clearHealthCoachPrefill = useCallback(() => {
    setHealthCoachPrefill(null);
  }, []);

  const openSettings = useCallback(() => {
    if (!settingsPage) return;
    setHealthCoachOpen(false);
    setHealthCoachPrefill(null);
    setSettingsOpen(true);
  }, [settingsPage]);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const setHealthCoachSession = useCallback((sessionId: string | null): void => {
    healthCoachSessionIdRef.current = sessionId;
    setHealthCoachSessionId(sessionId);
    setHealthCoachRestoreNotice(null);
    if (sessionId) storeHealthCoachStoredSessionId(sessionId);
    else clearHealthCoachStoredSessionId();
  }, []);

  const createHealthCoachSession = useCallback((): void => {
    if (healthCoachCreateRef.current) return;
    const sessions = getHealthCoachSessions();
    if (!sessions) {
      setHealthCoachCreateError('DSH 会话服务不可用');
      return;
    }
    setHealthCoachCreating(true);
    setHealthCoachCreateError(null);
    try {
      const pending = resolveHealthCoachWorkspaceId()
        .then((workspaceId) =>
          sessions.create({
            workspaceId,
            agentPreset: HEALTH_COACH_AGENT_PRESET,
          }),
        )
        .then((sessionId) => {
          setHealthCoachSession(sessionId);
        })
        .catch((error: unknown) => {
          setHealthCoachCreateError(healthCoachErrorText(error));
        })
        .finally(() => {
          healthCoachCreateRef.current = null;
          setHealthCoachCreating(false);
        });
      healthCoachCreateRef.current = pending;
    } catch (error) {
      setHealthCoachCreateError(healthCoachErrorText(error));
      setHealthCoachCreating(false);
    }
  }, [setHealthCoachSession]);

  const openHealthCoach = useCallback(
    (prefill?: string, options?: { autoSend?: boolean }): void => {
      setSettingsOpen(false);
      setHealthCoachOpen(true);
      const text = prefill?.trim() ?? '';
      if (!text) {
        setHealthCoachPrefill(null);
        return;
      }
      healthCoachPrefillIdRef.current += 1;
      setHealthCoachPrefill({
        id: healthCoachPrefillIdRef.current,
        text,
        autoSend: options?.autoSend === true,
      });
    },
    [],
  );

  const toggleHealthCoach = useCallback((): void => {
    if (healthCoachOpen) {
      setHealthCoachOpen(false);
      setHealthCoachPrefill(null);
      return;
    }
    setSettingsOpen(false);
    setHealthCoachOpen(true);
    setHealthCoachPrefill(null);
  }, [healthCoachOpen]);

  const retryHealthCoachSession = useCallback((): void => {
    createHealthCoachSession();
  }, [createHealthCoachSession]);

  const selectHealthCoachConversation = useCallback((nextSessionId: string): void => {
    if (!nextSessionId) return;
    setHealthCoachCreateError(null);
    setHealthCoachSession(nextSessionId);
  }, [setHealthCoachSession]);

  const startNewHealthCoachConversation = useCallback((): void => {
    setHealthCoachCreateError(null);
    createHealthCoachSession();
  }, [createHealthCoachSession]);

  useEffect(() => {
    if (!readHealthCoachStoredSessionId()) return;
    if (healthCoachSessionIdRef.current) return;
    const list = getHealthCoachSessions()?.list;
    if (!list) return;
    let resolved = false;
    const restoreHealthCoachSession = (): void => {
      if (resolved) return;
      const snapshot = list.getSnapshot();
      if (snapshot.phase !== 'ready') return;
      resolved = true;
      if (healthCoachSessionIdRef.current) return;
      const stored = readHealthCoachStoredSessionId();
      if (!stored) return;
      if (!isHealthCoachSessionAvailable(snapshot, stored)) {
        clearHealthCoachStoredSessionId();
        setHealthCoachRestoreNotice('上次的 Angelica 会话已不可用，请开始新对话或从历史记录打开。');
        return;
      }
      setHealthCoachSession(stored);
    };
    restoreHealthCoachSession();
    return list.subscribe(restoreHealthCoachSession);
  }, [setHealthCoachSession]);

  useEffect(() => {
    if (!healthCoachOpen) return;
    if (healthCoachSessionIdRef.current) return;
    if (healthCoachCreateRef.current) return;
    if (healthCoachCreating) return;
    if (healthCoachCreateError) return;
    if (healthCoachRestoreNotice) return;
    const stored = readHealthCoachStoredSessionId();
    const sessions = getHealthCoachSessions();
    if (stored && sessions?.list) return;
    createHealthCoachSession();
  }, [
    createHealthCoachSession,
    healthCoachCreateError,
    healthCoachCreating,
    healthCoachOpen,
    healthCoachRestoreNotice,
  ]);

  const closeHealthCoach = useCallback((): void => {
    setHealthCoachOpen(false);
    setHealthCoachPrefill(null);
  }, []);

  const navigate = useCallback(
    (pageId: string) => {
      const targetId = pageId;
      if (targetId === 'settings') {
        openSettings();
        return;
      }
      if (!contentPages.some((page) => page.id === targetId)) return;
      setSettingsOpen(false);
      setActiveId(targetId);
    },
    [contentPages, openSettings],
  );

  const notifyDataChanged = useCallback(() => {
    void refreshStatus({ silent: true });
  }, [refreshStatus]);

  const activePage = contentPages.find((page) => page.id === activeId) ?? contentPages[0];
  const ActivePage = activePage?.component;
  const SettingsComponent = settingsPage?.component;
  const activeTabId = activePage
    ? pagePlacement(activePage) === 'primary'
      ? activePage.id
      : primaryPages.find((page) => page.id === 'more')?.id ?? ''
    : '';
  const panelId = activeTabId ? `angelica-panel-${activeTabId}` : 'angelica-panel';

  const connectionState =
    statusError || (!status && pingError)
      ? 'error'
      : (statusLoading && !status) || (pingLoading && !status)
        ? 'loading'
        : 'ok';
  const connectionText =
    connectionState === 'error'
      ? statusError ?? pingError ?? 'Host 状态异常'
      : connectionState === 'loading'
        ? '正在连接 Host'
        : status
          ? `Host 已连接 · v${status.version} · schema v${status.schemaVersion} · ${
              status.pollingEnabled ? '自动同步开启' : '自动同步关闭'
            }`
          : 'Host 状态未知';
  const profileName = status?.profile.displayName?.trim() || '未设置';
  const profileInitial = Array.from(profileName)[0] ?? 'A';
  const profileTitle = settingsPage
    ? `${connectionText} · 打开档案与设置`
    : connectionText;

  const pageProps: PageProps = {
    api,
    ping,
    pingLoading,
    pingError,
    refreshPing,
    navigate,
    openHealthCoach,
    openSettings: settingsPage ? openSettings : undefined,
    morePages,
    notifyDataChanged,
  };
  const rootClassName = [
    'angelica-root',
    healthCoachOpen ? 'has-health-coach' : '',
    healthCoachOpen && coachLayout.compact ? 'is-coach-compact' : '',
    healthCoachOpen && coachLayout.tight ? 'is-coach-tight' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClassName} data-dsh-angelica-view="v1.0">
      <div
        className={settingsOpen ? 'angelica-scroll is-settings-open' : 'angelica-scroll'}
        ref={scrollRef}
        onScroll={handleScroll}
        aria-hidden={settingsOpen ? true : undefined}
      >
        <header className={compact ? 'angelica-topbar is-compact' : 'angelica-topbar'}>
          <div className="angelica-topbar-inner">
            <div className="angelica-brand">
              <span className="angelica-brand-mark" aria-hidden="true">
                A
              </span>
              <span className="angelica-brand-copy">
                <span className="angelica-brand-name">Angelica</span>
                <span className="angelica-brand-sub">个人健康数据中枢</span>
              </span>
            </div>

            <nav className="angelica-tabs angelica-nav-tabs" role="tablist" aria-label="Angelica 目录">
              {primaryPages.map((page) => {
                const Icon = page.icon;
                const selected = page.id === activeTabId;
                return (
                  <button
                    key={page.id}
                    id={`angelica-tab-${page.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={selected ? panelId : `angelica-panel-${page.id}`}
                    className={selected ? 'angelica-tab is-active' : 'angelica-tab'}
                    onClick={() => {
                      setSettingsOpen(false);
                      setActiveId(page.id);
                    }}
                  >
                    {Icon ? (
                      <span className="angelica-tab-icon" aria-hidden="true">
                        <Icon size={15} />
                      </span>
                    ) : null}
                    <span>{page.title}</span>
                  </button>
                );
              })}
            </nav>

            <div className="angelica-topbar-actions">
              <button
                type="button"
                className={
                  healthCoachOpen
                    ? 'angelica-health-coach-button is-active'
                    : 'angelica-health-coach-button'
                }
                onClick={toggleHealthCoach}
                aria-label={healthCoachOpen ? '收起 Angelica' : '打开 Angelica'}
                aria-expanded={healthCoachOpen}
                aria-controls="angelica-coach-rail"
                title={healthCoachOpen ? '收起 Angelica' : 'Angelica'}
                data-testid="health-coach-open"
              >
                <HealthCoachIcon />
                <span className="angelica-health-coach-label">Angelica</span>
              </button>
              <button
                type="button"
                className="angelica-profile-button"
                onClick={openSettings}
                disabled={!settingsPage}
                title={profileTitle}
                aria-label={`${profileName}，${connectionText}${settingsPage ? '，打开设置' : ''}`}
              >
                <span className="angelica-profile-avatar" aria-hidden="true">
                  {profileInitial}
                </span>
                <span className="angelica-profile-name">{profileName}</span>
                <span
                  className="angelica-profile-dot"
                  data-state={connectionState}
                  aria-hidden="true"
                  title={connectionText}
                />
              </button>
              <button
                type="button"
                className="angelica-gear-button"
                onClick={openSettings}
                disabled={!settingsPage}
                aria-label="打开设置"
                title="设置 · 同步 · 诊断"
              >
                <GearIcon />
              </button>
            </div>
          </div>
        </header>

        <div className="angelica-content">
          {ActivePage && activePage ? (
            <div className="angelica-workspace">
              <main className="angelica-stage">
                <section
                  id={panelId}
                  role="tabpanel"
                  aria-labelledby={activeTabId ? `angelica-tab-${activeTabId}` : undefined}
                  className="angelica-page"
                >
                  <ActivePage {...pageProps} />
                </section>
              </main>
            </div>
          ) : (
            <div className="angelica-card">
              <EmptyState title="还没有注册页面">
                <p>通过页面注册表添加内容。</p>
              </EmptyState>
            </div>
          )}
        </div>
      </div>

      {healthCoachOpen ? (
        <HealthCoachChatRail
          sessionId={healthCoachSessionId}
          creating={healthCoachCreating}
          createError={healthCoachCreateError}
          restoreNotice={healthCoachRestoreNotice}
          prefill={healthCoachPrefill}
          onPrefillConsumed={clearHealthCoachPrefill}
          onClose={closeHealthCoach}
          onNewConversation={startNewHealthCoachConversation}
          onRetryCreate={retryHealthCoachSession}
          onSelectConversation={selectHealthCoachConversation}
        />
      ) : null}

      {settingsOpen && settingsPage && SettingsComponent ? (
        <div className="angelica-settings-layer">
          <div
            className="angelica-settings-backdrop"
            aria-hidden="true"
            onClick={closeSettings}
          />
          <aside
            className="angelica-settings-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="设置"
          >
            <div className="angelica-settings-panel" ref={settingsPanelRef}>
              <header className="angelica-settings-bar">
                <span className="ag-panel-eyebrow">SYSTEM</span>
                <button
                  type="button"
                  className="angelica-settings-close"
                  onClick={closeSettings}
                  ref={settingsCloseRef}
                >
                  关闭
                </button>
              </header>
              <div className="angelica-settings-panel-body">
                <SettingsComponent {...pageProps} />
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
