import { resolveConfig } from './config.js';
import { getSchemaVersion, openDatabase } from './db.js';
import { isWatchPollingEnabled, isWriteToolsEnabled, recordWatchSyncResult, } from './status.js';
import { registerAngelicaTools } from './tools.js';
import { registerHealthCoachWriteGate } from './tool-gate.js';
import { createAngelicaRoutes } from './web.js';
import { syncWatchOnce } from './watch-sync.js';
export { Config } from './schema.js';
export const name = 'dsh-angelica';
export const inject = ['tools', 'timer', 'web', 'webServer'];
export function apply(ctx, config) {
    const resolved = resolveConfig(config ?? {});
    const db = openDatabase(resolved);
    let disposed = false;
    let timerDispose;
    let lastWatchError = null;
    let dbClosed = false;
    const routeDisposers = [];
    const closeDatabase = () => {
        if (dbClosed)
            return;
        dbClosed = true;
        try {
            db.close();
        }
        catch {
            // database already closed
        }
    };
    const cleanup = () => {
        disposed = true;
        if (timerDispose) {
            try {
                timerDispose();
            }
            catch {
                // the timer service may already have disposed it
            }
            timerDispose = undefined;
        }
        for (const dispose of routeDisposers.splice(0)) {
            try {
                dispose();
            }
            catch {
                // the web server may already have disposed the route
            }
        }
        closeDatabase();
    };
    try {
        if (typeof ctx.effect === 'function') {
            ctx.effect(() => cleanup);
        }
        const runWatchSync = (origin) => {
            if (disposed)
                return { ok: false, error: 'plugin-disposed' };
            try {
                const result = syncWatchOnce(db, resolved);
                lastWatchError = null;
                if (result.skipped) {
                    if (origin !== 'timer') {
                        console.log(`[angelica] watch-sync: skipped (${result.reason ?? 'unknown'})`);
                    }
                }
                else if (result.inserted + result.updated > 0) {
                    console.log(`[angelica] watch-sync: mode=${result.snapshotMode ?? 'unknown'} rows=${result.rowsRead} inserted=${result.inserted} updated=${result.updated} unchanged=${result.unchanged} skipped=${result.skippedRows} concepts=${result.conceptsCreated} batch=${result.batchId ?? '-'} cursor=${result.cursor ?? '-'}`);
                }
                else if (origin !== 'timer') {
                    console.log(`[angelica] watch-sync: up to date (rows=${result.rowsRead}, cursor=${result.cursor ?? '-'})`);
                }
                recordWatchSyncResult(db, result);
                return { ok: true, result };
            }
            catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                if (message !== lastWatchError) {
                    console.error(`[angelica] watch-sync failed: ${message}`);
                    lastWatchError = message;
                }
                return { ok: false, error: message };
            }
        };
        const registered = registerAngelicaTools(ctx, db, resolved, ctx.web);
        const disposeWriteGate = registerHealthCoachWriteGate(ctx, {
            timezone: resolved.timezone,
            writeToolsEnabled: () => isWriteToolsEnabled(db),
        });
        if (disposeWriteGate)
            routeDisposers.push(disposeWriteGate);
        const routePaths = [];
        if (ctx.webServer && typeof ctx.webServer.register === 'function') {
            for (const route of createAngelicaRoutes({
                db,
                config: resolved,
                schemaVersion: () => getSchemaVersion(db),
                syncNow: () => runWatchSync('manual'),
            })) {
                routeDisposers.push(ctx.webServer.register(route));
                routePaths.push(route.path);
            }
        }
        else {
            console.log('[angelica] web: webServer service unavailable; UI API not registered');
        }
        console.log(`[angelica] ready: db=${resolved.databasePath} schema=${getSchemaVersion(db)} tools=${registered.join(',')} watchPollSeconds=${resolved.watchPollSeconds}${routePaths.length > 0 ? ` web=${routePaths.join(',')}` : ''}`);
        if (typeof ctx.interval === 'function') {
            if (isWatchPollingEnabled(db)) {
                runWatchSync('startup');
            }
            else {
                console.log('[angelica] watch-sync: polling disabled by configuration');
            }
            const dispose = ctx.interval(() => {
                if (isWatchPollingEnabled(db))
                    runWatchSync('timer');
            }, resolved.watchPollSeconds * 1000);
            if (typeof dispose === 'function')
                timerDispose = dispose;
        }
        else {
            console.log('[angelica] watch-sync: timer service unavailable; polling not started');
        }
    }
    catch (error) {
        cleanup();
        throw error;
    }
}
