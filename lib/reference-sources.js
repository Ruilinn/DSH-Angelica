import { isIP } from 'node:net';
import { nowIso } from './db.js';
import { BusinessError } from './business/errors.js';
export const REFERENCE_SOURCE_TYPES = [
    'international_organization',
    'government',
    'professional_society',
    'medical_reference',
    'guideline',
    'academic',
    'other',
];
const SOURCE_COLUMNS = `id, title, organization, source_type, scope, url, description, edition,
  origin, enabled, created_at, updated_at`;
function toSource(row) {
    return {
        id: row.id,
        title: row.title,
        organization: row.organization,
        sourceType: row.source_type,
        scope: row.scope,
        url: row.url,
        description: row.description,
        edition: row.edition,
        origin: row.origin,
        enabled: row.enabled === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}
function toCitation(row) {
    return {
        id: row.id,
        sourceId: row.source_id,
        title: row.title,
        organization: row.organization,
        sourceType: row.source_type,
        origin: row.origin,
        url: row.url,
        accessedAt: row.accessed_at,
    };
}
function asRecord(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new BusinessError('invalid-source-input', '请求内容必须是来源对象。');
    }
    return value;
}
function hasValue(record, key) {
    return record[key] !== undefined && record[key] !== null;
}
function readText(value, label, maxLength) {
    if (typeof value !== 'string') {
        throw new BusinessError('invalid-source-input', `${label}必须是文本。`);
    }
    const text = value.trim();
    if (text.length === 0) {
        throw new BusinessError('invalid-source-input', `${label}不能为空。`);
    }
    if (text.length > maxLength) {
        throw new BusinessError('invalid-source-input', `${label}不能超过 ${maxLength} 个字符。`);
    }
    return text;
}
function readOptionalText(value, label, maxLength) {
    if (value === undefined || value === null)
        return null;
    if (typeof value !== 'string') {
        throw new BusinessError('invalid-source-input', `${label}必须是文本。`);
    }
    const text = value.trim();
    if (text.length > maxLength) {
        throw new BusinessError('invalid-source-input', `${label}不能超过 ${maxLength} 个字符。`);
    }
    return text.length === 0 ? null : text;
}
function readSourceType(value) {
    if (typeof value !== 'string' || !REFERENCE_SOURCE_TYPES.includes(value)) {
        throw new BusinessError('invalid-source-type', '来源类型不在支持列表中。');
    }
    return value;
}
function readScope(value) {
    if (value !== 'site' && value !== 'page') {
        throw new BusinessError('invalid-source-scope', '来源范围只能是 site 或 page。');
    }
    return value;
}
function readEnabled(value) {
    if (typeof value !== 'boolean') {
        throw new BusinessError('invalid-source-input', '启用状态必须是布尔值。');
    }
    return value;
}
function privateOrLocalHost(hostname) {
    const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (host.length === 0)
        return true;
    if (isIP(host) !== 0)
        return true;
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local'))
        return true;
    if (host.endsWith('.internal'))
        return true;
    // Public hostnames must have at least one dot; reject bare intranet names.
    return !host.includes('.');
}
function parseHttpsUrl(raw, label) {
    let parsed;
    try {
        parsed = new URL(raw);
    }
    catch {
        throw new BusinessError('invalid-source-url', `${label}不是有效的 URL。`);
    }
    if (parsed.protocol !== 'https:') {
        throw new BusinessError('invalid-source-url', `${label}只支持 https:// 地址。`);
    }
    if (parsed.username || parsed.password) {
        throw new BusinessError('invalid-source-url', `${label}不能包含用户名或密码。`);
    }
    if (privateOrLocalHost(parsed.hostname)) {
        throw new BusinessError('invalid-source-url', `${label}不能指向本地、私网或 IP 地址。`);
    }
    if (parsed.port && parsed.port !== '443') {
        throw new BusinessError('invalid-source-url', `${label}只支持默认 https 端口。`);
    }
    return parsed;
}
function stripTrailingSlashes(pathname) {
    if (pathname === '/')
        return '/';
    const stripped = pathname.replace(/\/+$/, '');
    return stripped.length === 0 ? '/' : stripped;
}
/**
 * Canonical storage form for a registered source URL.
 * Site sources are normalized to a trailing-slash path prefix. Page sources are
 * normalized to one exact page (trailing slash and hash removed, query retained).
 */
export function normalizeReferenceUrl(raw, scope) {
    const url = parseHttpsUrl(raw.trim(), '来源链接');
    if (scope === 'site' && url.search.length > 0) {
        throw new BusinessError('invalid-source-url', '站点范围来源只登记站点或目录前缀，不能包含查询参数；请使用具体页面范围。');
    }
    url.hash = '';
    if (scope === 'site') {
        url.pathname = stripTrailingSlashes(url.pathname) + '/';
        if (url.pathname === '//')
            url.pathname = '/';
    }
    else {
        url.pathname = stripTrailingSlashes(url.pathname);
    }
    return url.toString();
}
export function sanitizeCandidateUrl(raw) {
    try {
        const url = parseHttpsUrl(raw, '候选链接');
        url.hash = '';
        return url.toString();
    }
    catch {
        return null;
    }
}
function pagePath(pathname) {
    return stripTrailingSlashes(pathname);
}
/** Check whether a concrete URL falls inside a registered site/page source. */
export function referenceUrlMatches(source, rawUrl) {
    let candidate;
    let sourceUrl;
    try {
        candidate = parseHttpsUrl(rawUrl, '候选链接');
        sourceUrl = parseHttpsUrl(source.url, '来源链接');
    }
    catch {
        return false;
    }
    if (candidate.hostname.toLowerCase() !== sourceUrl.hostname.toLowerCase() ||
        (candidate.port || '443') !== (sourceUrl.port || '443')) {
        return false;
    }
    if (source.scope === 'page') {
        return (pagePath(candidate.pathname) === pagePath(sourceUrl.pathname) &&
            candidate.search === sourceUrl.search);
    }
    const sourcePath = sourceUrl.pathname.endsWith('/')
        ? sourceUrl.pathname
        : `${sourceUrl.pathname}/`;
    const candidatePath = candidate.pathname;
    if (candidatePath.startsWith(sourcePath))
        return true;
    return candidatePath === sourcePath.slice(0, -1);
}
/**
 * Return the most specific registered source covering a concrete URL.
 * Exact page registrations outrank site prefixes; longer site prefixes win ties.
 */
export function matchReferenceSource(sources, rawUrl) {
    let best;
    let bestScore = -1;
    for (const source of sources) {
        if (!referenceUrlMatches(source, rawUrl))
            continue;
        const score = (source.scope === 'page' ? 1_000_000 : 0) + source.url.length;
        if (score > bestScore) {
            best = source;
            bestScore = score;
        }
    }
    return best;
}
export function listReferenceSources(db, options = {}) {
    const where = options.enabledOnly ? 'WHERE enabled = 1' : '';
    const rows = db
        .prepare(`SELECT ${SOURCE_COLUMNS} FROM reference_sources
       ${where}
       ORDER BY enabled DESC,
                CASE origin WHEN 'builtin' THEN 0 ELSE 1 END,
                title COLLATE NOCASE`)
        .all();
    return rows.map(toSource);
}
export function getReferenceSource(db, id) {
    const row = db
        .prepare(`SELECT ${SOURCE_COLUMNS} FROM reference_sources WHERE id = ?`)
        .get(id);
    return row ? toSource(row) : null;
}
function requireSource(db, id) {
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new BusinessError('invalid-source-id', '来源 id 无效。');
    }
    const source = getReferenceSource(db, id);
    if (!source) {
        throw new BusinessError('source-not-found', '来源不存在。', 404);
    }
    return source;
}
export function createReferenceSource(db, input) {
    const payload = asRecord(input);
    const title = readText(payload.title, '标题', 120);
    const organization = readText(payload.organization, '机构', 100);
    const sourceType = readSourceType(payload.sourceType);
    const scope = readScope(payload.scope);
    const url = normalizeReferenceUrl(readText(payload.url, '来源链接', 2000), scope);
    const description = readOptionalText(payload.description, '说明', 500);
    const edition = readOptionalText(payload.edition, '版本', 100);
    const enabled = hasValue(payload, 'enabled') ? readEnabled(payload.enabled) : true;
    const duplicate = db
        .prepare('SELECT id FROM reference_sources WHERE url = ?')
        .get(url);
    if (duplicate) {
        throw new BusinessError('source-exists', '这个来源链接已经登记。', 409);
    }
    const timestamp = nowIso();
    const result = db
        .prepare(`INSERT INTO reference_sources
         (title, organization, source_type, scope, url, description, edition, origin, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`)
        .run(title, organization, sourceType, scope, url, description, edition, enabled ? 1 : 0, timestamp, timestamp);
    return requireSource(db, Number(result.lastInsertRowid));
}
export function updateReferenceSource(db, id, input) {
    const current = requireSource(db, id);
    const payload = asRecord(input);
    if (current.origin === 'builtin') {
        const editable = Object.entries(payload).filter(([key, value]) => key !== 'enabled' && value !== undefined);
        if (editable.length > 0) {
            throw new BusinessError('builtin-source-readonly', '内置来源只能切换启用状态，不能修改标题、链接或删除。');
        }
        if (!hasValue(payload, 'enabled'))
            return current;
        const enabled = readEnabled(payload.enabled);
        db.prepare('UPDATE reference_sources SET enabled = ?, updated_at = ? WHERE id = ?').run(enabled ? 1 : 0, nowIso(), id);
        return requireSource(db, id);
    }
    let title = current.title;
    let organization = current.organization;
    let sourceType = current.sourceType;
    let scope = current.scope;
    let url = current.url;
    let description = current.description;
    let edition = current.edition;
    let enabled = current.enabled;
    let changed = false;
    if (hasValue(payload, 'title')) {
        title = readText(payload.title, '标题', 120);
        changed = true;
    }
    if (hasValue(payload, 'organization')) {
        organization = readText(payload.organization, '机构', 100);
        changed = true;
    }
    if (hasValue(payload, 'sourceType')) {
        sourceType = readSourceType(payload.sourceType);
        changed = true;
    }
    if (hasValue(payload, 'scope')) {
        scope = readScope(payload.scope);
        changed = true;
    }
    if (hasValue(payload, 'url')) {
        const rawUrl = readText(payload.url, '来源链接', 2000);
        url = normalizeReferenceUrl(rawUrl, scope);
        changed = true;
    }
    else if (hasValue(payload, 'scope')) {
        url = normalizeReferenceUrl(url, scope);
        changed = true;
    }
    if (hasValue(payload, 'description')) {
        description = readOptionalText(payload.description, '说明', 500);
        changed = true;
    }
    if (hasValue(payload, 'edition')) {
        edition = readOptionalText(payload.edition, '版本', 100);
        changed = true;
    }
    if (hasValue(payload, 'enabled')) {
        enabled = readEnabled(payload.enabled);
        changed = true;
    }
    if (!changed)
        return current;
    const duplicate = db
        .prepare('SELECT id FROM reference_sources WHERE url = ? AND id <> ?')
        .get(url, id);
    if (duplicate) {
        throw new BusinessError('source-exists', '这个来源链接已经登记。', 409);
    }
    db.prepare(`UPDATE reference_sources
     SET title = ?, organization = ?, source_type = ?, scope = ?, url = ?,
         description = ?, edition = ?, enabled = ?, updated_at = ?
     WHERE id = ?`).run(title, organization, sourceType, scope, url, description, edition, enabled ? 1 : 0, nowIso(), id);
    return requireSource(db, id);
}
export function deleteReferenceSource(db, id) {
    const current = requireSource(db, id);
    if (current.origin === 'builtin') {
        throw new BusinessError('builtin-source-readonly', '内置来源不能删除，只能停用。', 409);
    }
    db.prepare('DELETE FROM reference_sources WHERE id = ?').run(id);
}
export function recordReferenceCitation(db, input) {
    const accessedAt = input.accessedAt ?? nowIso();
    db.prepare(`INSERT INTO reference_citations
       (source_id, title, organization, source_type, origin, url, accessed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(url) DO UPDATE SET
       source_id = excluded.source_id,
       title = excluded.title,
       organization = excluded.organization,
       source_type = excluded.source_type,
       origin = excluded.origin,
       accessed_at = excluded.accessed_at`).run(input.sourceId, input.title, input.organization, input.sourceType, input.origin, input.url, accessedAt);
}
export function listReferenceCitations(db, options = {}) {
    const limit = Math.max(1, Math.min(options.limit ?? 30, 100));
    const rows = db
        .prepare(`SELECT id, source_id, title, organization, source_type, origin, url, accessed_at
       FROM reference_citations
       ORDER BY accessed_at DESC, id DESC
       LIMIT ?`)
        .all(limit);
    return rows.map(toCitation);
}
