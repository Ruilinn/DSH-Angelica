/**
 * Manual self-test metrics that people can enter without a connected device.
 *
 * The list is intentionally limited to measurements that Apple Watch does not
 * provide. Device and imported observations stay read-only from the manual UI.
 */

export type SelfTestMetricId =
  | 'body_mass'
  | 'height'
  | 'body_fat_percentage'
  | 'skeletal_muscle_mass'
  | 'visceral_fat_level'
  | 'blood_pressure';

export interface SelfTestValueSpec {
  label: string;
  min: number;
  max: number;
  integer: boolean;
  step: number;
}

export interface SelfTestMetricSpec {
  id: SelfTestMetricId;
  label: string;
  unit: string;
  concepts: readonly string[];
  value: SelfTestValueSpec;
  value2?: SelfTestValueSpec;
}

export const SELF_TEST_METRICS: readonly SelfTestMetricSpec[] = [
  {
    id: 'body_mass',
    label: '体重',
    unit: 'kg',
    concepts: ['body_mass'],
    value: { label: '体重', min: 2, max: 500, integer: false, step: 0.1 },
  },
  {
    id: 'height',
    label: '身高',
    unit: 'cm',
    concepts: ['height'],
    value: { label: '身高', min: 50, max: 260, integer: false, step: 0.1 },
  },
  {
    id: 'body_fat_percentage',
    label: '体脂率',
    unit: '%',
    concepts: ['body_fat_percentage'],
    value: { label: '体脂率', min: 1, max: 75, integer: false, step: 0.1 },
  },
  {
    id: 'skeletal_muscle_mass',
    label: '骨骼肌量',
    unit: 'kg',
    concepts: ['skeletal_muscle_mass'],
    value: { label: '骨骼肌量', min: 1, max: 100, integer: false, step: 0.1 },
  },
  {
    id: 'visceral_fat_level',
    label: '内脏脂肪等级',
    unit: '等级',
    concepts: ['visceral_fat_level'],
    value: { label: '内脏脂肪等级', min: 1, max: 60, integer: true, step: 1 },
  },
  {
    id: 'blood_pressure',
    label: '血压',
    unit: 'mmHg',
    concepts: ['blood_pressure_systolic', 'blood_pressure_diastolic'],
    value: { label: '收缩压', min: 50, max: 300, integer: true, step: 1 },
    value2: { label: '舒张压', min: 30, max: 200, integer: true, step: 1 },
  },
];

export const SELF_TEST_CONCEPT_IDS: readonly string[] = SELF_TEST_METRICS.flatMap((metric) => [
  ...metric.concepts,
]);

export const SELF_TEST_NOTES_MAX_LENGTH = 1000;
export const SELF_TEST_MIN_TS = 946684800; // 2000-01-01T00:00:00Z
export const SELF_TEST_MAX_FUTURE_SECONDS = 86400;

export interface SelfTestRecord {
  id: string;
  metric: SelfTestMetricId;
  label: string;
  unit: string;
  ts: number;
  value: number;
  value2: number | null;
  notes: string | null;
  observationIds: number[];
}

export interface SelfTestValidationIssue {
  code: string;
  message: string;
}

export interface ValidatedSelfTestInput {
  metric: SelfTestMetricSpec;
  ts: number;
  value: number;
  value2: number | null;
  notes: string | null;
}

export type SelfTestValidationResult =
  | { ok: true; data: ValidatedSelfTestInput }
  | { ok: false; issue: SelfTestValidationIssue };

export function selfTestMetric(id: string): SelfTestMetricSpec | undefined {
  return SELF_TEST_METRICS.find((metric) => metric.id === id);
}

export function selfTestRecordId(metric: SelfTestMetricId, observationIds: readonly number[]): string {
  return `${metric}:${observationIds.join(':')}`;
}

function validateValue(
  raw: unknown,
  spec: SelfTestValueSpec,
  unit: string,
  code: string,
): { ok: true; value: number } | { ok: false; issue: SelfTestValidationIssue } {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return { ok: false, issue: { code, message: `${spec.label}必须是数字` } };
  }
  if (spec.integer && !Number.isInteger(raw)) {
    return { ok: false, issue: { code, message: `${spec.label}需要填写整数` } };
  }
  if (raw < spec.min || raw > spec.max) {
    return {
      ok: false,
      issue: {
        code,
        message: `${spec.label}应在 ${spec.min}–${spec.max} ${unit} 之间`,
      },
    };
  }
  return { ok: true, value: raw };
}

export function validateSelfTestInput(
  input: {
    metric?: unknown;
    ts?: unknown;
    value?: unknown;
    value2?: unknown;
    notes?: unknown;
  },
  nowSeconds = Math.floor(Date.now() / 1000),
): SelfTestValidationResult {
  if (typeof input.metric !== 'string') {
    return {
      ok: false,
      issue: { code: 'invalid-self-test-metric', message: '请选择要记录的自测项目' },
    };
  }
  const metric = selfTestMetric(input.metric.trim());
  if (!metric) {
    return {
      ok: false,
      issue: { code: 'invalid-self-test-metric', message: '不支持的自测项目' },
    };
  }

  if (typeof input.ts !== 'number' || !Number.isFinite(input.ts)) {
    return {
      ok: false,
      issue: { code: 'invalid-self-test-time', message: '自测时间不正确' },
    };
  }
  if (input.ts < SELF_TEST_MIN_TS) {
    return {
      ok: false,
      issue: { code: 'invalid-self-test-time', message: '自测时间不能早于 2000-01-01' },
    };
  }
  if (input.ts > nowSeconds + SELF_TEST_MAX_FUTURE_SECONDS) {
    return {
      ok: false,
      issue: { code: 'invalid-self-test-time', message: '自测时间不能晚于当前时间超过 24 小时' },
    };
  }

  const value = validateValue(input.value, metric.value, metric.unit, 'invalid-self-test-value');
  if (!value.ok) return value;

  let value2: number | null = null;
  if (metric.value2) {
    if (input.value2 === null || input.value2 === undefined) {
      return {
        ok: false,
        issue: { code: 'invalid-self-test-value2', message: `${metric.value2.label}必填` },
      };
    }
    const second = validateValue(
      input.value2,
      metric.value2,
      metric.unit,
      'invalid-self-test-value2',
    );
    if (!second.ok) return second;
    if (value.value <= second.value) {
      return {
        ok: false,
        issue: {
          code: 'invalid-self-test-bp-order',
          message: `${metric.value.label}应高于${metric.value2.label}`,
        },
      };
    }
    value2 = second.value;
  } else if (input.value2 !== null && input.value2 !== undefined) {
    return {
      ok: false,
      issue: { code: 'invalid-self-test-value2', message: '这个自测项目不需要第二个数值' },
    };
  }

  let notes: string | null = null;
  if (input.notes !== null && input.notes !== undefined) {
    if (typeof input.notes !== 'string') {
      return {
        ok: false,
        issue: { code: 'invalid-self-test-notes', message: '备注必须是文本' },
      };
    }
    const trimmed = input.notes.trim();
    if (trimmed.length > SELF_TEST_NOTES_MAX_LENGTH) {
      return {
        ok: false,
        issue: {
          code: 'invalid-self-test-notes',
          message: `备注不能超过 ${SELF_TEST_NOTES_MAX_LENGTH} 个字符`,
        },
      };
    }
    notes = trimmed.length > 0 ? trimmed : null;
  }

  return {
    ok: true,
    data: { metric, ts: input.ts, value: value.value, value2, notes },
  };
}
