export const HEALTH_COACH_AGENT_PRESET = 'angelica-health-coach';
export const HEALTH_COACH_RETAIN_SOURCE = 'angelica-health-coach';

export interface HealthCoachPromptBlock {
  type: 'text';
  text: string;
}

export interface HealthCoachSessionCreateOptions {
  workspaceId?: string;
  cwd?: string;
  sessionId?: string;
  agentPreset?: string;
}

export interface HealthCoachSessionSnapshot {
  openState?: string;
  openError?: unknown;
  promptError?: { op?: string; error?: unknown } | null;
  lastAgentError?: string | null;
  running?: boolean;
  pendingSubmissions?: readonly unknown[];
  blank?: boolean;
}

export interface HealthCoachSession {
  prompt(
    content: readonly HealthCoachPromptBlock[],
    mode: 'queue' | 'steer',
    signal?: AbortSignal,
    requestId?: string,
  ): Promise<unknown>;
  cancel(): Promise<unknown>;
  subscribe(listener: () => void): () => void;
  getSnapshot(): HealthCoachSessionSnapshot;
}

export interface HealthCoachEventSource {
  getSnapshot(): HealthCoachEventWindow;
  subscribe(listener: () => void): () => void;
}

export interface HealthCoachEventWindow {
  readonly entries: readonly HealthCoachEventEntry[];
  readonly hasMore?: boolean;
  readonly revision?: number;
}

export interface HealthCoachSessionEvent {
  type?: string;
  seq?: number;
  surfaceOp?: string;
  data?: Record<string, unknown>;
}

export interface HealthCoachEventEntry {
  event?: HealthCoachSessionEvent;
}

export interface HealthCoachBinding {
  readonly sessionId: string;
  readonly session: HealthCoachSession;
  readonly eventSource: HealthCoachEventSource;
}

export interface HealthCoachSessionReference {
  readonly ready: Promise<HealthCoachBinding>;
  readonly binding?: HealthCoachBinding;
  release(): void;
}

export interface HealthCoachSessionListRow {
  id?: string;
  title?: string;
  displayTitle?: string;
  running?: boolean;
  blank?: boolean;
  updatedAt?: number;
  origin?: string;
  projectionValues?: {
    agentPreset?: string | null;
    [key: string]: unknown;
  };
}

export interface HealthCoachSessionListSnapshot {
  ids?: readonly string[];
  byId?: Record<string, HealthCoachSessionListRow | undefined>;
  phase?: string;
}

export interface HealthCoachSessionListStore {
  getSnapshot(): HealthCoachSessionListSnapshot;
  subscribe(listener: () => void): () => void;
}

export interface HealthCoachConversationSummary {
  sessionId: string;
  title: string;
  updatedAt: number;
  running: boolean;
}

export interface HealthCoachConversationHistory {
  phase: string;
  conversations: HealthCoachConversationSummary[];
}

export interface HealthCoachSessions {
  list?: HealthCoachSessionListStore;
  create(options?: HealthCoachSessionCreateOptions): Promise<string>;
  retain(
    sessionId: string,
    options?: { source?: string; signal?: AbortSignal },
  ): HealthCoachSessionReference;
}

export interface HealthCoachChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  live?: boolean;
}

export interface HealthCoachTranscript {
  messages: HealthCoachChatMessage[];
  liveText: string;
  lastToolName: string | null;
}

export interface HealthCoachFailure {
  error: unknown;
}

export interface HealthCoachWorkspaceView {
  workspaceId: string;
}

export interface HealthCoachWorkspaceListSnapshot {
  items: readonly HealthCoachWorkspaceView[];
}

export interface HealthCoachWorkspaceListStore {
  getSnapshot(): HealthCoachWorkspaceListSnapshot;
}

export interface HealthCoachWorkspaces {
  list: HealthCoachWorkspaceListStore;
  initializeDefault(signal?: AbortSignal): Promise<HealthCoachWorkspaceView | undefined>;
}

export interface HealthCoachUiWorkspace {
  openSession(sessionId: string): void;
}

let configuredSessions: HealthCoachSessions | undefined;
let configuredWorkspaces: HealthCoachWorkspaces | undefined;
let configuredUiWorkspace: HealthCoachUiWorkspace | undefined;

export function configureHealthCoachSessions(sessions: HealthCoachSessions | undefined): void {
  configuredSessions = sessions;
}

export function configureHealthCoachWorkspaces(workspaces: HealthCoachWorkspaces | undefined): void {
  configuredWorkspaces = workspaces;
}

export function configureHealthCoachUiWorkspace(
  uiWorkspace: HealthCoachUiWorkspace | undefined,
): void {
  configuredUiWorkspace = uiWorkspace;
}

export function getHealthCoachSessions(): HealthCoachSessions | undefined {
  return configuredSessions;
}

/** Open the real DSH conversation surface for one health-coach session. */
export function openHealthCoachConversation(sessionId: string): void {
  if (!configuredUiWorkspace) throw new Error('DSH 对话界面服务不可用');
  const trimmed = sessionId.trim();
  if (trimmed.length === 0) throw new Error('Angelica 会话 ID 无效');
  configuredUiWorkspace.openSession(trimmed);
}

/**
 * DSH groups sessions in its native sidebar by workspace membership. A session
 * created with only a cwd is not attached to any workspace and therefore cannot
 * be found from that sidebar. Prefer DSH's durable default workspace; fall back
 * to the first existing workspace when the default registration is unavailable.
 */
export async function resolveHealthCoachWorkspaceId(): Promise<string> {
  if (!configuredWorkspaces) throw new Error('DSH 工作区服务不可用');
  const workspace = await configuredWorkspaces.initializeDefault(new AbortController().signal);
  if (workspace?.workspaceId) return workspace.workspaceId;
  const fallback = configuredWorkspaces.list.getSnapshot().items[0]?.workspaceId;
  if (fallback) return fallback;
  throw new Error('DSH 工作区尚未就绪，请稍后重试');
}

export type HealthCoachApprovalOutcome = 'allowed-once' | 'rejected';

export interface HealthCoachPendingApproval {
  kind: 'approval';
  key: string;
  toolName: string;
  callId?: string;
  reason?: string;
  displayReason?: string;
  answerable?: boolean;
  answer(outcome: HealthCoachApprovalOutcome): Promise<void> | void;
}

export interface HealthCoachSessionStatus {
  running?: boolean;
  pendingInteraction?: unknown;
}

export interface HealthCoachSessionStatusStore {
  getSnapshot(): ReadonlyMap<string, HealthCoachSessionStatus>;
  subscribe(listener: () => void): () => void;
}

let configuredSessionStatus: HealthCoachSessionStatusStore | undefined;
const NO_OP_UNSUBSCRIBE = (): void => {};

export function configureHealthCoachSessionStatus(
  store: HealthCoachSessionStatusStore | undefined,
): void {
  configuredSessionStatus = store;
}

export function subscribeHealthCoachSessionStatus(listener: () => void): () => void {
  return configuredSessionStatus ? configuredSessionStatus.subscribe(listener) : NO_OP_UNSUBSCRIBE;
}

function isHealthCoachPendingApproval(value: unknown): value is HealthCoachPendingApproval {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.kind === 'approval' &&
    typeof candidate.key === 'string' &&
    typeof candidate.toolName === 'string' &&
    typeof candidate.answer === 'function'
  );
}

export function readHealthCoachPendingApproval(
  sessionId: string | null,
): HealthCoachPendingApproval | undefined {
  if (!sessionId || !configuredSessionStatus) return undefined;
  const status = configuredSessionStatus.getSnapshot().get(sessionId);
  const pending = status?.pendingInteraction;
  return isHealthCoachPendingApproval(pending) ? pending : undefined;
}

export function readHealthCoachConversationHistory(
  snapshot: HealthCoachSessionListSnapshot | undefined,
): HealthCoachConversationHistory {
  const conversations: HealthCoachConversationSummary[] = [];
  for (const row of Object.values(snapshot?.byId ?? {})) {
    if (!row || row.origin === 'subagent') continue;
    if (row.projectionValues?.agentPreset !== HEALTH_COACH_AGENT_PRESET) continue;
    if (row.blank === true) continue;
    if (typeof row.id !== 'string' || row.id.length === 0) continue;
    const title =
      typeof row.title === 'string' && row.title.trim().length > 0
        ? row.title.trim()
        : '未命名对话';
    conversations.push({
      sessionId: row.id,
      title,
      updatedAt:
        typeof row.updatedAt === 'number' && Number.isFinite(row.updatedAt)
          ? row.updatedAt
          : 0,
      running: row.running === true,
    });
  }
  conversations.sort((left, right) => {
    if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt;
    return left.title.localeCompare(right.title, 'zh-CN');
  });
  return {
    phase: snapshot?.phase ?? 'missing',
    conversations,
  };
}

const HEALTH_COACH_LAST_SESSION_KEY = 'angelica.health-coach.last-session-id';
const HEALTH_COACH_LAST_SESSION_MAX_LENGTH = 512;

/** Read the last coached session id, ignoring unavailable or malformed storage. */
export function readHealthCoachStoredSessionId(): string | null {
  try {
    const value = window.localStorage.getItem(HEALTH_COACH_LAST_SESSION_KEY);
    if (typeof value !== 'string') return null;
    const sessionId = value.trim();
    return sessionId.length > 0 && sessionId.length <= HEALTH_COACH_LAST_SESSION_MAX_LENGTH
      ? sessionId
      : null;
  } catch {
    return null;
  }
}

/** Remember the selected session so a page refresh can restore it. */
export function storeHealthCoachStoredSessionId(sessionId: string): void {
  const trimmed = sessionId.trim();
  if (trimmed.length === 0 || trimmed.length > HEALTH_COACH_LAST_SESSION_MAX_LENGTH) return;
  try {
    window.localStorage.setItem(HEALTH_COACH_LAST_SESSION_KEY, trimmed);
  } catch {
    // Storage can be unavailable in a restricted browser context; the feature is optional.
  }
}

export function clearHealthCoachStoredSessionId(): void {
  try {
    window.localStorage.removeItem(HEALTH_COACH_LAST_SESSION_KEY);
  } catch {
    // Storage can be unavailable in a restricted browser context; the feature is optional.
  }
}

/** A health-coach session must still exist and belong to the health-coach preset. */
export function isHealthCoachSessionAvailable(
  snapshot: HealthCoachSessionListSnapshot | undefined,
  sessionId: string,
): boolean {
  const row = snapshot?.byId?.[sessionId];
  if (!row || row.id !== sessionId || row.origin === 'subagent') return false;
  return row.projectionValues?.agentPreset === HEALTH_COACH_AGENT_PRESET;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined;
}

function readTextBlocks(value: unknown): string {
  if (!Array.isArray(value)) return '';
  const parts: string[] = [];
  for (const part of value) {
    const block = asRecord(part);
    if (block?.type !== 'text' || typeof block.text !== 'string') continue;
    const text = block.text.trim();
    if (text.length > 0) parts.push(text);
  }
  return parts.join('\n').trim();
}

function readAppendOnly(event: HealthCoachSessionEvent): boolean {
  return event.surfaceOp === undefined || event.surfaceOp === 'append';
}

/**
 * Turn the current Session window into a small transcript. The DSH Session
 * remains the source of truth for turns, streaming attempts, and history.
 */
export function readHealthCoachTranscript(
  entries: readonly HealthCoachEventEntry[],
): HealthCoachTranscript {
  const messages: HealthCoachChatMessage[] = [];
  const liveBlocks = new Map<string, string>();
  let currentTurn: unknown;
  let lastToolName: string | null = null;

  entries.forEach((entry, index) => {
    const event = entry.event;
    if (!event) return;
    const data = asRecord(event.data) ?? {};
    const seq = typeof event.seq === 'number' ? event.seq : `i${index}`;

    if (event.type === 'turn/start') {
      currentTurn = data.turn;
      lastToolName = null;
      return;
    }

    if (event.type === 'assistant/live-chunk') {
      if (currentTurn !== undefined && data.turn !== undefined && data.turn !== currentTurn) return;
      const chunk = asRecord(data.chunk);
      if (!chunk) return;
      if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        const step = data.step === undefined ? '0' : String(data.step);
        const blockIndex = chunk.index === undefined ? '0' : String(chunk.index);
        const key = `${step}:${blockIndex}`;
        liveBlocks.set(key, (liveBlocks.get(key) ?? '') + chunk.text);
        return;
      }
      if (chunk.type === 'tool-call-delta' && typeof chunk.name === 'string' && chunk.name.length > 0) {
        lastToolName = chunk.name;
        return;
      }
      if (chunk.type === 'block-end') {
        const block = asRecord(chunk.block);
        if (block?.type === 'tool-call' && typeof block.name === 'string') {
          lastToolName = block.name;
        }
      }
      return;
    }

    if (event.type === 'tool/call') {
      if (typeof data.name === 'string' && data.name.length > 0) lastToolName = data.name;
      return;
    }

    if (!readAppendOnly(event)) return;
    if (event.type === 'user/message') {
      // The session window also carries system-injected user messages (for
      // example runtime context). Only human prompts belong in the chat view.
      const source = asRecord(data.source);
      if (source?.kind !== 'user') return;
      const text = readTextBlocks(data.content);
      if (text.length > 0) {
        messages.push({ id: `user-${seq}`, role: 'user', text });
      }
      return;
    }
    if (event.type === 'assistant/message') {
      const message = asRecord(data.message);
      const text = readTextBlocks(message?.content);
      if (text.length > 0) {
        messages.push({ id: `assistant-${seq}`, role: 'assistant', text });
      }
    }
  });

  const orderedLiveBlocks = [...liveBlocks.entries()].sort((left, right) => {
    const [leftStep, leftIndex] = left[0].split(':').map((part) => Number(part));
    const [rightStep, rightIndex] = right[0].split(':').map((part) => Number(part));
    if (leftStep !== rightStep) return leftStep - rightStep;
    return leftIndex - rightIndex;
  });
  const liveText = orderedLiveBlocks
    .map(([, text]) => text)
    .join('\n')
    .trim();

  return { messages, liveText, lastToolName };
}

const TOOL_LABELS: Record<string, string> = {
  angelica_status: '读取健康数据状态',
  angelica_list_concepts: '查询指标目录',
  angelica_list_observations: '查询健康记录',
  angelica_analyze_metric_stats: '统计分析',
  angelica_analyze_metric_correlation: '分析指标相关性',
  angelica_analyze_weekday_pattern: '分析周内规律',
  angelica_add_observation: '写入健康记录',
  angelica_add_concept: '新增指标',
  angelica_review_concept: '审核指标',
  angelica_settings: '读取设置',
  angelica_list_goals: '查询健康目标',
  angelica_create_goal: '创建健康目标',
  angelica_update_goal: '更新健康目标',
  angelica_create_training_plan: '创建训练计划',
  angelica_create_diet_entry: '记录饮食',
  angelica_list_reference_sources: '查看登记来源',
  angelica_search_reference_sources: '检索登记来源',
  angelica_fetch_reference_source: '读取登记来源页面',
  angelica_list_memory: '读取健康记忆',
  angelica_remember: '保存健康记忆',
};

export function healthCoachToolLabel(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) return '';
  const known = TOOL_LABELS[trimmed];
  if (known) return known;
  if (trimmed.startsWith('angelica_')) return trimmed.slice('angelica_'.length).replaceAll('_', ' ');
  return trimmed;
}

export function readHealthCoachFailure(value: unknown): HealthCoachFailure | undefined {
  const result = asRecord(value);
  if (result?.ok === false) {
    return { error: result.error ?? value };
  }
  return undefined;
}

export function healthCoachErrorText(error: unknown): string {
  let message: string;
  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === 'string') {
    message = error;
  } else {
    const record = asRecord(error);
    message =
      record && typeof record.message === 'string'
        ? record.message
        : record && typeof record.code === 'string'
          ? record.code
          : '';
  }
  const normalized = (message || '未知错误').replace(/\s+/g, ' ').trim();
  return normalized.length > 500 ? `${normalized.slice(0, 499)}…` : normalized;
}
