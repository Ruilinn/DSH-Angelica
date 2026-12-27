export const WORKOUT_TYPES: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'running', label: '跑步' },
  { key: 'cycling', label: '骑行' },
  { key: 'swimming', label: '游泳' },
  { key: 'walking', label: '健走' },
  { key: 'hiking', label: '徒步' },
  { key: 'yoga', label: '瑜伽' },
  { key: 'strength', label: '力量训练' },
  { key: 'hiit', label: 'HIIT' },
  { key: 'elliptical', label: '椭圆机' },
  { key: 'rowing', label: '划船机' },
  { key: 'core', label: '核心训练' },
  { key: 'flexibility', label: '柔韧性训练' },
  { key: 'cooldown', label: '整理放松' },
  { key: 'other', label: '其他训练' },
];

const WORKOUT_LABELS: Record<string, string> = Object.fromEntries(
  WORKOUT_TYPES.map((type) => [type.key, type.label]),
);

export const PLAN_STATUS_LABELS: Record<string, string> = {
  completed: '已完成',
  planned: '待练',
  pending: '待练',
  skipped: '已跳过',
};

export function workoutTypeLabel(key: string | null | undefined): string {
  if (!key) return '训练';
  return WORKOUT_LABELS[key] ?? key;
}

export function planStatusLabel(status: string): string {
  return PLAN_STATUS_LABELS[status] ?? status;
}
