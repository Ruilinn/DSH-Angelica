import z from '@deepseek-ai/schemastery';
import { ANGELICA_AGENT_ROLE_DEFINITIONS, ANGELICA_ROLE_TOOL_ALLOWLISTS, } from './agent-roles.js';
export const name = 'angelica-role-policy';
export const inject = ['tools'];
export const Config = z.object({
    role: z
        .union(['data', 'knowledge', 'coach'])
        .description('Angelica specialist role governed by this preset plugin')
        .required(),
});
function isMissingToolError(message) {
    return /tools\.restrict\(\) names unknown global tool/.test(message);
}
/**
 * Preset-scoped tool policy for the three read-only Angelica specialists.
 *
 * DSH can change a blank session's preset with `recompose` on the same live
 * agent. A Host-level `agent/created` listener therefore misses ordinary
 * new-session preset selection. This plugin is mounted inside the preset scope
 * instead, so the preset's restriction is inherited by every Agent using it and
 * is rebuilt automatically when the preset is recomposed.
 */
export function apply(ctx, config) {
    const role = ANGELICA_AGENT_ROLE_DEFINITIONS.find((definition) => definition.role === config.role && definition.readOnly);
    if (!role)
        throw new Error(`[angelica] unknown read-only role policy: ${String(config.role)}`);
    const allow = [...ANGELICA_ROLE_TOOL_ALLOWLISTS[role.role]];
    let restriction;
    let applying = false;
    let waitingLogged = false;
    let disposeChange;
    const dispose = () => {
        if (disposeChange) {
            try {
                disposeChange();
            }
            catch {
                // listener already owned by a retired preset scope
            }
            disposeChange = undefined;
        }
        if (restriction) {
            try {
                restriction();
            }
            catch {
                // the preset scope may already have disposed its restriction
            }
            restriction = undefined;
        }
    };
    const tryApply = () => {
        if (restriction || applying)
            return;
        applying = true;
        try {
            if (typeof ctx.tools.restrict !== 'function') {
                throw new Error('tools.restrict() is unavailable in the preset scope');
            }
            const result = ctx.tools.restrict({ allow });
            if (typeof result !== 'function') {
                throw new Error('tools.restrict() did not return a disposer');
            }
            restriction = result;
            if (disposeChange) {
                disposeChange();
                disposeChange = undefined;
            }
            console.log(`[angelica] role policy applied: ${role.displayName} preset=${role.presetId} tools=${allow.length}`);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (isMissingToolError(message)) {
                if (!waitingLogged) {
                    waitingLogged = true;
                    console.log(`[angelica] role policy waiting for Angelica tools: ${role.displayName}`);
                }
                return;
            }
            throw error;
        }
        finally {
            applying = false;
        }
    };
    if (typeof ctx.on === 'function') {
        const registered = ctx.on('tools/change', tryApply);
        if (typeof registered === 'function')
            disposeChange = registered;
    }
    tryApply();
    if (typeof ctx.effect === 'function') {
        ctx.effect(() => dispose);
    }
    else {
        dispose();
        throw new Error('[angelica] role policy requires ctx.effect() for lifecycle cleanup');
    }
}
