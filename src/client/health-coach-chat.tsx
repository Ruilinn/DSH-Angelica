import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  getHealthCoachSessions,
  healthCoachToolLabel,
  readHealthCoachConversationHistory,
  type HealthCoachConversationHistory,
} from './health-coach.js';
import { HealthCoachMarkdown } from './health-coach-markdown.js';
import { useHealthCoachRailSession } from './health-coach-rail-session.js';

export interface HealthCoachChatPrefill {
  id: number;
  text: string;
  autoSend?: boolean;
}

export interface HealthCoachChatRailProps {
  sessionId: string | null;
  creating: boolean;
  createError: string | null;
  restoreNotice: string | null;
  prefill?: HealthCoachChatPrefill | null;
  onPrefillConsumed?: () => void;
  onClose: () => void;
  onNewConversation: () => void;
  onRetryCreate: () => void;
  onSelectConversation: (sessionId: string) => void;
}

type HealthCoachRailTab = 'chat' | 'history';

const HEALTH_COACH_RAIL_TAB_STORAGE_KEY = 'angelica.health-coach.rail-tab';
const HEALTH_COACH_RAIL_WIDTH_STORAGE_KEY = 'angelica.health-coach.rail-width';
const HEALTH_COACH_RAIL_MIN_WIDTH = 320;
const HEALTH_COACH_RAIL_MAX_WIDTH = 720;
const HEALTH_COACH_RAIL_DOCKED_CONTENT_MIN_WIDTH = 520;
const HEALTH_COACH_RAIL_OVERLAY_GAP = 24;
const HEALTH_COACH_RAIL_NARROW_BREAKPOINT = 600;
const HEALTH_COACH_RAIL_KEYBOARD_STEP = 16;
const HEALTH_COACH_RAIL_KEYBOARD_LARGE_STEP = 64;

interface HealthCoachRailLimits {
  min: number;
  max: number;
  disabled: boolean;
}

function clampHealthCoachRailWidth(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readHealthCoachRailTab(): HealthCoachRailTab {
  try {
    return window.localStorage.getItem(HEALTH_COACH_RAIL_TAB_STORAGE_KEY) === 'history'
      ? 'history'
      : 'chat';
  } catch {
    return 'chat';
  }
}

function storeHealthCoachRailTab(tab: HealthCoachRailTab): void {
  try {
    window.localStorage.setItem(HEALTH_COACH_RAIL_TAB_STORAGE_KEY, tab);
  } catch {
    // The tab still applies for this mount when local storage is unavailable.
  }
}

function readHealthCoachRailWidth(): number | null {
  try {
    const raw = window.localStorage.getItem(HEALTH_COACH_RAIL_WIDTH_STORAGE_KEY);
    if (typeof raw !== 'string' || raw.trim().length === 0) return null;
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;
    return clampHealthCoachRailWidth(
      value,
      HEALTH_COACH_RAIL_MIN_WIDTH,
      HEALTH_COACH_RAIL_MAX_WIDTH,
    );
  } catch {
    return null;
  }
}

function storeHealthCoachRailWidth(value: number): void {
  if (!Number.isFinite(value)) return;
  const rounded = Math.round(
    clampHealthCoachRailWidth(value, HEALTH_COACH_RAIL_MIN_WIDTH, HEALTH_COACH_RAIL_MAX_WIDTH),
  );
  try {
    window.localStorage.setItem(HEALTH_COACH_RAIL_WIDTH_STORAGE_KEY, String(rounded));
  } catch {
    // The width still applies for this mount when local storage is unavailable.
  }
}

function clearHealthCoachRailWidth(): void {
  try {
    window.localStorage.removeItem(HEALTH_COACH_RAIL_WIDTH_STORAGE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

function measureHealthCoachRailLimits(rail: HTMLElement): HealthCoachRailLimits {
  if (window.matchMedia(`(max-width: ${HEALTH_COACH_RAIL_NARROW_BREAKPOINT}px)`).matches) {
    return {
      min: HEALTH_COACH_RAIL_MIN_WIDTH,
      max: HEALTH_COACH_RAIL_MIN_WIDTH,
      disabled: true,
    };
  }

  const parentWidth = rail.parentElement?.clientWidth ?? 0;
  if (!(parentWidth > 0)) {
    return {
      min: HEALTH_COACH_RAIL_MIN_WIDTH,
      max: HEALTH_COACH_RAIL_MAX_WIDTH,
      disabled: true,
    };
  }

  const overlay = window.getComputedStyle(rail).position === 'absolute';
  const available = overlay
    ? parentWidth - HEALTH_COACH_RAIL_OVERLAY_GAP
    : parentWidth - HEALTH_COACH_RAIL_DOCKED_CONTENT_MIN_WIDTH;
  const max = Math.max(
    HEALTH_COACH_RAIL_MIN_WIDTH,
    Math.min(HEALTH_COACH_RAIL_MAX_WIDTH, Math.floor(available)),
  );
  return {
    min: HEALTH_COACH_RAIL_MIN_WIDTH,
    max,
    disabled: max <= HEALTH_COACH_RAIL_MIN_WIDTH,
  };
}

function useHealthCoachConversationHistory(): HealthCoachConversationHistory {
  const [history, setHistory] = useState<HealthCoachConversationHistory>({
    phase: 'pending',
    conversations: [],
  });

  useEffect(() => {
    const list = getHealthCoachSessions()?.list;
    if (!list) {
      setHistory({ phase: 'unavailable', conversations: [] });
      return;
    }
    const publish = (): void => {
      setHistory(readHealthCoachConversationHistory(list.getSnapshot()));
    };
    publish();
    return list.subscribe(publish);
  }, []);

  return history;
}

function formatHealthCoachConversationTime(updatedAt: number): string {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return '';
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function HealthCoachChatRail({
  sessionId,
  creating,
  createError,
  restoreNotice,
  prefill,
  onPrefillConsumed,
  onClose,
  onNewConversation,
  onRetryCreate,
  onSelectConversation,
}: HealthCoachChatRailProps) {
  const conversationHistory = useHealthCoachConversationHistory();
  const session = useHealthCoachRailSession(sessionId);
  const [draft, setDraft] = useState('');
  const [activeTab, setActiveTab] = useState<HealthCoachRailTab>(() => readHealthCoachRailTab());
  const [storedRailWidth, setStoredRailWidth] = useState<number | null>(() =>
    readHealthCoachRailWidth(),
  );
  const [railLimits, setRailLimits] = useState<HealthCoachRailLimits>(() => ({
    min: HEALTH_COACH_RAIL_MIN_WIDTH,
    max: HEALTH_COACH_RAIL_MAX_WIDTH,
    disabled: true,
  }));
  const [railWidth, setRailWidth] = useState(0);
  const [resizingRail, setResizingRail] = useState(false);
  const railRef = useRef<HTMLElement>(null);
  const chatBodyRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const consumedPrefillIdRef = useRef<number | null>(null);
  const railWidthRef = useRef<number | null>(storedRailWidth);
  const railDragRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    moved: boolean;
  } | null>(null);
  const effectiveRailWidth =
    storedRailWidth === null || railLimits.disabled
      ? null
      : clampHealthCoachRailWidth(storedRailWidth, railLimits.min, railLimits.max);
  const railStyle =
    effectiveRailWidth === null
      ? undefined
      : ({ '--ag-coach-width': `${effectiveRailWidth}px` } as CSSProperties);

  const selectTab = (tab: HealthCoachRailTab): void => {
    setActiveTab(tab);
    storeHealthCoachRailTab(tab);
  };

  const handleNewConversation = (): void => {
    if (creating) return;
    setDraft('');
    selectTab('chat');
    onNewConversation();
  };

  const handleSelectConversation = (nextSessionId: string): void => {
    if (creating) return;
    setDraft('');
    selectTab('chat');
    onSelectConversation(nextSessionId);
  };

  const handleRailResizeStart = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (railLimits.disabled || event.isPrimary === false) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rail = railRef.current;
    if (!rail) return;
    const startWidth = rail.getBoundingClientRect().width;
    if (!Number.isFinite(startWidth) || startWidth <= 0) return;

    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a best-effort enhancement; dragging still works while hovering.
    }
    railDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth,
      moved: false,
    };
    setResizingRail(true);
  };

  const handleRailResizeMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = railDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || railLimits.disabled) return;
    const deltaX = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(deltaX) < 2) return;
    drag.moved = true;
    const nextWidth = clampHealthCoachRailWidth(
      drag.startWidth - deltaX,
      railLimits.min,
      railLimits.max,
    );
    if (nextWidth === railWidthRef.current) return;
    railWidthRef.current = nextWidth;
    setStoredRailWidth(nextWidth);
  };

  const handleRailResizeEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = railDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved && railWidthRef.current !== null) {
      storeHealthCoachRailWidth(railWidthRef.current);
    }
    railDragRef.current = null;
    setResizingRail(false);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore a capture that was already released.
    }
  };

  const handleRailLostPointerCapture = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = railDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved && railWidthRef.current !== null) {
      storeHealthCoachRailWidth(railWidthRef.current);
    }
    railDragRef.current = null;
    setResizingRail(false);
  };

  const handleRailResizeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (railLimits.disabled) return;
    const currentWidth = railRef.current?.getBoundingClientRect().width ?? railWidth;
    const step = event.shiftKey
      ? HEALTH_COACH_RAIL_KEYBOARD_LARGE_STEP
      : HEALTH_COACH_RAIL_KEYBOARD_STEP;
    let nextWidth: number | null = null;
    if (event.key === 'ArrowLeft') nextWidth = currentWidth + step;
    else if (event.key === 'ArrowRight') nextWidth = currentWidth - step;
    else if (event.key === 'Home') nextWidth = railLimits.min;
    else if (event.key === 'End') nextWidth = railLimits.max;
    else return;

    event.preventDefault();
    const clamped = clampHealthCoachRailWidth(nextWidth, railLimits.min, railLimits.max);
    if (clamped === railWidthRef.current) return;
    railWidthRef.current = clamped;
    setStoredRailWidth(clamped);
    storeHealthCoachRailWidth(clamped);
  };

  const resetRailWidth = (): void => {
    railWidthRef.current = null;
    setStoredRailWidth(null);
    clearHealthCoachRailWidth();
  };

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const update = (): void => {
      const nextLimits = measureHealthCoachRailLimits(rail);
      setRailLimits((previous) =>
        previous.min === nextLimits.min &&
        previous.max === nextLimits.max &&
        previous.disabled === nextLimits.disabled
          ? previous
          : nextLimits,
      );
      const measured = rail.getBoundingClientRect().width;
      const nextWidth = Number.isFinite(measured) ? Math.round(measured) : 0;
      setRailWidth((previous) => (previous === nextWidth ? previous : nextWidth));
    };

    update();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      observer.observe(rail);
      if (rail.parentElement) observer.observe(rail.parentElement);
    }
    window.addEventListener('resize', update);
    const narrowMedia = window.matchMedia(
      `(max-width: ${HEALTH_COACH_RAIL_NARROW_BREAKPOINT}px)`,
    );
    narrowMedia.addEventListener('change', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      narrowMedia.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    if (!resizingRail) return;
    const { body } = document;
    const previousCursor = body.style.cursor;
    const previousUserSelect = body.style.userSelect;
    body.style.cursor = 'col-resize';
    body.style.userSelect = 'none';
    return () => {
      body.style.cursor = previousCursor;
      body.style.userSelect = previousUserSelect;
    };
  }, [resizingRail]);

  useEffect(() => {
    setDraft('');
  }, [sessionId]);

  useEffect(() => {
    const input = chatInputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    const nextHeight = Math.min(132, Math.max(42, input.scrollHeight));
    input.style.height = `${nextHeight}px`;
  }, [draft, session.phase]);

  useEffect(() => {
    if (activeTab !== 'chat') return;
    const body = chatBodyRef.current;
    if (!body) return;
    body.scrollTop = body.scrollHeight;
  }, [
    activeTab,
    sessionId,
    session.messages,
    session.liveText,
    session.running,
    session.sending,
    session.stopping,
    session.alert,
    session.lastToolName,
    session.approval,
    session.phase,
  ]);

  const currentConversation =
    sessionId === null
      ? undefined
      : conversationHistory.conversations.find(
          (conversation) => conversation.sessionId === sessionId,
        );

  const chatReady =
    activeTab === 'chat' &&
    !creating &&
    !createError &&
    sessionId !== null &&
    session.phase === 'ready';
  const approval = session.approval;
  const approvalReason = approval
    ? approval.displayReason?.trim() ||
      approval.reason?.trim() ||
      '该操作需要写入或修改本地健康数据。'
    : '';
  const approvalTool = approval
    ? healthCoachToolLabel(approval.toolName) || approval.toolName
    : '';
  const inputDisabled = session.stopping || Boolean(approval);
  const sendDisabled =
    !chatReady || inputDisabled || session.sending || draft.trim().length === 0;

  useEffect(() => {
    if (!prefill || consumedPrefillIdRef.current === prefill.id) return;
    if (activeTab !== 'chat') {
      setActiveTab('chat');
      storeHealthCoachRailTab('chat');
      return;
    }
    if (!chatReady) return;
    if (prefill.autoSend) {
      if (inputDisabled || session.sending || session.running) return;
      consumedPrefillIdRef.current = prefill.id;
      onPrefillConsumed?.();
      void session.send(prefill.text);
      return;
    }
    consumedPrefillIdRef.current = prefill.id;
    setDraft(prefill.text);
    onPrefillConsumed?.();
    window.requestAnimationFrame(() => {
      const input = chatInputRef.current;
      if (!input) return;
      input.focus();
      const end = input.value.length;
      input.setSelectionRange(end, end);
    });
  }, [activeTab, chatReady, inputDisabled, onPrefillConsumed, prefill, session]);

  let progress: string | null = null;
  if (chatReady) {
    const toolLabel = session.lastToolName ? healthCoachToolLabel(session.lastToolName) : '';
    if (session.stopping) progress = '正在停止…';
    else if (session.running) {
      progress = toolLabel
        ? `正在处理：${toolLabel}…`
        : session.liveText
          ? '正在生成回复…'
          : '正在思考…';
    } else if (session.sending) {
      progress = '正在发送…';
    }
  }

  const handleSend = async (): Promise<void> => {
    if (sendDisabled) return;
    const text = draft;
    const sent = await session.send(text);
    if (sent) setDraft((current) => (current === text ? '' : current));
  };

  const handleChatInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void handleSend();
  };

  let chatBody: ReactNode;
  if (creating) {
    chatBody = (
      <div className="ag-health-chat-state" role="status">
        <span className="ag-health-spinner" aria-hidden="true" />
        <p className="ag-health-chat-state-text">正在准备 Angelica 会话…</p>
      </div>
    );
  } else if (createError) {
    chatBody = (
      <div className="ag-health-chat-state" role="alert">
        <h3 className="ag-health-chat-state-title">无法创建 Angelica 会话</h3>
        <p className="ag-health-chat-state-text">{createError}</p>
        <button
          type="button"
          className="ag-text-button"
          onClick={onRetryCreate}
          data-testid="health-coach-retry-create"
        >
          重试
        </button>
      </div>
    );
  } else if (sessionId === null) {
    chatBody = restoreNotice ? (
      <div className="ag-health-chat-state">
        <p
          className="ag-sync-note ag-health-coach-fallback"
          role="status"
          data-testid="health-coach-restore-notice"
        >
          {restoreNotice}
        </p>
        <button
          type="button"
          className="ag-text-button"
          onClick={handleNewConversation}
          data-testid="health-coach-new-conversation"
        >
          开始新对话
        </button>
      </div>
    ) : (
      <div className="ag-health-chat-state" role="status">
        <span className="ag-health-spinner" aria-hidden="true" />
        <p className="ag-health-chat-state-text">正在准备 Angelica 会话…</p>
      </div>
    );
  } else if (session.phase === 'error') {
    chatBody = (
      <div className="ag-health-chat-state" role="alert">
        <h3 className="ag-health-chat-state-title">无法连接 Angelica 会话</h3>
        <p className="ag-health-chat-state-text">{session.connectionError ?? '请稍后重试。'}</p>
        <button
          type="button"
          className="ag-text-button"
          onClick={session.retryConnection}
          data-testid="health-coach-retry-connection"
        >
          重试连接
        </button>
      </div>
    );
  } else if (session.phase !== 'ready') {
    chatBody = (
      <div className="ag-health-chat-state" role="status">
        <span className="ag-health-spinner" aria-hidden="true" />
        <p className="ag-health-chat-state-text">正在连接 Angelica 会话…</p>
      </div>
    );
  } else {
    const showWelcome =
      session.messages.length === 0 &&
      session.liveText.length === 0 &&
      !session.running &&
      !session.sending;
    chatBody = (
      <div className="ag-health-chat-messages">
        {showWelcome ? (
          <div className="ag-health-chat-welcome">
            <span className="ag-health-chat-welcome-mark" aria-hidden="true">
              A
            </span>
            <div className="ag-health-chat-welcome-copy">
              <strong>
                {currentConversation?.title
                  ? `继续「${currentConversation.title}」`
                  : '开始新的 Angelica 对话'}
              </strong>
              <p>可以问健康数据、趋势或指标含义；写入健康数据前会先请你确认，轻量健康记忆会自动保存。</p>
            </div>
          </div>
        ) : null}
        {session.messages.map((message) => (
          <div
            key={message.id}
            className={`ag-health-message is-${message.role}`}
          >
            {message.role === 'assistant' ? (
              <HealthCoachMarkdown text={message.text} />
            ) : (
              message.text
            )}
          </div>
        ))}
        {session.running && session.liveText ? (
          <div className="ag-health-message is-assistant is-live">
            <HealthCoachMarkdown text={session.liveText} />
          </div>
        ) : null}
        {session.alert ? (
          <div className="ag-health-chat-alert" role="alert">
            {session.alert}
          </div>
        ) : null}
        {progress ? (
          <div className="ag-health-progress" role="status">
            <span className="ag-health-spinner" aria-hidden="true" />
            <span>{progress}</span>
          </div>
        ) : null}
      </div>
    );
  }

  let historyBody: ReactNode;
  if (conversationHistory.phase === 'unavailable') {
    historyBody = (
      <div className="ag-health-chat-state" role="alert">
        <h3 className="ag-health-chat-state-title">无法读取历史记录</h3>
        <p className="ag-health-chat-state-text">当前 DSH 版本未提供 Angelica 会话列表服务。</p>
      </div>
    );
  } else if (
    conversationHistory.conversations.length === 0 &&
    conversationHistory.phase !== 'ready'
  ) {
    historyBody = (
      <div className="ag-health-chat-state" role="status">
        <span className="ag-health-spinner" aria-hidden="true" />
        <p className="ag-health-chat-state-text">正在加载历史对话…</p>
      </div>
    );
  } else if (conversationHistory.conversations.length === 0) {
    historyBody = (
      <div className="ag-health-chat-state">
        <h3 className="ag-health-chat-state-title">还没有历史对话</h3>
        <p className="ag-health-chat-state-text">
          发出第一句健康问题后，这里会保留 Angelica 对话，方便你之后继续。
        </p>
      </div>
    );
  } else {
    historyBody = (
      <>
        <p className="angelica-coach-history-hint">
          Angelica 的历史对话，点击即可在右侧继续。
        </p>
        <ul className="angelica-coach-history" data-testid="health-coach-history">
          {conversationHistory.conversations.map((conversation) => {
            const current = conversation.sessionId === sessionId;
            const time = formatHealthCoachConversationTime(conversation.updatedAt);
            return (
              <li key={conversation.sessionId}>
                <button
                  type="button"
                  className={`angelica-coach-history-item${current ? ' is-active' : ''}`}
                  data-session-id={conversation.sessionId}
                  data-testid="health-coach-history-item"
                  aria-current={current ? 'true' : undefined}
                  disabled={creating}
                  title={conversation.title}
                  onClick={() => {
                    handleSelectConversation(conversation.sessionId);
                  }}
                >
                  <span className="angelica-coach-history-title">{conversation.title}</span>
                  <span className="angelica-coach-history-meta">
                    {current ? (
                      <span className="angelica-coach-history-current">当前</span>
                    ) : null}
                    {conversation.running ? (
                      <span className="angelica-coach-history-running">运行中</span>
                    ) : null}
                    {time.length > 0 ? <span>{time}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  return (
    <aside
      id="angelica-coach-rail"
      className="angelica-coach-rail"
      ref={railRef}
      style={railStyle}
      role="complementary"
      aria-labelledby="angelica-coach-title"
      data-testid="health-coach-rail"
      data-session-id={sessionId ?? undefined}
    >
      {!railLimits.disabled ? (
        <div
          className={`angelica-coach-resizer${resizingRail ? ' is-dragging' : ''}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="调整 Angelica 侧栏宽度"
          aria-valuemin={railLimits.min}
          aria-valuemax={railLimits.max}
          aria-valuenow={railWidth > 0 ? railWidth : undefined}
          aria-valuetext={railWidth > 0 ? `${railWidth} 像素` : undefined}
          tabIndex={0}
          title="拖动调整宽度；方向键微调，双击恢复默认"
          data-testid="health-coach-resizer"
          onPointerDown={handleRailResizeStart}
          onPointerMove={handleRailResizeMove}
          onPointerUp={handleRailResizeEnd}
          onPointerCancel={handleRailResizeEnd}
          onLostPointerCapture={handleRailLostPointerCapture}
          onKeyDown={handleRailResizeKeyDown}
          onDoubleClick={resetRailWidth}
        />
      ) : null}
      <header className="angelica-coach-head">
        <h2 className="angelica-coach-title" id="angelica-coach-title">
          Angelica
        </h2>
        <div className="angelica-coach-actions">
          {sessionId !== null ? (
            <button
              type="button"
              className="ag-health-chat-new"
              onClick={handleNewConversation}
              disabled={creating}
            >
              新对话
            </button>
          ) : null}
          <button
            type="button"
            className="angelica-coach-close"
            aria-label="收起 Angelica"
            title="收起 Angelica"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>
      <div className="angelica-coach-tabs" role="tablist" aria-label="Angelica 视图">
        <button
          type="button"
          id="angelica-coach-tab-chat"
          className={`angelica-coach-tab${activeTab === 'chat' ? ' is-active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'chat'}
          aria-controls="angelica-coach-panel"
          data-testid="health-coach-tab-chat"
          onClick={() => selectTab('chat')}
        >
          对话
        </button>
        <button
          type="button"
          id="angelica-coach-tab-history"
          className={`angelica-coach-tab${activeTab === 'history' ? ' is-active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'history'}
          aria-controls="angelica-coach-panel"
          data-testid="health-coach-tab-history"
          onClick={() => selectTab('history')}
        >
          历史记录
        </button>
      </div>
      <div
        id="angelica-coach-panel"
        className="angelica-coach-tabpanel"
        role="tabpanel"
        aria-labelledby={
          activeTab === 'chat' ? 'angelica-coach-tab-chat' : 'angelica-coach-tab-history'
        }
      >
        <div className="angelica-coach-body" ref={chatBodyRef}>
          {activeTab === 'history' ? historyBody : chatBody}
        </div>
        {chatReady ? (
          <div className="angelica-coach-footer">
            {approval ? (
              <div
                className="angelica-coach-approval"
                data-testid="health-coach-approval"
                data-tool-name={approval.toolName}
                data-approval-key={approval.key}
                role="group"
                aria-label="写入确认"
              >
                <div className="angelica-coach-approval-head">
                  <span className="angelica-coach-approval-dot" aria-hidden="true" />
                  <span>等待审批 · {approvalTool || '写入操作'}</span>
                </div>
                <p
                  className="angelica-coach-approval-reason"
                  data-testid="health-coach-approval-reason"
                >
                  {approvalReason}
                </p>
                <p className="angelica-coach-approval-note">
                  仅会执行这一次；拒绝不会修改健康数据。
                </p>
                <div className="angelica-coach-approval-actions">
                  <button
                    type="button"
                    className="angelica-coach-approval-reject"
                    data-testid="health-coach-approval-reject"
                    disabled={session.answeringApproval || approval.answerable === false}
                    onClick={() => {
                      void session.answerApproval('rejected');
                    }}
                  >
                    拒绝
                  </button>
                  <button
                    type="button"
                    className="angelica-coach-approval-allow"
                    data-testid="health-coach-approval-allow"
                    disabled={session.answeringApproval || approval.answerable === false}
                    onClick={() => {
                      void session.answerApproval('allowed-once');
                    }}
                  >
                    允许一次
                  </button>
                </div>
                {session.approvalError ? (
                  <p className="angelica-coach-approval-error" role="alert">
                    {session.approvalError}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="ag-health-chat-composer">
              <textarea
                ref={chatInputRef}
                className="ag-health-chat-input"
                value={draft}
                rows={1}
                placeholder="问一个关于健康数据的问题…"
                aria-label="给 Angelica 发消息"
                disabled={inputDisabled}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleChatInputKeyDown}
              />
              <button
                type="button"
                className="ag-health-chat-send"
                disabled={sendDisabled}
                onClick={() => {
                  void handleSend();
                }}
              >
                发送
              </button>
              {session.running || session.stopping ? (
                <button
                  type="button"
                  className="ag-health-chat-stop"
                  disabled={session.stopping}
                  onClick={() => {
                    void session.stop();
                  }}
                >
                  {session.stopping ? '停止中' : '停止'}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
