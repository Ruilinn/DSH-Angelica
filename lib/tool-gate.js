import { ANGELICA_REFERENCE_RETRIEVAL_TOOLS, ANGELICA_REPORT_READ_TOOLS, ANGELICA_REPORT_WRITE_TOOLS, findAngelicaAgentRole, isAngelicaReadOnlyTool, } from './agent-roles.js';
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
function text(value) {
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    return undefined;
}
function clip(value, limit = 160) {
    return value.length > limit ? `${value.slice(0, limit)}…` : value;
}
function valueText(value) {
    if (value === undefined || value === null)
        return undefined;
    if (typeof value === 'string')
        return clip(value);
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    if (Array.isArray(value)) {
        const items = value
            .map((item) => valueText(item))
            .filter((item) => item !== undefined);
        return items.length > 0 ? clip(items.join('、')) : undefined;
    }
    try {
        return clip(JSON.stringify(value));
    }
    catch {
        return undefined;
    }
}
function lines(entries) {
    const kept = entries
        .filter((entry) => entry[1] !== undefined && entry[1].length > 0)
        .map(([label, value]) => `${label}：${value}`);
    return kept.length > 0 ? kept.join('\n') : '（无附加参数）';
}
const PLAN_ITEM_STATUS_LABELS = {
    planned: '待练',
    completed: '已完成',
    skipped: '已跳过',
};
function describePlanItems(value) {
    if (!Array.isArray(value) || value.length === 0)
        return '未提供';
    return value
        .map((raw, index) => {
        const item = asRecord(raw);
        const status = text(item.status);
        const head = [
            text(item.day) ?? '日期未提供',
            text(item.title) ?? '标题未提供',
            item.planned_minutes === undefined || item.planned_minutes === null
                ? undefined
                : `${text(item.planned_minutes) ?? valueText(item.planned_minutes) ?? '?'} 分钟`,
            status ? PLAN_ITEM_STATUS_LABELS[status] ?? status : undefined,
        ]
            .filter((part) => part !== undefined && part.length > 0)
            .join(' · ');
        const extra = [
            item.content === undefined || item.content === null
                ? undefined
                : `内容：${clip(valueText(item.content) ?? '', 120)}`,
            item.notes === undefined || item.notes === null
                ? undefined
                : `备注：${clip(valueText(item.notes) ?? '', 120)}`,
        ]
            .filter((part) => part !== undefined && part.length > 0)
            .join('；');
        return `${index + 1}. ${head}${extra ? `\n   ${extra}` : ''}`;
    })
        .join('\n');
}
function describeDietItems(value) {
    if (!Array.isArray(value) || value.length === 0)
        return '未提供';
    return value
        .map((raw, index) => {
        const item = asRecord(raw);
        const name = clip(text(item.food_name) ?? '未命名食物', 100);
        const details = [];
        const grams = valueText(item.grams);
        if (grams !== undefined)
            details.push(`${grams} g`);
        const energy = valueText(item.energy_kcal);
        if (energy !== undefined)
            details.push(`${energy} kcal`);
        const protein = valueText(item.protein_g);
        if (protein !== undefined)
            details.push(`蛋白质 ${protein} g`);
        const fat = valueText(item.fat_g);
        if (fat !== undefined)
            details.push(`脂肪 ${fat} g`);
        const carb = valueText(item.carb_g);
        if (carb !== undefined)
            details.push(`碳水 ${carb} g`);
        const fiber = valueText(item.fiber_g);
        if (fiber !== undefined)
            details.push(`膳食纤维 ${fiber} g`);
        const sodium = valueText(item.sodium_mg);
        if (sodium !== undefined)
            details.push(`钠 ${sodium} mg`);
        const notes = valueText(item.notes);
        if (notes !== undefined)
            details.push(`备注 ${clip(notes, 80)}`);
        return `${index + 1}. ${name}${details.length > 0 ? ` · ${details.join(' · ')}` : ''}`;
    })
        .join('\n');
}
function makeTimeFormatter(timezone) {
    let formatter;
    if (timezone) {
        try {
            formatter = new Intl.DateTimeFormat('zh-CN', {
                timeZone: timezone,
                dateStyle: 'medium',
                timeStyle: 'medium',
                hour12: false,
            });
        }
        catch {
            formatter = undefined;
        }
    }
    return (value) => {
        if (value === undefined || value === null)
            return '未提供';
        if (typeof value !== 'number' || !Number.isFinite(value))
            return String(value);
        try {
            const date = new Date(value * 1000);
            const rendered = formatter?.format(date) ?? date.toISOString();
            return `${rendered}（epoch ${value}）`;
        }
        catch {
            return `epoch ${value}`;
        }
    };
}
function needsApproval(exec) {
    if (!exec.name.startsWith('angelica_'))
        return false;
    if (isAngelicaReadOnlyTool(exec.name))
        return false;
    if (exec.name === 'angelica_settings') {
        const action = asRecord(exec.arguments).action;
        return action === 'set' || action === 'delete';
    }
    return true;
}
const REFERENCE_RETRIEVAL_TOOL_SET = new Set(ANGELICA_REFERENCE_RETRIEVAL_TOOLS);
const REPORT_TOOL_SET = new Set([
    ...ANGELICA_REPORT_READ_TOOLS,
    ...ANGELICA_REPORT_WRITE_TOOLS,
]);
const MEMORY_AUTO_SAVE_TOOL = 'angelica_remember';
function writeDisabledDecision(toolName) {
    return {
        kind: 'deny',
        reason: `Angelica 工具当前处于只读模式，已拒绝 ${toolName}。请在 DSH 设置 > Angelica 中允许写入后重试。`,
    };
}
function readPresetScope(ctx, exec) {
    if (!exec.agent?.session)
        return { kind: 'other' };
    const projections = ctx.get?.('sessionProjections');
    if (!projections || typeof projections.stateOf !== 'function')
        return { kind: 'unknown' };
    try {
        const preset = projections.stateOf(exec.agent.session, 'agentPreset');
        if (preset === undefined)
            return { kind: 'unknown' };
        if (typeof preset !== 'string')
            return { kind: 'other' };
        const role = findAngelicaAgentRole(preset);
        if (!role)
            return { kind: 'other' };
        return role.role === 'coordinator'
            ? { kind: 'coordinator', label: role.displayName }
            : { kind: 'reader', label: role.displayName, role: role.role };
    }
    catch {
        return { kind: 'unknown' };
    }
}
function describeWriteCall(exec, formatTime) {
    const args = asRecord(exec.arguments);
    switch (exec.name) {
        case 'angelica_add_observation':
            return lines([
                ['指标', text(args.concept_id)],
                [
                    '数值',
                    [
                        args.value === undefined ? undefined : `数值 ${text(args.value) ?? valueText(args.value)}`,
                        args.value_text === undefined ? undefined : `文本 ${valueText(args.value_text)}`,
                    ]
                        .filter((item) => item !== undefined)
                        .join('；') || undefined,
                ],
                ['记录单位', text(args.unit_recorded)],
                ['开始时间', args.ts === undefined ? '默认当前时间' : formatTime(args.ts)],
                ['结束时间', args.end_ts === undefined ? undefined : formatTime(args.end_ts)],
                ['粒度', text(args.granularity)],
                ['来源', text(args.source) ?? 'manual'],
                ['设备', text(args.device)],
                ['批次', valueText(args.batch_id)],
                ['备注', valueText(args.notes)],
                ['上下文', valueText(args.context)],
            ]);
        case 'angelica_add_concept':
            return lines([
                ['指标 ID', text(args.id)],
                ['名称', text(args.name)],
                ['领域', text(args.domain)],
                ['单位', text(args.unit)],
                ['值类型', text(args.value_kind)],
                ['聚合', text(args.agg)],
                ['别名', valueText(args.aliases)],
                ['参考范围', valueText(args.ref_range)],
                ['分组', text(args.group_name)],
                ['备注', valueText(args.notes)],
            ]);
        case 'angelica_review_concept':
            return lines([
                ['指标 ID', text(args.id)],
                ['状态', text(args.status)],
                ['备注', valueText(args.notes)],
            ]);
        case 'angelica_settings':
            return lines([
                ['动作', text(args.action)],
                ['键', text(args.key)],
                ['值', valueText(args.value)],
            ]);
        case 'angelica_create_goal':
            return lines([
                ['标题', text(args.title)],
                ['指标', text(args.metric_ref)],
                ['比较方式', text(args.comparator)],
                ['目标值', valueText(args.target_value)],
                ['目标上限', valueText(args.target_value_max)],
                ['周期', text(args.period)],
                ['开始日期', text(args.start_day)],
                ['结束日期', text(args.end_day)],
                ['备注', valueText(args.notes)],
            ]);
        case 'angelica_update_goal':
            return lines([
                ['目标 ID', valueText(args.id)],
                ['标题', text(args.title)],
                ['指标', text(args.metric_ref)],
                ['比较方式', text(args.comparator)],
                ['目标值', valueText(args.target_value)],
                ['目标上限', valueText(args.target_value_max)],
                ['周期', text(args.period)],
                ['开始日期', text(args.start_day)],
                ['结束日期', text(args.end_day)],
                ['状态', text(args.status)],
                ['备注', valueText(args.notes)],
            ]);
        case 'angelica_create_training_plan':
            return lines([
                ['标题', text(args.title)],
                ['开始日期', text(args.start_day) ?? '未提供'],
                ['结束日期', text(args.end_day) ?? '未提供'],
                ['计划项', describePlanItems(args.items)],
                ['备注', valueText(args.notes)],
                ['来源', 'AI（agent）'],
            ]);
        case 'angelica_create_diet_entry':
            return lines([
                ['日期', text(args.day) ?? '未提供'],
                ['时间', text(args.time) ?? '默认 12:00'],
                ['餐次', text(args.meal)],
                ['食物条目', describeDietItems(args.items)],
                ['备注', valueText(args.notes)],
                ['来源', 'AI（agent）'],
            ]);
        case 'angelica_save_report_review':
            return lines([
                ['报告 ID', valueText(args.report_id)],
                ['报告修订号', valueText(args.report_revision)],
                ['AI 解读', valueText(args.interpretation)],
                [
                    '下周行动草案',
                    Array.isArray(args.actions)
                        ? args.actions.map((item, index) => `${index + 1}. ${text(asRecord(item).title) ?? '未命名'}`).join('\n')
                        : '未提供',
                ],
                ['写入范围', '仅保存独立 AI 解读与草案；不改写事实报告，不创建目标或训练计划'],
            ]);
        case 'angelica_apply_report_action':
            return lines([
                ['行动草案 ID', valueText(args.action_id)],
                ['写入范围', '明确批准后将该草案转换为现有目标或训练计划；拒绝则不写入'],
            ]);
        case 'angelica_generate_weekly_report':
            return lines([
                ['报告类型', 'PHA 周报（weekly）'],
                [
                    '报告周期',
                    args.week_start === undefined
                        ? '默认最近完整自然周（周一至周日）'
                        : `周起始 ${text(args.week_start) ?? '未提供'}`,
                ],
                ['来源', 'AI（agent）'],
                ['存储位置', 'Angelica 报告库'],
            ]);
        default: {
            const entries = Object.entries(args)
                .filter(([, value]) => value !== undefined && value !== null && value !== '')
                .slice(0, 12)
                .map(([key, value]) => [key, valueText(value)]);
            return lines(entries);
        }
    }
}
function buildApprovalText(exec, scope, formatTime) {
    const details = describeWriteCall(exec, formatTime);
    const headline = scope.kind === 'coordinator'
        ? `${scope.label} 请求写入 Angelica 数据（${exec.name}）`
        : scope.kind === 'reader'
            ? `Angelica 写操作需要用户批准（${exec.name}；当前会话为只读专家 ${scope.label}）`
            : scope.kind === 'other'
                ? `Angelica 写操作需要用户批准（${exec.name}；当前会话不是 Angelica 协调员预设）`
                : `Angelica 写操作需要用户批准（${exec.name}；当前会话预设未确认）`;
    return `${headline}。\n${details}\n\n只有你明确批准后，本次写入才会执行；拒绝后不会写入。`;
}
export function registerHealthCoachWriteGate(ctx, options = {}) {
    const on = ctx.on;
    if (typeof on !== 'function') {
        console.log('[angelica] write gate: tools/pre-execute events unavailable; gate not registered');
        return undefined;
    }
    const formatTime = makeTimeFormatter(options.timezone);
    const handler = async (exec, next) => {
        if (REFERENCE_RETRIEVAL_TOOL_SET.has(exec.name)) {
            const scope = readPresetScope(ctx, exec);
            if (scope.kind !== 'reader' || scope.role !== 'knowledge') {
                return {
                    kind: 'deny',
                    reason: '仅 Salvia（丹参，健康知识专家）可以使用登记来源检索工具。请由 Angelica 协调员通过 consult_expert 委派。',
                };
            }
            return next();
        }
        if (REPORT_TOOL_SET.has(exec.name)) {
            const scope = readPresetScope(ctx, exec);
            if (scope.kind !== 'coordinator') {
                return {
                    kind: 'deny',
                    reason: '只有 Angelica（当归）协调员可以读取或生成 PHA 周报；专家工具不包含报告库。',
                };
            }
        }
        if (exec.name === MEMORY_AUTO_SAVE_TOOL) {
            if (options.writeToolsEnabled && !options.writeToolsEnabled()) {
                return writeDisabledDecision(exec.name);
            }
            const scope = readPresetScope(ctx, exec);
            if (scope.kind !== 'coordinator') {
                return { kind: 'deny', reason: '只有 Angelica 协调员可以自动保存健康记忆。' };
            }
            return next();
        }
        if (!needsApproval(exec))
            return next();
        if (options.writeToolsEnabled && !options.writeToolsEnabled()) {
            return writeDisabledDecision(exec.name);
        }
        const scope = readPresetScope(ctx, exec);
        const approvalText = buildApprovalText(exec, scope, formatTime);
        const decision = {
            kind: 'ask',
            reason: approvalText,
            displayReason: approvalText,
        };
        return decision;
    };
    const dispose = on.call(ctx, 'tools/pre-execute', handler);
    return typeof dispose === 'function' ? dispose : undefined;
}
