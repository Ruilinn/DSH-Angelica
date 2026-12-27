export type FeatureValueKind = 'continuous' | 'count' | 'event' | 'interval';
export type FeatureAgg = 'sum' | 'mean' | 'last';

export interface FeatureSpec {
  feature: string;
  name: string;
  hkType: string;
  domain: string;
  group: string;
  unit: string;
  sourceUnit: string;
  scale: number;
  valueKind: FeatureValueKind;
  agg: FeatureAgg;
  notes?: string;
}

function q(
  feature: string,
  name: string,
  hkType: string,
  domain: string,
  group: string,
  unit: string,
  sourceUnit: string,
  scale: number,
  valueKind: FeatureValueKind,
  agg: FeatureAgg,
  notes?: string,
): FeatureSpec {
  return { feature, name, hkType, domain, group, unit, sourceUnit, scale, valueKind, agg, notes };
}

// HiMe iOS 当前 quantityMetrics 全量（HealthKitManager.swift:161-199）。
// 写入单位采用显示单位；sourceUnit/scale 保留官方源单位到显示单位的换算信息，
// 供 M2 的 ios-sync 导入和后续审计使用。
const quantityFeatures: FeatureSpec[] = [
  q('steps', '步数', 'stepCount', 'activity', '活动', '步', 'count', 1, 'count', 'sum'),
  q('distance', '步行距离', 'distanceWalkingRunning', 'activity', '活动', 'km', 'm', 0.001, 'continuous', 'sum'),
  q('flights_climbed', '爬楼层数', 'flightsClimbed', 'activity', '活动', '层', 'count', 1, 'count', 'sum'),
  q('exercise_time', '锻炼时长', 'appleExerciseTime', 'activity', '活动', '分钟', 's', 1 / 60, 'continuous', 'sum'),
  q('stand_time', '站立时长', 'appleStandTime', 'activity', '活动', '分钟', 's', 1 / 60, 'continuous', 'sum'),
  q('active_energy', '活动能量', 'activeEnergyBurned', 'activity', '能量', '千卡', 'kcal', 1, 'continuous', 'sum'),
  q('resting_energy', '静息能量', 'basalEnergyBurned', 'activity', '能量', '千卡', 'kcal', 1, 'continuous', 'sum'),
  q('water', '饮水量', 'dietaryWater', 'nutrition', '饮水', 'mL', 'mL', 1, 'continuous', 'sum'),
  q('heart_rate', '心率', 'heartRate', 'vitals', '心脏', '次/分', 'count/min', 1, 'continuous', 'mean'),
  q('resting_heart_rate', '静息心率', 'restingHeartRate', 'vitals', '心脏', '次/分', 'count/min', 1, 'continuous', 'mean'),
  q('walking_heart_rate_avg', '步行平均心率', 'walkingHeartRateAverage', 'vitals', '心脏', '次/分', 'count/min', 1, 'continuous', 'mean'),
  q('heart_rate_variability', '心率变异性', 'heartRateVariabilitySDNN', 'vitals', '心脏', 'ms', 'ms', 1, 'continuous', 'mean'),
  q('heart_rate_recovery', '心率恢复', 'heartRateRecoveryOneMinute', 'vitals', '心脏', '次/分', 'count/min', 1, 'continuous', 'mean'),
  q('blood_oxygen', '血氧', 'oxygenSaturation', 'vitals', '心脏', '%', 'percent (0-1)', 100, 'continuous', 'mean'),
  q('vo2max', '最大摄氧量', 'vo2Max', 'vitals', '心肺', 'mL/(kg·min)', 'mL/kg*min', 1, 'continuous', 'mean'),
  q('respiratory_rate', '呼吸频率', 'respiratoryRate', 'vitals', '呼吸', '次/分', 'count/min', 1, 'continuous', 'mean'),
  q('walking_speed', '步行速度', 'walkingSpeed', 'activity', '步态', 'm/s', 'm/s', 1, 'continuous', 'mean'),
  q('walking_steadiness', '步行稳定性', 'appleWalkingSteadiness', 'activity', '步态', '%', 'percent (0-1)', 100, 'continuous', 'mean'),
  q('walking_asymmetry', '步行不对称度', 'walkingAsymmetryPercentage', 'activity', '步态', '%', 'percent (0-1)', 100, 'continuous', 'mean'),
  q('walking_step_length', '步长', 'walkingStepLength', 'activity', '步态', 'cm', 'm', 100, 'continuous', 'mean'),
  q('walking_double_support', '双支撑时间', 'walkingDoubleSupportPercentage', 'activity', '步态', '%', 'percent (0-1)', 100, 'continuous', 'mean'),
  q('six_minute_walk', '六分钟步行', 'sixMinuteWalkTestDistance', 'activity', '步态', 'm', 'm', 1, 'continuous', 'mean'),
  q('stair_ascent_speed', '上楼速度', 'stairAscentSpeed', 'activity', '步态', 'm/s', 'm/s', 1, 'continuous', 'mean'),
  q('stair_descent_speed', '下楼速度', 'stairDescentSpeed', 'activity', '步态', 'm/s', 'm/s', 1, 'continuous', 'mean'),
  q('body_mass', '体重', 'bodyMass', 'body', '身体', 'kg', 'kg', 1, 'continuous', 'mean'),
  q('body_mass_index', 'BMI', 'bodyMassIndex', 'body', '身体', 'kg/m²', 'count', 1, 'continuous', 'mean'),
  q('sleeping_wrist_temp', '睡眠腕温', 'appleSleepingWristTemperature', 'vitals', '睡眠', '°C', '°C', 1, 'continuous', 'mean'),
  q('time_in_daylight', '日照时长', 'timeInDaylight', 'activity', '活动', '分钟', 's', 1 / 60, 'continuous', 'sum'),
  q('uv_index', '紫外线指数', 'uvExposure', 'environment', '环境', '指数', 'count', 1, 'continuous', 'mean'),
  q('atrial_fibrillation_burden', '房颤负荷', 'atrialFibrillationBurden', 'vitals', '心脏', '%', 'percent (0-1)', 100, 'continuous', 'mean'),
  q('running_power', '跑步功率', 'runningPower', 'activity', '跑步', 'W', 'W', 1, 'continuous', 'mean'),
  q('running_stride_length', '跑步步幅', 'runningStrideLength', 'activity', '跑步', 'cm', 'm', 100, 'continuous', 'mean'),
  q('running_vertical_oscillation', '垂直振幅', 'runningVerticalOscillation', 'activity', '跑步', 'cm', 'cm', 1, 'continuous', 'mean'),
  q('running_ground_contact', '触地时间', 'runningGroundContactTime', 'activity', '跑步', 'ms', 'ms', 1, 'continuous', 'mean'),
  q('cycling_speed', '骑行速度', 'cyclingSpeed', 'activity', '骑行', 'm/s', 'm/s', 1, 'continuous', 'mean'),
  q('cycling_cadence', '骑行踏频', 'cyclingCadence', 'activity', '骑行', 'rpm', 'count/min', 1, 'continuous', 'mean'),
  q('cycling_power', '骑行功率', 'cyclingPower', 'activity', '骑行', 'W', 'W', 1, 'continuous', 'mean'),
];

// HiMe iOS categoryMetrics（HealthKitManager.swift:206-213）。
// 当前 iOS 对事件型样本存储「事件持续时长（秒）」，不是次数；换算为分钟/秒的逻辑留到 M2 导入时处理。
const categoryFeatures: FeatureSpec[] = [
  q(
    'mindful_session', '正念时长', 'mindfulSession', 'mindfulness', '正念', '分钟', 's', 1 / 60,
    'interval', 'sum', '原始值为会话时长（秒）；旧桥接显示为分钟',
  ),
  q(
    'audio_exposure_event', '噪音暴露事件时长', 'environmentalAudioExposureEvent', 'hearing', '听力', '秒', 's', 1,
    'event', 'sum', '原始值为事件持续时长（秒）；旧桥接按次统计',
  ),
  q(
    'high_heart_rate_event', '高心率事件时长', 'highHeartRateEvent', 'vitals', '心脏', '秒', 's', 1,
    'event', 'sum', '原始值为事件持续时长（秒）；旧桥接按次统计',
  ),
  q(
    'low_heart_rate_event', '低心率事件时长', 'lowHeartRateEvent', 'vitals', '心脏', '秒', 's', 1,
    'event', 'sum', '原始值为事件持续时长（秒）',
  ),
  q(
    'irregular_heart_rhythm_event', '心律不齐事件时长', 'irregularHeartRhythmEvent', 'vitals', '心脏', '秒', 's', 1,
    'event', 'sum', '原始值为事件持续时长（秒）',
  ),
];

// sleepAnalysis 在 iOS 中被展开为以下原始特征（HealthKitManager.swift:857-879）。
const sleepFeatures: FeatureSpec[] = [
  q('sleep_in_bed', '在床时间', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
  q('sleep_asleep', '睡眠时长（未分期）', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
  q('sleep_core', '核心睡眠', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
  q('sleep_deep', '深睡眠', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
  q('sleep_rem', 'REM 睡眠', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
  q('sleep_awake', '清醒时间', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
  q('sleep_unknown', '未知睡眠阶段', 'sleepAnalysis', 'sleep', '睡眠', '分钟', 's', 1 / 60, 'interval', 'sum'),
];

// HiMe iOS workoutTypes（HealthKitManager.swift:216-221, 223-245）。
// 当前 iOS 可输出 13 个固定类型名 + default "other"。
const workoutKinds: Array<[string, string]> = [
  ['running', '跑步'],
  ['cycling', '骑行'],
  ['swimming', '游泳'],
  ['walking', '健走'],
  ['hiking', '徒步'],
  ['yoga', '瑜伽'],
  ['strength', '力量训练'],
  ['hiit', 'HIIT'],
  ['elliptical', '椭圆机'],
  ['rowing', '划船机'],
  ['core', '核心训练'],
  ['flexibility', '柔韧性训练'],
  ['cooldown', '整理放松'],
  ['other', '其他训练'],
];

const workoutFeatures: FeatureSpec[] = [];
for (const [key, label] of workoutKinds) {
  workoutFeatures.push(
    q(
      `workout_${key}_duration`, `${label}时长`, `HKWorkoutActivityType.${key}`, 'training', '训练',
      '分钟', 's', 1 / 60, 'interval', 'sum', '训练时长（秒）换算为分钟',
    ),
    q(
      `workout_${key}_distance`, `${label}距离`, `HKWorkoutActivityType.${key}`, 'training', '训练',
      'km', 'm', 0.001, 'continuous', 'sum', '训练距离（米）换算为公里',
    ),
    q(
      `workout_${key}_energy`, `${label}消耗`, `HKWorkoutActivityType.${key}`, 'training', '训练',
      '千卡', 'kcal', 1, 'continuous', 'sum', '训练活动能量（千卡）',
    ),
  );
}

export const FEATURE_SPECS: readonly FeatureSpec[] = [
  ...quantityFeatures,
  ...categoryFeatures,
  ...sleepFeatures,
  ...workoutFeatures,
];

export const FEATURE_SPEC_MAP: ReadonlyMap<string, FeatureSpec> = new Map(
  FEATURE_SPECS.map((spec) => [spec.feature, spec]),
);

function formatScale(scale: number): string {
  if (scale === 1) return '1';
  if (Math.abs(scale - 1 / 60) < 1e-9) return '1/60';
  if (Math.abs(scale - 0.001) < 1e-12) return '0.001';
  return String(scale);
}

export function featureNote(spec: FeatureSpec): string {
  const extra = spec.notes ? `; ${spec.notes}` : '';
  return `HiMe feature=${spec.feature}; HealthKit=${spec.hkType}; source unit=${spec.sourceUnit}; display unit=${spec.unit}; scale=x${formatScale(spec.scale)}${extra}`;
}
