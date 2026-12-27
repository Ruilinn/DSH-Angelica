import type { DatabaseSync } from 'node:sqlite';
import { BusinessError } from './business/errors.js';
import { nowIso } from './db.js';
import {
  listReferenceSources,
  matchReferenceSource,
  recordReferenceCitation,
  referenceUrlMatches,
  sanitizeCandidateUrl,
  type ReferenceSource,
  type ReferenceSourceOrigin,
  type ReferenceSourceType,
} from './reference-sources.js';
import type { WebFetchResult, WebSearchResult, WebService } from './types.js';

const SEARCH_TIMEOUT_MS = 45_000;
const FETCH_TIMEOUT_MS = 60_000;
const MAX_CONTENT_CHARS = 6_000;
const MAX_SNIPPET_CHARS = 280;

export interface SearchRegisteredSourcesInput {
  query: string;
  maxResults?: number;
  sourceId?: number;
}

export interface RegisteredSourceSearchItem {
  sourceId: number;
  sourceTitle: string;
  organization: string;
  sourceType: ReferenceSourceType;
  origin: ReferenceSourceOrigin;
  pageTitle: string;
  url: string;
  snippet?: string;
  publishedAt?: string;
}

export interface RegisteredSourceSearchResult {
  policy: 'registered-sources-only';
  query: string;
  restrictedToSourceId: number | null;
  count: number;
  results: RegisteredSourceSearchItem[];
  note?: string;
}

export interface RegisteredSourceFetchResult {
  sourceId: number;
  sourceTitle: string;
  organization: string;
  sourceType: ReferenceSourceType;
  origin: ReferenceSourceOrigin;
  url: string;
  pageTitle: string;
  content: string;
  truncated: boolean;
  accessedAt: string;
}

function webErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) return error.message;
  return '未知错误';
}

function trimmedSnippet(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const snippet = value.trim();
  if (snippet.length === 0) return undefined;
  return snippet.length > MAX_SNIPPET_CHARS
    ? `${snippet.slice(0, MAX_SNIPPET_CHARS - 1)}…`
    : snippet;
}

function parseOptionalSourceId(sourceId: number | undefined): number | undefined {
  if (sourceId === undefined) return undefined;
  if (!Number.isSafeInteger(sourceId) || sourceId <= 0) {
    throw new BusinessError('invalid-source-id', '来源 id 无效。');
  }
  return sourceId;
}

function readQuery(query: string): string {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    throw new BusinessError('invalid-source-query', '检索问题不能为空。');
  }
  if (trimmed.length > 300) {
    throw new BusinessError('invalid-source-query', '检索问题不能超过 300 个字符。');
  }
  return trimmed;
}

/**
 * Search only enabled sources in the Host source library. Provider-generated
 * answers (`content`) are intentionally discarded: only concrete source records
 * returned by the seam can be surfaced, and only URLs covered by the library pass.
 */
export async function searchRegisteredSources(
  db: DatabaseSync,
  web: WebService | undefined,
  input: SearchRegisteredSourcesInput,
): Promise<RegisteredSourceSearchResult> {
  if (!web) {
    throw new BusinessError('web-unavailable', '当前 Host 未提供网络检索能力。', 503);
  }
  const query = readQuery(input.query);
  const desiredCount = Math.max(1, Math.min(input.maxResults ?? 6, 8));
  const sourceId = parseOptionalSourceId(input.sourceId);
  const enabled = listReferenceSources(db, { enabledOnly: true });

  let restricted: ReferenceSource | undefined;
  if (sourceId !== undefined) {
    restricted = enabled.find((source) => source.id === sourceId);
    if (!restricted) {
      throw new BusinessError('source-not-found', '指定来源不存在或未启用。', 404);
    }
    if (restricted.scope !== 'site') {
      throw new BusinessError(
        'source-not-searchable',
        '页面范围来源不能用于发现性检索；请直接抓取该页面，或改用对应的站点来源。',
      );
    }
  }

  const webQuery = restricted
    ? `${query} site:${new URL(restricted.url).hostname}`
    : query;
  let response: WebSearchResult;
  try {
    response = await web.search(
      { query: webQuery, maxResults: Math.min(8, Math.max(desiredCount * 2, 6)) },
      AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    );
  } catch (error) {
    throw new BusinessError(
      'web-search-unavailable',
      `权威来源检索暂时不可用：${webErrorMessage(error)}`,
      503,
    );
  }

  const results: RegisteredSourceSearchItem[] = [];
  const seen = new Set<string>();
  for (const candidate of response.sources) {
    const normalized = sanitizeCandidateUrl(candidate.url);
    if (!normalized) continue;
    if (restricted && !referenceUrlMatches(restricted, normalized)) continue;
    const matched = matchReferenceSource(enabled, normalized);
    if (!matched) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    const snippet = trimmedSnippet(candidate.snippet);
    const publishedAt = candidate.publishedAt?.trim();
    results.push({
      sourceId: matched.id,
      sourceTitle: matched.title,
      organization: matched.organization,
      sourceType: matched.sourceType,
      origin: matched.origin,
      pageTitle: candidate.title?.trim() || matched.title,
      url: normalized,
      ...(snippet ? { snippet } : {}),
      ...(publishedAt ? { publishedAt } : {}),
    });
    if (results.length >= desiredCount) break;
  }

  return {
    policy: 'registered-sources-only',
    query,
    restrictedToSourceId: restricted?.id ?? null,
    count: results.length,
    results,
    ...(results.length === 0
      ? {
          note: '来源库内未检索到匹配结果。不要引用来源库之外的页面；可调整关键词，或请用户在来源库中添加权威站点或具体页面。',
        }
      : {}),
  };
}

export async function fetchRegisteredSource(
  db: DatabaseSync,
  web: WebService | undefined,
  input: { url: string },
): Promise<RegisteredSourceFetchResult> {
  if (!web) {
    throw new BusinessError('web-unavailable', '当前 Host 未提供网络抓取能力。', 503);
  }
  const rawUrl = input.url.trim();
  if (rawUrl.length === 0) {
    throw new BusinessError('invalid-source-url', '来源链接不能为空。');
  }
  if (rawUrl.length > 2000) {
    throw new BusinessError('invalid-source-url', '来源链接不能超过 2000 个字符。');
  }
  const candidateUrl = sanitizeCandidateUrl(rawUrl);
  if (!candidateUrl) {
    throw new BusinessError('invalid-source-url', '只能抓取已登记的 https 来源页面。');
  }
  const enabled = listReferenceSources(db, { enabledOnly: true });
  const source = matchReferenceSource(enabled, candidateUrl);
  if (!source) {
    throw new BusinessError(
      'source-not-allowed',
      '该 URL 不在已启用的权威来源库中，不能抓取。',
      403,
    );
  }

  let response: WebFetchResult;
  try {
    response = await web.fetch({ url: candidateUrl }, AbortSignal.timeout(FETCH_TIMEOUT_MS));
  } catch (error) {
    throw new BusinessError(
      'web-fetch-unavailable',
      `来源页面抓取暂时不可用：${webErrorMessage(error)}`,
      503,
    );
  }
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new BusinessError(
      'source-fetch-failed',
      `来源页面返回 HTTP ${response.statusCode}，未获取到可用内容。`,
      502,
    );
  }
  const finalUrl = sanitizeCandidateUrl(response.url);
  const finalSource = finalUrl ? matchReferenceSource(enabled, finalUrl) : undefined;
  if (!finalUrl || !finalSource) {
    throw new BusinessError(
      'source-redirect-blocked',
      '来源页面重定向到了来源库之外的地址或非 https 地址，内容已拒绝。',
      403,
    );
  }

  const extracted = extractReadableContent(
    response.body.content,
    response.body.kind === 'html' ? 'html' : 'text',
  );
  const pageTitle = (extracted.title || finalSource.title).slice(0, 200);
  const truncated = response.truncated || extracted.text.length > MAX_CONTENT_CHARS;
  const content = extracted.text.slice(0, MAX_CONTENT_CHARS);
  const accessedAt = nowIso();
  recordReferenceCitation(db, {
    sourceId: finalSource.id,
    title: pageTitle,
    organization: finalSource.organization,
    sourceType: finalSource.sourceType,
    origin: finalSource.origin,
    url: finalUrl,
    accessedAt,
  });

  return {
    sourceId: finalSource.id,
    sourceTitle: finalSource.title,
    organization: finalSource.organization,
    sourceType: finalSource.sourceType,
    origin: finalSource.origin,
    url: finalUrl,
    pageTitle,
    content,
    truncated,
    accessedAt,
  };
}

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  mdash: '—',
  ndash: '–',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
  copy: '©',
  reg: '®',
  deg: '°',
  plusmn: '±',
  times: '×',
  divide: '÷',
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const hex = entity[1]?.toLowerCase() === 'x';
      const value = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (!Number.isFinite(value) || value <= 0 || value > 0x10ffff) return match;
      try {
        return String.fromCodePoint(value);
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function stripTags(input: string): string {
  return input.replace(/<[^>]*>/g, ' ');
}

function normalizeWhitespace(input: string): string {
  return input
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTitle(html: string): string {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    const title = normalizeWhitespace(decodeHtmlEntities(stripTags(titleMatch[1])));
    if (title.length > 0) return title;
  }
  const h1Match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match) {
    return normalizeWhitespace(decodeHtmlEntities(stripTags(h1Match[1])));
  }
  return '';
}

function readableHtml(html: string): string {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  const main = cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (main && main[1].trim().length > 200) return main[1];
  const article = cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (article && article[1].trim().length > 200) return article[1];
  const body = cleaned.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return body ? body[1] : cleaned;
}

function htmlToText(html: string): string {
  const text = readableHtml(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(
      /<\/(p|div|section|article|main|header|footer|li|ul|ol|tr|table|h[1-6]|blockquote|pre)>/gi,
      '\n',
    )
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<tr\b[^>]*>/gi, '\n')
    .replace(/<\/?(td|th)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return normalizeWhitespace(decodeHtmlEntities(text));
}

function extractReadableContent(
  content: string,
  kind: 'html' | 'text',
): { title: string; text: string } {
  if (kind === 'text') {
    return { title: '', text: normalizeWhitespace(content) };
  }
  return { title: extractTitle(content), text: htmlToText(content) };
}
