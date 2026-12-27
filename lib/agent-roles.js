/**
 * Display and capability policy for the four Angelica DSH agents.
 *
 * The coordinator deliberately keeps the legacy `angelica-health-coach` preset id:
 * existing sessions, stored-session restoration and the custom Angelica rail
 * continue to point at the same preset. The three specialist presets are new.
 */
export const ANGELICA_COORDINATOR_PRESET = 'angelica-health-coach';
export const ANGELICA_DATA_PRESET = 'angelica-poria';
export const ANGELICA_KNOWLEDGE_PRESET = 'angelica-salvia';
export const ANGELICA_COACH_PRESET = 'angelica-cassia';
export const ANGELICA_CORE_READ_ONLY_TOOLS = [
    'angelica_status',
    'angelica_list_concepts',
    'angelica_list_observations',
    'angelica_analyze_metric_stats',
    'angelica_analyze_metric_correlation',
    'angelica_analyze_weekday_pattern',
    'angelica_list_goals',
];
/** Source discovery/fetch is Host-gated to Salvia (the knowledge specialist). */
export const ANGELICA_REFERENCE_RETRIEVAL_TOOLS = [
    'angelica_search_reference_sources',
    'angelica_fetch_reference_source',
];
/** Controlled source-library tools. Search/fetch are Host-gated to Salvia. */
export const ANGELICA_REFERENCE_TOOLS = [
    'angelica_list_reference_sources',
    ...ANGELICA_REFERENCE_RETRIEVAL_TOOLS,
];
/** Read-only memory visibility. Writing memory is coordinator-only. */
export const ANGELICA_MEMORY_READ_TOOLS = ['angelica_list_memory'];
/** Report visibility is coordinator-only; generation is a coordinator write. */
export const ANGELICA_REPORT_READ_TOOLS = ['angelica_list_reports', 'angelica_get_report'];
export const ANGELICA_REPORT_WRITE_TOOLS = [
    'angelica_generate_weekly_report',
    'angelica_save_report_review',
    'angelica_apply_report_action',
];
export const ANGELICA_READ_ONLY_TOOLS = [
    ...ANGELICA_CORE_READ_ONLY_TOOLS,
    ...ANGELICA_REFERENCE_TOOLS,
    ...ANGELICA_MEMORY_READ_TOOLS,
    ...ANGELICA_REPORT_READ_TOOLS,
];
/**
 * Specialist allowlists are intentionally narrower than the union of all
 * read-only Angelica tools: only Salvia may discover/fetch sources, and only
 * Salvia and Cassia may read memory. Poria stays with the core data tools.
 */
export const ANGELICA_ROLE_TOOL_ALLOWLISTS = {
    data: [...ANGELICA_CORE_READ_ONLY_TOOLS],
    knowledge: [
        ...ANGELICA_CORE_READ_ONLY_TOOLS,
        ...ANGELICA_REFERENCE_TOOLS,
        ...ANGELICA_MEMORY_READ_TOOLS,
    ],
    coach: [...ANGELICA_CORE_READ_ONLY_TOOLS, ...ANGELICA_MEMORY_READ_TOOLS],
};
const READ_ONLY_TOOL_SET = new Set(ANGELICA_READ_ONLY_TOOLS);
export function isAngelicaReadOnlyTool(toolName) {
    return READ_ONLY_TOOL_SET.has(toolName);
}
export const ANGELICA_AGENT_ROLE_DEFINITIONS = [
    {
        presetId: ANGELICA_COORDINATOR_PRESET,
        role: 'coordinator',
        displayName: 'Angelica（当归）',
        readOnly: false,
    },
    {
        presetId: ANGELICA_DATA_PRESET,
        role: 'data',
        displayName: 'Poria（茯苓）',
        readOnly: true,
    },
    {
        presetId: ANGELICA_KNOWLEDGE_PRESET,
        role: 'knowledge',
        displayName: 'Salvia（丹参）',
        readOnly: true,
    },
    {
        presetId: ANGELICA_COACH_PRESET,
        role: 'coach',
        displayName: 'Cassia（决明子）',
        readOnly: true,
    },
];
export function findAngelicaAgentRole(presetId) {
    if (typeof presetId !== 'string' || presetId.length === 0)
        return undefined;
    return ANGELICA_AGENT_ROLE_DEFINITIONS.find((role) => role.presetId === presetId);
}
