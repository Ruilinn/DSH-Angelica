import { readFileSync } from 'node:fs';
import { browseConcepts, browseObservations, CONCEPT_SORTS, CONCEPT_STATUSES, DEFAULT_BROWSE_PAGE_SIZE, getConceptBrowseDetail, MAX_BROWSE_PAGE_SIZE, } from './browse.js';
import { createDietEntry, deleteDietEntry, getDietDay, getDietTrend } from './business/diet.js';
import { BusinessError } from './business/errors.js';
import { searchFoods } from './business/foods.js';
import { createGoal, deleteGoal, listGoals, updateGoal } from './business/goals.js';
import { createMemoryEntry, deleteMemoryEntry, listMemoryEntries, updateMemoryEntry, } from './memory.js';
import { createReferenceSource, deleteReferenceSource, listReferenceCitations, listReferenceSources, updateReferenceSource, } from './reference-sources.js';
import { getPhaReportReview } from './report-reviews.js';
import { deletePhaReport, generateWeeklyReport, getPhaReport, listPhaReports, PHA_REPORT_DEFAULT_LIMIT, PHA_REPORT_MAX_LIMIT, } from './reports.js';
import { createTrainingPlan, createWorkoutSession, deleteTrainingPlan, deleteWorkoutSession, getTrainingDay, getTrainingSummary, listTrainingPlans, updateTrainingPlan, } from './business/training.js';
import { createDatabaseProfileProvider } from './profile-store.js';
import { createSelfTestRecord, deleteSelfTestRecords, listSelfTestRecords, updateSelfTestRecord, } from './self-test.js';
import { parseExcludeSourcesParam } from './source-filter.js';
import { buildAngelicaStatus, buildAngelicaTrend, setWatchPollingEnabled, setWriteToolsEnabled, } from './status.js';
export const ANGELICA_API_VERSION = 1;
export const ANGELICA_API_PREFIX = '/api/angelica';
function readPluginVersion() {
    try {
        const raw = readFileSync(new URL('../package.json', import.meta.url), 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            const version = parsed.version;
            if (typeof version === 'string' && version.length > 0)
                return version;
        }
    }
    catch {
        // fall back to a stable placeholder
    }
    return '0.0.0';
}
function writeJson(response, statusCode, payload) {
    const body = JSON.stringify(payload);
    response.statusCode = statusCode;
    response.setHeader('content-type', 'application/json; charset=utf-8');
    response.setHeader('cache-control', 'no-store');
    response.setHeader('content-length', String(Buffer.byteLength(body)));
    response.end(body);
}
function writeJsonHead(response, statusCode, payload) {
    const body = JSON.stringify(payload);
    response.statusCode = statusCode;
    response.setHeader('content-type', 'application/json; charset=utf-8');
    response.setHeader('cache-control', 'no-store');
    response.setHeader('content-length', String(Buffer.byteLength(body)));
    response.end();
}
function methodNotAllowed(response, allow) {
    response.setHeader('allow', allow);
    writeJson(response, 405, {
        ok: false,
        error: 'method-not-allowed',
        apiVersion: ANGELICA_API_VERSION,
    });
}
function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
function parsePageParam(raw) {
    if (raw === null || raw.trim() === '')
        return 1;
    if (!/^\d+$/.test(raw.trim()))
        return null;
    const value = Number.parseInt(raw, 10);
    return Number.isSafeInteger(value) && value >= 1 ? value : null;
}
function parsePageSizeParam(raw) {
    if (raw === null || raw.trim() === '')
        return DEFAULT_BROWSE_PAGE_SIZE;
    if (!/^\d+$/.test(raw.trim()))
        return null;
    const value = Number.parseInt(raw, 10);
    if (!Number.isSafeInteger(value) || value < 1 || value > MAX_BROWSE_PAGE_SIZE)
        return null;
    return value;
}
function parseIdParam(raw) {
    if (raw === null || raw.trim() === '' || !/^\d+$/.test(raw.trim()))
        return null;
    const value = Number.parseInt(raw.trim(), 10);
    return Number.isSafeInteger(value) && value > 0 ? value : null;
}
async function readJsonBody(request, maxBytes = 256 * 1024) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buffer.length;
        if (size > maxBytes)
            throw new BusinessError('body-too-large', '请求内容过大', 413);
        chunks.push(buffer);
    }
    if (size === 0)
        throw new BusinessError('invalid-body', '请求内容不能为空');
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }
    catch {
        throw new BusinessError('invalid-json', '请求内容不是有效 JSON');
    }
}
function writeRouteError(response, error, fallbackCode) {
    if (error instanceof BusinessError) {
        writeJson(response, error.statusCode, {
            ok: false,
            error: error.code,
            detail: error.message,
            apiVersion: ANGELICA_API_VERSION,
        });
        return;
    }
    writeJson(response, 500, {
        ok: false,
        error: fallbackCode,
        detail: errorMessage(error),
        apiVersion: ANGELICA_API_VERSION,
    });
}
function profilePayload(profile) {
    return {
        id: profile.id,
        displayName: profile.displayName,
        sex: profile.sex,
        birthDate: profile.birthDate,
        bloodType: profile.bloodType,
    };
}
export function buildAngelicaPing(config, schemaVersion, pluginVersion = readPluginVersion()) {
    return {
        ok: true,
        plugin: 'dsh-angelica',
        version: pluginVersion,
        apiVersion: ANGELICA_API_VERSION,
        schemaVersion,
        timezone: config.timezone,
        watchPollSeconds: config.watchPollSeconds,
    };
}
export function createAngelicaRoutes(deps) {
    const { db, config, schemaVersion } = deps;
    const pluginVersion = deps.pluginVersion ?? readPluginVersion();
    const profileProvider = deps.profileProvider ?? createDatabaseProfileProvider(db, config.timezone);
    return [
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/ping`,
            handler(request, response) {
                if (request.method !== 'GET' && request.method !== 'HEAD') {
                    methodNotAllowed(response, 'GET, HEAD');
                    return;
                }
                let payload;
                try {
                    payload = buildAngelicaPing(config, schemaVersion(), pluginVersion);
                }
                catch {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'schema-unavailable',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                if (request.method === 'HEAD') {
                    writeJsonHead(response, 200, payload);
                    return;
                }
                writeJson(response, 200, payload);
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/status`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                try {
                    const url = new URL(request.url ?? '/', 'http://localhost');
                    writeJson(response, 200, buildAngelicaStatus(db, config, schemaVersion(), pluginVersion, ANGELICA_API_VERSION, profileProvider.activeProfile(), parseExcludeSourcesParam(url.searchParams.get('excludeSources'))));
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'status-unavailable',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/profiles`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                try {
                    const active = profileProvider.activeProfile();
                    const profiles = profileProvider.listProfiles().map((profile) => ({
                        ...profilePayload(profile),
                        active: profile.id === active.id,
                    }));
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        activeProfileId: active.id,
                        profiles,
                    });
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'profiles-unavailable',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/profile`,
            handler: async (request, response) => {
                if (request.method !== 'PATCH') {
                    methodNotAllowed(response, 'PATCH');
                    return;
                }
                try {
                    if (!profileProvider.updateActiveProfile) {
                        throw new BusinessError('profile-update-unavailable', '当前 Host 不支持修改基本信息', 501);
                    }
                    const payload = await readJsonBody(request);
                    const profile = profileProvider.updateActiveProfile(payload);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        profile: profilePayload(profile),
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'profile-update-failed');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/sync`,
            handler(request, response) {
                if (request.method !== 'POST') {
                    methodNotAllowed(response, 'POST');
                    return;
                }
                try {
                    const outcome = deps.syncNow();
                    if (!outcome.ok) {
                        writeJson(response, 500, {
                            ok: false,
                            error: 'sync-failed',
                            detail: outcome.error,
                            apiVersion: ANGELICA_API_VERSION,
                        });
                        return;
                    }
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        result: outcome.result,
                    });
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'sync-failed',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/trend`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const conceptId = url.searchParams.get('concept');
                const source = (url.searchParams.get('source') ?? '').trim() || undefined;
                const excludeSources = parseExcludeSourcesParam(url.searchParams.get('excludeSources'));
                const daysValue = Number.parseInt(url.searchParams.get('days') ?? '30', 10);
                if (!conceptId) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'concept-required',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                if (!Number.isFinite(daysValue) || daysValue < 1 || daysValue > 365) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-days',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                try {
                    const trend = buildAngelicaTrend(db, config, conceptId, daysValue, ANGELICA_API_VERSION, source, excludeSources);
                    if (!trend) {
                        writeJson(response, 404, {
                            ok: false,
                            error: 'unknown-concept',
                            apiVersion: ANGELICA_API_VERSION,
                        });
                        return;
                    }
                    writeJson(response, 200, trend);
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'trend-unavailable',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/self-test`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' && method !== 'POST' && method !== 'PATCH' && method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, PATCH, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            records: listSelfTestRecords(db),
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        const record = createSelfTestRecord(db, payload);
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            record,
                        });
                        return;
                    }
                    if (method === 'PATCH') {
                        const payload = await readJsonBody(request);
                        const record = updateSelfTestRecord(db, payload);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            record,
                        });
                        return;
                    }
                    const ids = (url.searchParams.get('ids') ?? '')
                        .split(',')
                        .map((value) => value.trim())
                        .filter((value) => value.length > 0)
                        .map((value) => Number(value));
                    const observationIds = deleteSelfTestRecords(db, ids);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        observationIds,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'self-test-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/concepts`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const excludeSources = parseExcludeSourcesParam(url.searchParams.get('excludeSources'));
                const idRaw = url.searchParams.get('id');
                if (idRaw !== null) {
                    const id = idRaw.trim();
                    if (id.length === 0) {
                        writeJson(response, 400, {
                            ok: false,
                            error: 'concept-required',
                            apiVersion: ANGELICA_API_VERSION,
                        });
                        return;
                    }
                    try {
                        const detail = getConceptBrowseDetail(db, id, excludeSources);
                        if (!detail) {
                            writeJson(response, 404, {
                                ok: false,
                                error: 'unknown-concept',
                                apiVersion: ANGELICA_API_VERSION,
                            });
                            return;
                        }
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            ...detail,
                        });
                    }
                    catch (error) {
                        writeJson(response, 500, {
                            ok: false,
                            error: 'concepts-unavailable',
                            detail: errorMessage(error),
                            apiVersion: ANGELICA_API_VERSION,
                        });
                    }
                    return;
                }
                const queryText = (url.searchParams.get('q') ?? '').trim();
                if (queryText.length > 200) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'query-too-long',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const domain = (url.searchParams.get('domain') ?? '').trim() || undefined;
                const status = (url.searchParams.get('status') ?? '').trim();
                if (status && !CONCEPT_STATUSES.includes(status)) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-status',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const sortRaw = (url.searchParams.get('sort') ?? 'name').trim();
                if (!CONCEPT_SORTS.includes(sortRaw)) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-sort',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const orderRaw = (url.searchParams.get('order') ?? '').trim().toLowerCase();
                if (orderRaw && orderRaw !== 'asc' && orderRaw !== 'desc') {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-order',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const page = parsePageParam(url.searchParams.get('page'));
                if (page === null) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-page',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const pageSize = parsePageSizeParam(url.searchParams.get('pageSize'));
                if (pageSize === null) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-page-size',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                try {
                    const result = browseConcepts(db, {
                        query: queryText || undefined,
                        domain,
                        status: status || undefined,
                        sort: sortRaw,
                        order: orderRaw ? orderRaw : undefined,
                        page,
                        pageSize,
                        excludeSources,
                    });
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'concepts-unavailable',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/observations`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const excludeSources = parseExcludeSourcesParam(url.searchParams.get('excludeSources'));
                const startRaw = url.searchParams.get('start');
                const endRaw = url.searchParams.get('end');
                let start;
                let end;
                if (startRaw !== null && startRaw.trim() !== '') {
                    start = Number(startRaw);
                    if (!Number.isFinite(start)) {
                        writeJson(response, 400, {
                            ok: false,
                            error: 'invalid-start',
                            apiVersion: ANGELICA_API_VERSION,
                        });
                        return;
                    }
                }
                if (endRaw !== null && endRaw.trim() !== '') {
                    end = Number(endRaw);
                    if (!Number.isFinite(end)) {
                        writeJson(response, 400, {
                            ok: false,
                            error: 'invalid-end',
                            apiVersion: ANGELICA_API_VERSION,
                        });
                        return;
                    }
                }
                if (start !== undefined && end !== undefined && start > end) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-range',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const page = parsePageParam(url.searchParams.get('page'));
                if (page === null) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-page',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const pageSize = parsePageSizeParam(url.searchParams.get('pageSize'));
                if (pageSize === null) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-page-size',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                try {
                    const result = browseObservations(db, {
                        concept: (url.searchParams.get('concept') ?? '').trim() || undefined,
                        source: (url.searchParams.get('source') ?? '').trim() || undefined,
                        granularity: (url.searchParams.get('granularity') ?? '').trim() || undefined,
                        start,
                        end,
                        page,
                        pageSize,
                        excludeSources,
                    });
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'observations-unavailable',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/foods`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const query = (url.searchParams.get('q') ?? '').trim();
                if (query.length > 200) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'query-too-long',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const page = parsePageParam(url.searchParams.get('page'));
                if (page === null) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-page',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                const pageSize = parsePageSizeParam(url.searchParams.get('pageSize'));
                if (pageSize === null) {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-page-size',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                try {
                    const result = searchFoods(db, { query, page, pageSize });
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'foods-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/diet`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' && method !== 'POST' && method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        const day = url.searchParams.get('day');
                        const result = getDietDay(db, config.timezone, day);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            ...result,
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        const result = createDietEntry(db, config.timezone, payload);
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            ...result,
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '记录 ID 不正确');
                    const result = deleteDietEntry(db, config.timezone, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        id,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'diet-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/diet/trend`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const metric = (url.searchParams.get('metric') ?? '').trim() || 'energyKcal';
                const days = Number(url.searchParams.get('days') ?? '7');
                const end = url.searchParams.get('end');
                try {
                    const result = getDietTrend(db, config.timezone, metric, days, end);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'diet-trend-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/training`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const day = url.searchParams.get('day');
                const excludeSources = parseExcludeSourcesParam(url.searchParams.get('excludeSources'));
                try {
                    const result = getTrainingDay(db, config.timezone, day, excludeSources);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'training-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/training/summary`,
            handler(request, response) {
                if (request.method !== 'GET') {
                    methodNotAllowed(response, 'GET');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const from = url.searchParams.get('from');
                const to = url.searchParams.get('to');
                const excludeSources = parseExcludeSourcesParam(url.searchParams.get('excludeSources'));
                try {
                    const result = getTrainingSummary(db, config.timezone, from, to, excludeSources);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'training-summary-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/training/sessions`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'POST' && method !== 'DELETE') {
                    methodNotAllowed(response, 'POST, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        const result = createWorkoutSession(db, config.timezone, payload);
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            ...result,
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '记录 ID 不正确');
                    deleteWorkoutSession(db, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        id,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'training-write-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/training/plans`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' &&
                    method !== 'POST' &&
                    method !== 'PATCH' &&
                    method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, PATCH, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        const excludeSources = parseExcludeSourcesParam(url.searchParams.get('excludeSources'));
                        const result = listTrainingPlans(db, excludeSources);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            ...result,
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        const plan = createTrainingPlan(db, payload);
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            plan,
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '计划 ID 不正确');
                    if (method === 'PATCH') {
                        const payload = await readJsonBody(request);
                        const plan = updateTrainingPlan(db, id, payload);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            plan,
                        });
                        return;
                    }
                    const result = deleteTrainingPlan(db, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'training-plans-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/goals`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' &&
                    method !== 'POST' &&
                    method !== 'PATCH' &&
                    method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, PATCH, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        const status = url.searchParams.get('status') ?? undefined;
                        const result = listGoals(db, config.timezone, status);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            ...result,
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        const goal = createGoal(db, config.timezone, payload, 'manual');
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            goal,
                        });
                        return;
                    }
                    if (method === 'PATCH') {
                        const id = parseIdParam(url.searchParams.get('id'));
                        if (id === null)
                            throw new BusinessError('invalid-id', '目标 ID 不正确');
                        const payload = await readJsonBody(request);
                        const goal = updateGoal(db, config.timezone, id, payload);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            goal,
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '目标 ID 不正确');
                    const result = deleteGoal(db, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        ...result,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'goals-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/reference-sources`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' &&
                    method !== 'POST' &&
                    method !== 'PATCH' &&
                    method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, PATCH, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        const sources = listReferenceSources(db);
                        const citations = listReferenceCitations(db, { limit: 20 });
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            sources,
                            citations,
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        const source = createReferenceSource(db, payload);
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            source,
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '来源 ID 不正确');
                    if (method === 'PATCH') {
                        const payload = await readJsonBody(request);
                        const source = updateReferenceSource(db, id, payload);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            source,
                        });
                        return;
                    }
                    deleteReferenceSource(db, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        id,
                        deleted: true,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'reference-sources-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/memory`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' &&
                    method !== 'POST' &&
                    method !== 'PATCH' &&
                    method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, PATCH, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        const raw = (url.searchParams.get('includeExpired') ?? '').toLowerCase();
                        const includeExpired = raw === '1' || raw === 'true';
                        const entries = listMemoryEntries(db, { includeExpired, limit: 100 });
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            entries,
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
                            throw new BusinessError('invalid-memory-input', '请求内容必须是记忆对象。');
                        }
                        const entry = createMemoryEntry(db, {
                            ...payload,
                            source: 'manual',
                        });
                        writeJson(response, 201, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            entry,
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '记忆 ID 不正确');
                    if (method === 'PATCH') {
                        const payload = await readJsonBody(request);
                        if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
                            throw new BusinessError('invalid-memory-input', '请求内容必须是记忆对象。');
                        }
                        const entry = updateMemoryEntry(db, id, payload);
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            entry,
                        });
                        return;
                    }
                    deleteMemoryEntry(db, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        id,
                        deleted: true,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'memory-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/reports`,
            handler: async (request, response) => {
                const method = request.method ?? 'GET';
                if (method !== 'GET' && method !== 'POST' && method !== 'DELETE') {
                    methodNotAllowed(response, 'GET, POST, DELETE');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                try {
                    if (method === 'GET') {
                        const rawId = url.searchParams.get('id');
                        if (rawId !== null) {
                            const id = parseIdParam(rawId);
                            if (id === null)
                                throw new BusinessError('invalid-id', '报告 ID 不正确');
                            writeJson(response, 200, {
                                ok: true,
                                apiVersion: ANGELICA_API_VERSION,
                                report: getPhaReport(db, id),
                                review: getPhaReportReview(db, id),
                            });
                            return;
                        }
                        const rawLimit = url.searchParams.get('limit');
                        let limit = PHA_REPORT_DEFAULT_LIMIT;
                        if (rawLimit !== null && rawLimit.trim() !== '') {
                            if (!/^\d+$/.test(rawLimit.trim())) {
                                throw new BusinessError('invalid-limit', 'limit 必须是正整数');
                            }
                            limit = Number(rawLimit);
                            if (limit < 1 || limit > PHA_REPORT_MAX_LIMIT) {
                                throw new BusinessError('invalid-limit', `limit 必须在 1 到 ${PHA_REPORT_MAX_LIMIT} 之间`);
                            }
                        }
                        const reports = listPhaReports(db, { limit });
                        writeJson(response, 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            count: reports.length,
                            reports,
                        });
                        return;
                    }
                    if (method === 'POST') {
                        const payload = await readJsonBody(request);
                        if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
                            throw new BusinessError('invalid-report-request', '请求内容必须是 JSON 对象');
                        }
                        const record = payload;
                        if (record.kind !== undefined && record.kind !== 'weekly') {
                            throw new BusinessError('invalid-report-kind', '目前仅支持 weekly 周报');
                        }
                        if (record.weekStart !== undefined && typeof record.weekStart !== 'string') {
                            throw new BusinessError('invalid-week-start', '周起始日期必须是 YYYY-MM-DD');
                        }
                        const generated = generateWeeklyReport(db, config, {
                            weekStart: record.weekStart,
                            source: 'manual',
                        });
                        writeJson(response, generated.created ? 201 : 200, {
                            ok: true,
                            apiVersion: ANGELICA_API_VERSION,
                            created: generated.created,
                            report: generated.report,
                            review: getPhaReportReview(db, generated.report.id),
                        });
                        return;
                    }
                    const id = parseIdParam(url.searchParams.get('id'));
                    if (id === null)
                        throw new BusinessError('invalid-id', '报告 ID 不正确');
                    deletePhaReport(db, id);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        id,
                        deleted: true,
                    });
                }
                catch (error) {
                    writeRouteError(response, error, 'reports-unavailable');
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/polling`,
            handler(request, response) {
                if (request.method !== 'POST') {
                    methodNotAllowed(response, 'POST');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const raw = (url.searchParams.get('enabled') ?? '').toLowerCase();
                if (raw !== '1' && raw !== '0' && raw !== 'true' && raw !== 'false') {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-enabled',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                try {
                    const enabled = raw === '1' || raw === 'true';
                    const value = setWatchPollingEnabled(db, enabled);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        pollingEnabled: value,
                    });
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'polling-update-failed',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
        {
            kind: 'exact',
            path: `${ANGELICA_API_PREFIX}/write-tools`,
            handler(request, response) {
                if (request.method !== 'POST') {
                    methodNotAllowed(response, 'POST');
                    return;
                }
                const url = new URL(request.url ?? '/', 'http://localhost');
                const raw = (url.searchParams.get('enabled') ?? '').toLowerCase();
                if (raw !== '1' && raw !== '0' && raw !== 'true' && raw !== 'false') {
                    writeJson(response, 400, {
                        ok: false,
                        error: 'invalid-enabled',
                        apiVersion: ANGELICA_API_VERSION,
                    });
                    return;
                }
                try {
                    const enabled = raw === '1' || raw === 'true';
                    const value = setWriteToolsEnabled(db, enabled);
                    writeJson(response, 200, {
                        ok: true,
                        apiVersion: ANGELICA_API_VERSION,
                        writeToolsEnabled: value,
                    });
                }
                catch (error) {
                    writeJson(response, 500, {
                        ok: false,
                        error: 'write-tools-update-failed',
                        detail: errorMessage(error),
                        apiVersion: ANGELICA_API_VERSION,
                    });
                }
            },
        },
    ];
}
