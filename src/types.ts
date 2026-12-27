import type { IncomingMessage, ServerResponse } from 'node:http';

export interface PluginConfig {
  dataDir?: string;
  databasePath?: string;
  filesDir?: string;
  watchDbPath?: string;
  timezone?: string;
  watchPollSeconds?: number;
  dockerExe?: string;
  watchContainer?: string;
}

export interface ResolvedConfig {
  dataDir: string;
  databasePath: string;
  filesDir: string;
  watchDbPath: string;
  timezone: string;
  watchPollSeconds: number;
  dockerExe: string;
  watchContainer: string;
}

export interface ToolResultBlock {
  type: 'text';
  text: string;
}

export interface ToolOutput {
  schema: Record<string, unknown>;
  render(args: Record<string, unknown>, value: unknown): ToolResultBlock[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  output: ToolOutput;
  execute(args: unknown, exec?: unknown): Promise<unknown> | unknown;
  timeoutMs?: number;
}

export interface ToolsService {
  register(definition: ToolDefinition): () => void;
  get?(name: string, scope?: unknown): ToolDefinition | undefined;
  schemas?(scope?: unknown): unknown[];
  restrict?(filter: AgentToolRestrictionFilter): (() => void) | void;
}

export interface ToolGateExecution {
  name: string;
  arguments?: unknown;
  agent?: { session?: unknown };
}

export type ToolGateDecision =
  | { kind: 'allow' }
  | { kind: 'deny'; reason?: string }
  | { kind: 'ask'; reason?: string; displayReason?: string }
  | { kind: 'cancel' };

export type ToolGateNext = () => Promise<ToolGateDecision>;

export type ToolGateHandler = (
  exec: ToolGateExecution,
  next: ToolGateNext,
) => ToolGateDecision | Promise<ToolGateDecision>;

export interface SessionProjectionsService {
  stateOf(session: unknown, key: string): unknown;
}

export interface AgentToolRestrictionFilter {
  allow?: readonly string[];
  deny?: readonly string[];
}

export interface PluginEventMap {
  'tools/pre-execute': ToolGateHandler;
  'tools/change': () => void;
}

export interface WebSearchRequest {
  query: string;
  maxResults?: number;
}

export interface WebSearchSource {
  url: string;
  title?: string;
  snippet?: string;
  publishedAt?: string;
}

export interface WebSearchResult {
  content?: string;
  sources: WebSearchSource[];
  truncated: boolean;
}

export interface WebFetchRequest {
  url: string;
}

export interface WebFetchResult {
  url: string;
  statusCode: number;
  body: {
    kind: 'html' | 'text';
    content: string;
  };
  truncated: boolean;
}

/** Narrow view of the DSH `ctx.web` service used by registered-source retrieval. */
export interface WebService {
  search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult>;
  fetch(request: WebFetchRequest, signal?: AbortSignal): Promise<WebFetchResult>;
}

export interface PluginContext {
  tools: ToolsService;
  web?: WebService;
  webServer?: WebServerService;
  effect?(callback: () => void | (() => void)): void;
  interval?(callback: () => void, delay: number): (() => void) | void;
  on?<K extends keyof PluginEventMap>(
    event: K,
    listener: PluginEventMap[K],
  ): (() => void) | void;
  get?<T = unknown>(name: string): T | undefined;
}

export interface WebRoute {
  kind: 'exact' | 'prefix';
  path: string;
  handler(request: IncomingMessage, response: ServerResponse): void | Promise<void>;
}

export interface WebServerService {
  register(route: WebRoute): () => void;
}
