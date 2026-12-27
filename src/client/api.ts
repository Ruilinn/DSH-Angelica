export interface AngelicaPing {
  ok: true;
  plugin: string;
  version: string;
  apiVersion: number;
  schemaVersion: number;
  timezone: string;
  watchPollSeconds: number;
}

export type AngelicaSex = 'male' | 'female' | 'unspecified';

export type AngelicaBloodType = 'A' | 'B' | 'AB' | 'O' | 'unspecified';

export interface AngelicaProfile {
  id: string;
  displayName: string;
  sex: AngelicaSex;
  birthDate: string | null;
  bloodType: AngelicaBloodType;
}

export interface AngelicaProfileUpdate {
  displayName: string;
  sex: AngelicaSex;
  birthDate: string | null;
  bloodType: AngelicaBloodType;
}

export interface AngelicaProfileResponse {
  ok: true;
  apiVersion: number;
  profile: AngelicaProfile;
}

export interface AngelicaProfiles {
  ok: true;
  apiVersion: number;
  activeProfileId: string;
  profiles: Array<AngelicaProfile & { active: boolean }>;
}

export interface AngelicaStatusCounts {
  conceptsActive: number;
  conceptsPending: number;
  conceptsRetired: number;
  observations: number;
  observedFeatures: number;
  sources: number;
  importBatches: number;
}

export interface AngelicaStatusBatchMeta {
  mode?: string;
  cursorBefore?: number | null;
  rowsRead?: number;
  inserted?: number;
  updated?: number;
  unchanged?: number;
  skippedRows?: number;
  conceptsCreated?: number;
  finishedAt?: string;
}

export interface AngelicaStatusBatch {
  id: number;
  source: string;
  startedAt: string;
  meta: AngelicaStatusBatchMeta | null;
}

export interface AngelicaLastSync {
  at: string;
  skipped?: boolean;
  reason?: string;
  mode?: string;
  rowsRead?: number;
  inserted?: number;
  updated?: number;
  unchanged?: number;
  skippedRows?: number;
  conceptsCreated?: number;
  batchId?: number | null;
  cursor?: number | null;
}

export interface AngelicaObservationSummary {
  id: number;
  conceptId: string;
  conceptName: string;
  value: number | null;
  valueText: string | null;
  unit: string | null;
  ts: number;
  source: string;
  device: string | null;
  granularity: string;
  notes: string | null;
}

export interface AngelicaTrendConcept {
  id: string;
  name: string;
  unit: string;
  agg: string;
  count: number;
}

export interface AngelicaStatus {
  ok: true;
  plugin: string;
  version: string;
  apiVersion: number;
  schemaVersion: number;
  timezone: string;
  profile: AngelicaProfile;
  watchPollSeconds: number;
  pollingEnabled: boolean;
  writeToolsEnabled: boolean;
  database: {
    path: string;
    exists: boolean;
    sizeBytes: number | null;
  };
  counts: AngelicaStatusCounts;
  conceptsByDomain: Array<{ domain: string; count: number }>;
  lastBatch: AngelicaStatusBatch | null;
  lastSync: AngelicaLastSync | null;
  cursor: { updatedAt: number; settingUpdatedAt: string } | null;
  recentObservations: AngelicaObservationSummary[];
  latestObservations: AngelicaObservationSummary[];
  observationSources: Array<{ source: string; count: number }>;
  observationRange: { firstTs: number; lastTs: number } | null;
  trendConcepts: AngelicaTrendConcept[];
  docker: {
    cliAvailable: boolean;
    lastSnapshotMode: string | null;
  };
}

export interface AngelicaSyncResult {
  skipped: boolean;
  reason?: string;
  snapshotMode?: string;
  rowsRead: number;
  inserted: number;
  updated: number;
  unchanged: number;
  skippedRows: number;
  conceptsCreated: number;
  batchId?: number | null;
  cursor?: number | null;
}

export interface AngelicaSyncResponse {
  ok: true;
  apiVersion: number;
  result: AngelicaSyncResult;
}

export interface AngelicaPollingResponse {
  ok: true;
  apiVersion: number;
  pollingEnabled: boolean;
}

export interface AngelicaWriteToolsResponse {
  ok: true;
  apiVersion: number;
  writeToolsEnabled: boolean;
}

export interface AngelicaTrendPoint {
  day: string;
  source?: string;
  value: number;
  n: number;
}

export interface AngelicaTrend {
  ok: true;
  apiVersion: number;
  conceptId: string;
  conceptName: string;
  unit: string;
  agg: string;
  days: number;
  points: AngelicaTrendPoint[];
}

export interface AngelicaConceptSourceRef {
  id: string;
  priority: number;
  observations: number;
}

export interface AngelicaConceptItem {
  id: string;
  name: string;
  domain: string;
  unit: string;
  valueKind: string;
  agg: string;
  refRange: string | null;
  groupName: string | null;
  status: string;
  notes: string | null;
  observationCount: number;
  topSource: AngelicaConceptSourceRef | null;
}

export interface AngelicaConceptFacets {
  domains: Array<{ domain: string; count: number }>;
  statuses: Array<{ status: string; count: number }>;
  sources: Array<{ id: string; kind: string; priority: number }>;
}

export interface AngelicaConceptList {
  ok: true;
  apiVersion: number;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: AngelicaConceptItem[];
  facets: AngelicaConceptFacets;
}

export interface AngelicaConceptDetailConcept {
  id: string;
  name: string;
  domain: string;
  unit: string;
  valueKind: string;
  agg: string;
  refRange: string | null;
  groupName: string | null;
  status: string;
  notes: string | null;
  observationCount: number;
  firstObservationTs: number | null;
  lastObservationTs: number | null;
}

export interface AngelicaConceptDetail {
  ok: true;
  apiVersion: number;
  concept: AngelicaConceptDetailConcept;
  aliases: Array<{ alias: string; source: string | null }>;
  observedSources: AngelicaConceptSourceRef[];
  sources: Array<{ id: string; kind: string; priority: number }>;
}

export interface AngelicaConceptQuery {
  query?: string;
  domain?: string;
  status?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface AngelicaObservationItem {
  id: number;
  conceptId: string;
  conceptName: string | null;
  unit: string | null;
  value: number | null;
  valueText: string | null;
  unitRecorded: string | null;
  ts: number;
  endTs: number | null;
  granularity: string;
  source: string;
  device: string | null;
  batchId: number | null;
  notes: string | null;
}

export interface AngelicaObservationFacets {
  concepts: Array<{ id: string; name: string; unit: string; observations: number }>;
  sources: Array<{ id: string; priority: number; observations: number }>;
  granularities: Array<{ granularity: string; observations: number }>;
  minTs: number | null;
  maxTs: number | null;
}

export interface AngelicaObservationList {
  ok: true;
  apiVersion: number;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: AngelicaObservationItem[];
  facets: AngelicaObservationFacets;
}

export interface AngelicaObservationQuery {
  concept?: string;
  source?: string;
  granularity?: string;
  start?: number;
  end?: number;
  page?: number;
  pageSize?: number;
  /** 报告附录追溯必须保留报告自身的完整来源口径。 */
  includeExcluded?: boolean;
}

export interface AngelicaFood {
  id: number;
  name: string;
  alias: string | null;
  brand: string | null;
  category: string | null;
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  fiberG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  servingG: number | null;
  servingDesc: string | null;
  source: string | null;
  confidence: string | null;
  notes: string | null;
}

export interface AngelicaFoodSearch {
  ok: true;
  apiVersion: number;
  query: string;
  items: AngelicaFood[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type AngelicaNutritionMetric =
  | 'energyKcal'
  | 'proteinG'
  | 'fatG'
  | 'carbG'
  | 'fiberG'
  | 'sodiumMg';

export interface AngelicaNutritionTotals {
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
}

export interface AngelicaDietItem {
  id: number;
  entryId: number;
  sortOrder: number;
  foodId: number | null;
  foodName: string;
  grams: number | null;
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
  notes: string | null;
}

export interface AngelicaDietEntry {
  id: number;
  eatenAt: number;
  meal: string;
  notes: string | null;
  source: string;
  batchId: number | null;
  createdAt: string;
  updatedAt: string;
  deletable: boolean;
  items: AngelicaDietItem[];
  totals: AngelicaNutritionTotals;
}

export interface AngelicaDietRange {
  firstDay: string | null;
  lastDay: string | null;
}

export interface AngelicaDietDay {
  ok: true;
  apiVersion: number;
  day: string;
  range: AngelicaDietRange;
  entries: AngelicaDietEntry[];
  totals: AngelicaNutritionTotals;
}

export interface AngelicaDietTrendPoint {
  day: string;
  value: number | null;
  n: number;
}

export interface AngelicaDietTrend {
  ok: true;
  apiVersion: number;
  metric: AngelicaNutritionMetric;
  unit: string;
  days: number;
  end: string;
  points: AngelicaDietTrendPoint[];
}

export type AngelicaDietItemInput =
  | { foodId: number; grams: number; notes?: string | null }
  | {
      foodName: string;
      grams?: number | null;
      energyKcal?: number | null;
      proteinG?: number | null;
      fatG?: number | null;
      carbG?: number | null;
      fiberG?: number | null;
      sodiumMg?: number | null;
      notes?: string | null;
    };

export interface AngelicaDietEntryInput {
  day: string;
  time?: string;
  meal: string;
  notes?: string | null;
  items: AngelicaDietItemInput[];
}

export interface AngelicaTrainingMetric {
  conceptId: string;
  conceptName: string;
  value: number | null;
  valueText: string | null;
  unit: string;
  unitRecorded: string | null;
}

export interface AngelicaTrainingSession {
  id: number;
  performedOn: string;
  startedAt: number | null;
  title: string | null;
  sessionType: string | null;
  notes: string | null;
  source: string;
  batchId: number | null;
  createdAt: string;
  updatedAt: string;
  deletable: boolean;
  metrics: AngelicaTrainingMetric[];
}

export interface AngelicaTrainingPlanItem {
  id: number;
  planId: number;
  planTitle: string;
  planStartDay: string;
  planEndDay: string;
  day: string;
  title: string;
  content: string | null;
  plannedMinutes: number | null;
  status: string;
  sortOrder: number;
  notes: string | null;
  source: string;
}

export type AngelicaTrainingPlanStatus = 'planned' | 'completed' | 'skipped';

export interface AngelicaTrainingPlanItemInput {
  id?: number;
  day: string;
  title: string;
  content?: string | null;
  plannedMinutes?: number | null;
  status?: AngelicaTrainingPlanStatus;
  notes?: string | null;
}

export interface AngelicaTrainingPlanInput {
  title: string;
  startDay: string;
  endDay: string;
  notes?: string | null;
  items: AngelicaTrainingPlanItemInput[];
}

export interface AngelicaTrainingPlanRecordItem {
  id: number;
  planId: number;
  day: string;
  title: string;
  content: string | null;
  plannedMinutes: number | null;
  status: string;
  sortOrder: number;
  notes: string | null;
}

export interface AngelicaTrainingPlanRecord {
  id: number;
  title: string;
  startDay: string;
  endDay: string;
  notes: string | null;
  source: string;
  batchId: number | null;
  createdAt: string;
  updatedAt: string;
  editable: boolean;
  items: AngelicaTrainingPlanRecordItem[];
}

export interface AngelicaTrainingPlanList {
  ok: true;
  apiVersion: number;
  count: number;
  plans: AngelicaTrainingPlanRecord[];
}

export interface AngelicaTrainingPlanResponse {
  ok: true;
  apiVersion: number;
  plan: AngelicaTrainingPlanRecord;
}

export interface AngelicaTrainingHealthMetric {
  conceptId: string;
  name: string;
  unit: string;
  value: number | null;
  source: string | null;
}

export interface AngelicaAppleWorkout {
  type: string;
  durationMinutes: number | null;
  energyKcal: number | null;
  distanceKm: number | null;
}

export interface AngelicaTrainingDay {
  ok: true;
  apiVersion: number;
  day: string;
  range: { firstDay: string | null; lastDay: string | null };
  planItems: AngelicaTrainingPlanItem[];
  sessions: AngelicaTrainingSession[];
  healthMetrics: AngelicaTrainingHealthMetric[];
  appleWorkouts: AngelicaAppleWorkout[];
}

export interface AngelicaTrainingTypeSummary {
  sessionType: string;
  sessionCount: number;
  durationMinutes: number | null;
  energyKcal: number | null;
}

export interface AngelicaTrainingSummary {
  ok: true;
  apiVersion: number;
  from: string;
  to: string;
  sessionCount: number;
  totalDurationMinutes: number | null;
  totalEnergyKcal: number | null;
  byType: AngelicaTrainingTypeSummary[];
}

export interface AngelicaTrainingSessionInput {
  performedOn: string;
  sessionType: string;
  title?: string;
  time?: string;
  notes?: string | null;
  durationMinutes: number;
  energyKcal?: number | null;
  avgHeartRate?: number | null;
  maxHeartRate?: number | null;
  trainingEffect?: number | null;
  sessionLoad?: number | null;
  recoveryHours?: number | null;
}

export type AngelicaGoalComparator = 'gte' | 'lte' | 'eq' | 'between';
export type AngelicaGoalPeriod = 'day' | 'week' | 'month' | 'custom';
export type AngelicaGoalStatus = 'active' | 'paused' | 'completed' | 'archived';
export type AngelicaGoalPhase =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'unavailable'
  | 'incomplete';
export type AngelicaGoalSampleStatus = 'no_data' | 'insufficient' | 'sufficient';
export type AngelicaGoalPeriodStatus =
  | 'met'
  | 'not_met'
  | 'insufficient'
  | 'no_data'
  | 'in_progress'
  | 'upcoming';

export interface AngelicaGoalDataCoverage {
  elapsedDays: number;
  observedDays: number;
  missingDays: number;
  coveragePercent: number;
  sampleCount: number;
  sampleStatus: AngelicaGoalSampleStatus;
}

export interface AngelicaGoalPeriodProgress {
  startDay: string;
  endDay: string;
  expectedDays: number;
  observedDays: number;
  sampleCount: number;
  coveragePercent: number | null;
  sampleStatus: AngelicaGoalSampleStatus | null;
  value: number | null;
  targetMet: boolean | null;
  status: AngelicaGoalPeriodStatus;
}

export interface AngelicaGoalProgress {
  status: AngelicaGoalPhase;
  periods: AngelicaGoalPeriodProgress[];
  completedPeriods: number;
  metPeriods: number;
  notMetPeriods: number;
  insufficientPeriods: number;
  missingPeriods: number;
  upcomingPeriods: number;
  currentPeriod: AngelicaGoalPeriodProgress | null;
  dataCoverage: AngelicaGoalDataCoverage | null;
  message: string | null;
}

export interface AngelicaGoal {
  id: number;
  title: string;
  domain: string;
  metricRef: string;
  metricName: string | null;
  metricUnit: string | null;
  metricAgg: string | null;
  comparator: AngelicaGoalComparator;
  targetValue: number;
  targetValueMax: number | null;
  unit: string | null;
  period: AngelicaGoalPeriod;
  startDay: string | null;
  endDay: string | null;
  status: AngelicaGoalStatus;
  source: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  progress: AngelicaGoalProgress;
}

export interface AngelicaGoalList {
  ok: true;
  apiVersion: number;
  timezone: string;
  today: string;
  count: number;
  goals: AngelicaGoal[];
}

export interface AngelicaGoalInput {
  title: string;
  metricRef: string;
  comparator: AngelicaGoalComparator;
  targetValue: number;
  targetValueMax?: number | null;
  period: AngelicaGoalPeriod;
  startDay: string;
  endDay: string;
  status?: AngelicaGoalStatus;
  notes?: string | null;
}

export interface AngelicaGoalResponse {
  ok: true;
  apiVersion: number;
  goal: AngelicaGoal;
}

export interface AngelicaGoalDeleteResponse {
  ok: true;
  apiVersion: number;
  id: number;
}

export interface AngelicaCreatedResponse {
  ok: true;
  apiVersion: number;
  id: number;
  day: string;
}

export interface AngelicaDietDeleteResponse {
  ok: true;
  apiVersion: number;
  id: number;
  day: string | null;
}

export interface AngelicaDeletedResponse {
  ok: true;
  apiVersion: number;
  id: number;
}

export type AngelicaSelfTestMetricId =
  | 'body_mass'
  | 'height'
  | 'body_fat_percentage'
  | 'skeletal_muscle_mass'
  | 'visceral_fat_level'
  | 'blood_pressure';

export interface AngelicaSelfTestRecord {
  id: string;
  metric: AngelicaSelfTestMetricId;
  label: string;
  unit: string;
  ts: number;
  value: number;
  value2: number | null;
  notes: string | null;
  observationIds: number[];
}

export interface AngelicaSelfTestInput {
  metric: AngelicaSelfTestMetricId;
  ts: number;
  value: number;
  value2?: number | null;
  notes?: string | null;
  observationIds?: number[];
}

export interface AngelicaSelfTestList {
  ok: true;
  apiVersion: number;
  records: AngelicaSelfTestRecord[];
}

export interface AngelicaSelfTestResponse {
  ok: true;
  apiVersion: number;
  record: AngelicaSelfTestRecord;
}

export interface AngelicaSelfTestDeleteResponse {
  ok: true;
  apiVersion: number;
  observationIds: number[];
}

export type AngelicaReferenceSourceType =
  | 'international_organization'
  | 'government'
  | 'professional_society'
  | 'medical_reference'
  | 'guideline'
  | 'academic'
  | 'other';

export type AngelicaReferenceSourceScope = 'site' | 'page';
export type AngelicaReferenceSourceOrigin = 'builtin' | 'manual';

export interface AngelicaReferenceSource {
  id: number;
  title: string;
  organization: string;
  sourceType: AngelicaReferenceSourceType;
  scope: AngelicaReferenceSourceScope;
  url: string;
  description: string | null;
  edition: string | null;
  origin: AngelicaReferenceSourceOrigin;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AngelicaReferenceCitation {
  id: number;
  sourceId: number | null;
  title: string;
  organization: string;
  sourceType: AngelicaReferenceSourceType;
  origin: AngelicaReferenceSourceOrigin;
  url: string;
  accessedAt: string;
}

export interface AngelicaReferenceSourceList {
  ok: true;
  apiVersion: number;
  sources: AngelicaReferenceSource[];
  citations: AngelicaReferenceCitation[];
}

export interface AngelicaReferenceSourceInput {
  title: string;
  organization: string;
  sourceType: AngelicaReferenceSourceType;
  scope: AngelicaReferenceSourceScope;
  url: string;
  description?: string | null;
  edition?: string | null;
  enabled?: boolean;
}

export type AngelicaReferenceSourceUpdate = Partial<AngelicaReferenceSourceInput>;

export interface AngelicaReferenceSourceResponse {
  ok: true;
  apiVersion: number;
  source: AngelicaReferenceSource;
}

export interface AngelicaReferenceSourceDeleteResponse {
  ok: true;
  apiVersion: number;
  id: number;
  deleted: true;
}

export type AngelicaMemoryCategory = 'recent_status' | 'habit' | 'preference' | 'barrier';
export type AngelicaMemorySource = 'agent' | 'manual';

export interface AngelicaMemoryEntry {
  id: number;
  category: AngelicaMemoryCategory;
  summary: string;
  details: string | null;
  source: AngelicaMemorySource;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  expired: boolean;
}

export interface AngelicaMemoryList {
  ok: true;
  apiVersion: number;
  entries: AngelicaMemoryEntry[];
}

export interface AngelicaMemoryInput {
  category: AngelicaMemoryCategory;
  summary: string;
  details?: string | null;
  ttlDays?: number;
}

export type AngelicaMemoryUpdate = Partial<AngelicaMemoryInput>;

export interface AngelicaMemoryResponse {
  ok: true;
  apiVersion: number;
  entry: AngelicaMemoryEntry;
}

export interface AngelicaMemoryDeleteResponse {
  ok: true;
  apiVersion: number;
  id: number;
  deleted: true;
}

export type AngelicaReportKind = 'weekly';
export type AngelicaReportSource = 'manual' | 'agent';
export type AngelicaReportSampleStatus = 'insufficient' | 'limited' | 'adequate';

export interface AngelicaReportMetricSummary {
  mean: number;
  median: number;
  standardDeviation: number;
  min: number;
  max: number;
}

export interface AngelicaReportMetricSource {
  source: string;
  days: number;
}

export interface AngelicaReportPreviousWeek {
  observedDays: number;
  mean: number | null;
}

export interface AngelicaReportMetric {
  conceptId: string;
  name: string;
  unit: string;
  domain: string | null;
  aggregation: string;
  sampleCount?: number;
  observedDays: number;
  expectedDays: number;
  missingDays: number;
  coveragePercent: number;
  sampleStatus: AngelicaReportSampleStatus;
  summary: AngelicaReportMetricSummary | null;
  sources: AngelicaReportMetricSource[];
  previousWeek: AngelicaReportPreviousWeek;
  changePercent: number | null;
}

export interface AngelicaReportGoalCounts {
  total: number;
  met: number;
  notMet: number;
  insufficient: number;
  noData: number;
  inProgress: number;
  upcoming: number;
}

export interface AngelicaReportGoal {
  id: number;
  title: string;
  metricRef: string;
  metricName: string | null;
  unit: string | null;
  period: AngelicaGoalPeriod;
  comparator: AngelicaGoalComparator;
  targetValue: number;
  targetValueMax: number | null;
  counts: AngelicaReportGoalCounts;
  periods: AngelicaGoalPeriodProgress[];
}

export interface AngelicaReportMemoryEntry {
  id: number;
  category: AngelicaMemoryCategory;
  summary: string;
  details: string | null;
  source: AngelicaMemorySource;
  expiresAt: string;
  updatedAt: string;
}

export interface AngelicaReportDay {
  day: string;
  steps: number | null;
  sleepMinutes: number | null;
  activeEnergyKcal: number | null;
  dietEnergyKcal: number | null;
  trainingMinutes: number | null;
}

export interface AngelicaReportDiet {
  recordedDays: number;
  mealCount: number;
  itemCount: number;
  dailyAverages: AngelicaNutritionTotals;
  previousWeek: {
    recordedDays: number;
    mealCount: number;
    dailyEnergyKcal: number | null;
  };
}

export interface AngelicaReportTraining {
  activeDays: number;
  sessionCount: number;
  totalDurationMinutes: number | null;
  totalEnergyKcal: number | null;
  byType: AngelicaTrainingTypeSummary[];
  previousWeek: {
    sessionCount: number;
    totalDurationMinutes: number | null;
    totalEnergyKcal: number | null;
  };
}

export interface AngelicaReportCoverage {
  metricsCount: number;
  metricsWithData: number;
  goalCount: number;
  memoryCount: number;
  dietDays?: number;
  trainingDays?: number;
}

export interface AngelicaReportClue {
  id: string;
  category: 'week_over_week' | 'same_day_correlation' | 'training_alignment';
  title: string;
  statement: string;
  metricRefs: string[];
  observedDays: number;
  pairedDays?: number;
  changePercent?: number | null;
  pearsonR?: number | null;
  ci95?: [number, number] | null;
  caution: string;
}

export interface AngelicaReportAppendix {
  startTs: number;
  endTs: number;
  metrics: AngelicaReportMetric[];
  notes: string[];
}

export type AngelicaReportActionKind = 'goal' | 'training_plan';
export type AngelicaReportActionStatus = 'draft' | 'approved';

export interface AngelicaReportAction {
  id: number;
  reviewId: number;
  reportId: number;
  reportRevision: number;
  kind: AngelicaReportActionKind;
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
  status: AngelicaReportActionStatus;
  targetId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AngelicaReportReview {
  id: number;
  reportId: number;
  reportRevision: number;
  reportUpdatedAt: string;
  interpretation: string;
  source: 'agent';
  stale: boolean;
  createdAt: string;
  updatedAt: string;
  actions: AngelicaReportAction[];
}

export interface AngelicaReportContent {
  schemaVersion: number;
  kind: AngelicaReportKind;
  period: {
    startDay: string;
    endDay: string;
    timezone: string;
    days: number;
  };
  coverage: AngelicaReportCoverage;
  metrics: AngelicaReportMetric[];
  daily?: AngelicaReportDay[];
  diet?: AngelicaReportDiet;
  training?: AngelicaReportTraining;
  clues?: AngelicaReportClue[];
  appendix?: AngelicaReportAppendix;
  goals: AngelicaReportGoal[];
  memories: AngelicaReportMemoryEntry[];
  highlights: string[];
  limitations: string[];
}

export interface AngelicaReportSummary {
  id: number;
  kind: AngelicaReportKind;
  title: string;
  periodStart: string;
  periodEnd: string;
  timezone: string;
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
  generatedBy: AngelicaReportSource;
  revision: number;
  metricsWithData: number;
  metricsCount: number;
  goalCount: number;
  memoryCount: number;
}

export interface AngelicaReport extends AngelicaReportSummary {
  content: AngelicaReportContent;
}

export interface AngelicaReportList {
  ok: true;
  apiVersion: number;
  count: number;
  reports: AngelicaReportSummary[];
}

export interface AngelicaReportResponse {
  ok: true;
  apiVersion: number;
  report: AngelicaReport;
  review: AngelicaReportReview | null;
}

export interface AngelicaReportGenerateResponse extends AngelicaReportResponse {
  created: boolean;
}

export interface AngelicaReportDeleteResponse {
  ok: true;
  apiVersion: number;
  id: number;
  deleted: true;
}

export interface AngelicaApi {
  ping(signal?: AbortSignal): Promise<AngelicaPing>;
  status(signal?: AbortSignal): Promise<AngelicaStatus>;
  profiles(signal?: AbortSignal): Promise<AngelicaProfiles>;
  updateProfile(input: AngelicaProfileUpdate, signal?: AbortSignal): Promise<AngelicaProfileResponse>;
  sync(signal?: AbortSignal): Promise<AngelicaSyncResponse>;
  trend(
    conceptId: string,
    days: number,
    signal?: AbortSignal,
    source?: string,
  ): Promise<AngelicaTrend>;
  selfTests(signal?: AbortSignal): Promise<AngelicaSelfTestList>;
  createSelfTest(
    input: AngelicaSelfTestInput,
    signal?: AbortSignal,
  ): Promise<AngelicaSelfTestResponse>;
  updateSelfTest(
    input: AngelicaSelfTestInput,
    signal?: AbortSignal,
  ): Promise<AngelicaSelfTestResponse>;
  deleteSelfTest(
    observationIds: number[],
    signal?: AbortSignal,
  ): Promise<AngelicaSelfTestDeleteResponse>;
  setPolling(enabled: boolean, signal?: AbortSignal): Promise<AngelicaPollingResponse>;
  setWriteToolsEnabled(enabled: boolean, signal?: AbortSignal): Promise<AngelicaWriteToolsResponse>;
  concepts(query?: AngelicaConceptQuery, signal?: AbortSignal): Promise<AngelicaConceptList>;
  conceptDetail(id: string, signal?: AbortSignal): Promise<AngelicaConceptDetail>;
  observations(
    query?: AngelicaObservationQuery,
    signal?: AbortSignal,
  ): Promise<AngelicaObservationList>;
  foods(
    query?: string,
    page?: number,
    pageSize?: number,
    signal?: AbortSignal,
  ): Promise<AngelicaFoodSearch>;
  diet(day?: string | null, signal?: AbortSignal): Promise<AngelicaDietDay>;
  dietTrend(
    metric: AngelicaNutritionMetric,
    days: number,
    end?: string | null,
    signal?: AbortSignal,
  ): Promise<AngelicaDietTrend>;
  createDietEntry(
    input: AngelicaDietEntryInput,
    signal?: AbortSignal,
  ): Promise<AngelicaCreatedResponse>;
  deleteDietEntry(id: number, signal?: AbortSignal): Promise<AngelicaDietDeleteResponse>;
  training(day?: string | null, signal?: AbortSignal): Promise<AngelicaTrainingDay>;
  trainingSummary(
    from?: string | null,
    to?: string | null,
    signal?: AbortSignal,
  ): Promise<AngelicaTrainingSummary>;
  createTrainingSession(
    input: AngelicaTrainingSessionInput,
    signal?: AbortSignal,
  ): Promise<AngelicaCreatedResponse>;
  deleteTrainingSession(id: number, signal?: AbortSignal): Promise<AngelicaDeletedResponse>;
  trainingPlans(signal?: AbortSignal): Promise<AngelicaTrainingPlanList>;
  createTrainingPlan(
    input: AngelicaTrainingPlanInput,
    signal?: AbortSignal,
  ): Promise<AngelicaTrainingPlanResponse>;
  updateTrainingPlan(
    id: number,
    input: AngelicaTrainingPlanInput,
    signal?: AbortSignal,
  ): Promise<AngelicaTrainingPlanResponse>;
  deleteTrainingPlan(id: number, signal?: AbortSignal): Promise<AngelicaDeletedResponse>;
  goals(status?: AngelicaGoalStatus | null, signal?: AbortSignal): Promise<AngelicaGoalList>;
  createGoal(input: AngelicaGoalInput, signal?: AbortSignal): Promise<AngelicaGoalResponse>;
  updateGoal(
    id: number,
    input: AngelicaGoalInput,
    signal?: AbortSignal,
  ): Promise<AngelicaGoalResponse>;
  deleteGoal(id: number, signal?: AbortSignal): Promise<AngelicaGoalDeleteResponse>;
  referenceSources(signal?: AbortSignal): Promise<AngelicaReferenceSourceList>;
  createReferenceSource(
    input: AngelicaReferenceSourceInput,
    signal?: AbortSignal,
  ): Promise<AngelicaReferenceSourceResponse>;
  updateReferenceSource(
    id: number,
    input: AngelicaReferenceSourceUpdate,
    signal?: AbortSignal,
  ): Promise<AngelicaReferenceSourceResponse>;
  deleteReferenceSource(id: number, signal?: AbortSignal): Promise<AngelicaReferenceSourceDeleteResponse>;
  memory(includeExpired?: boolean, signal?: AbortSignal): Promise<AngelicaMemoryList>;
  createMemoryEntry(
    input: AngelicaMemoryInput,
    signal?: AbortSignal,
  ): Promise<AngelicaMemoryResponse>;
  updateMemoryEntry(
    id: number,
    input: AngelicaMemoryUpdate,
    signal?: AbortSignal,
  ): Promise<AngelicaMemoryResponse>;
  deleteMemoryEntry(id: number, signal?: AbortSignal): Promise<AngelicaMemoryDeleteResponse>;
  reports(signal?: AbortSignal): Promise<AngelicaReportList>;
  report(id: number, signal?: AbortSignal): Promise<AngelicaReportResponse>;
  generateWeeklyReport(
    weekStart?: string | null,
    signal?: AbortSignal,
  ): Promise<AngelicaReportGenerateResponse>;
  deleteReport(id: number, signal?: AbortSignal): Promise<AngelicaReportDeleteResponse>;
}

function errorFromPayload(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const record = payload as { error?: unknown; detail?: unknown };
    if (typeof record.error === 'string' && record.error.length > 0) {
      if (typeof record.detail === 'string' && record.detail.length > 0) {
        return `${record.error}: ${record.detail}`;
      }
      return record.error;
    }
  }
  return `HTTP ${status}`;
}

const UI_EXCLUDED_SOURCES = 'xiaomi';

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text.length > 0 ? `?${text}` : '';
}

export function createAngelicaApi(basePath = '/api/angelica'): AngelicaApi {
  const root = basePath.replace(/\/+$/, '');

  async function requestJson<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('accept', 'application/json');
    const response = await fetch(`${root}${path}`, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
      signal,
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      throw new Error(errorFromPayload(payload, response.status));
    }
    if (!payload || typeof payload !== 'object') {
      throw new Error('invalid-response');
    }
    return payload as T;
  }

  async function sendJson<T>(
    path: string,
    method: 'POST' | 'PATCH',
    body: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    return requestJson<T>(
      path,
      {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
      signal,
    );
  }

  return {
    async ping(signal?: AbortSignal): Promise<AngelicaPing> {
      const payload = await requestJson<AngelicaPing>('/ping', { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-ping-response');
      return payload;
    },
    async status(signal?: AbortSignal): Promise<AngelicaStatus> {
      const path = `/status${buildQuery({ excludeSources: UI_EXCLUDED_SOURCES })}`;
      const payload = await requestJson<AngelicaStatus>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-status-response');
      return payload;
    },
    async profiles(signal?: AbortSignal): Promise<AngelicaProfiles> {
      const payload = await requestJson<AngelicaProfiles>('/profiles', { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-profiles-response');
      return payload;
    },
    async updateProfile(
      input: AngelicaProfileUpdate,
      signal?: AbortSignal,
    ): Promise<AngelicaProfileResponse> {
      const payload = await sendJson<AngelicaProfileResponse>(
        '/profile',
        'PATCH',
        input,
        signal,
      );
      if (payload.ok !== true || !payload.profile) {
        throw new Error('invalid-profile-response');
      }
      return payload;
    },
    async sync(signal?: AbortSignal): Promise<AngelicaSyncResponse> {
      const payload = await requestJson<AngelicaSyncResponse>('/sync', { method: 'POST' }, signal);
      if (payload.ok !== true) throw new Error('invalid-sync-response');
      return payload;
    },
    async trend(
      conceptId: string,
      days: number,
      signal?: AbortSignal,
      source?: string,
    ): Promise<AngelicaTrend> {
      const query = `?concept=${encodeURIComponent(conceptId)}&days=${encodeURIComponent(String(days))}${
        source ? `&source=${encodeURIComponent(source)}` : ''
      }&excludeSources=${encodeURIComponent(UI_EXCLUDED_SOURCES)}`;
      const payload = await requestJson<AngelicaTrend>(`/trend${query}`, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-trend-response');
      return payload;
    },
    async selfTests(signal?: AbortSignal): Promise<AngelicaSelfTestList> {
      const payload = await requestJson<AngelicaSelfTestList>(
        '/self-test',
        { method: 'GET' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-self-test-list-response');
      return payload;
    },
    async createSelfTest(
      input: AngelicaSelfTestInput,
      signal?: AbortSignal,
    ): Promise<AngelicaSelfTestResponse> {
      const payload = await sendJson<AngelicaSelfTestResponse>(
        '/self-test',
        'POST',
        input,
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-self-test-create-response');
      return payload;
    },
    async updateSelfTest(
      input: AngelicaSelfTestInput,
      signal?: AbortSignal,
    ): Promise<AngelicaSelfTestResponse> {
      const payload = await sendJson<AngelicaSelfTestResponse>(
        '/self-test',
        'PATCH',
        input,
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-self-test-update-response');
      return payload;
    },
    async deleteSelfTest(
      observationIds: number[],
      signal?: AbortSignal,
    ): Promise<AngelicaSelfTestDeleteResponse> {
      const path = `/self-test${buildQuery({ ids: observationIds.join(',') })}`;
      const payload = await requestJson<AngelicaSelfTestDeleteResponse>(
        path,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-self-test-delete-response');
      return payload;
    },
    async setPolling(enabled: boolean, signal?: AbortSignal): Promise<AngelicaPollingResponse> {
      const payload = await requestJson<AngelicaPollingResponse>(
        `/polling?enabled=${enabled ? '1' : '0'}`,
        { method: 'POST' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-polling-response');
      return payload;
    },
    async setWriteToolsEnabled(
      enabled: boolean,
      signal?: AbortSignal,
    ): Promise<AngelicaWriteToolsResponse> {
      const payload = await requestJson<AngelicaWriteToolsResponse>(
        `/write-tools?enabled=${enabled ? '1' : '0'}`,
        { method: 'POST' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-write-tools-response');
      return payload;
    },
    async concepts(query: AngelicaConceptQuery = {}, signal?: AbortSignal): Promise<AngelicaConceptList> {
      const path = `/concepts${buildQuery({
        q: query.query,
        domain: query.domain,
        status: query.status,
        sort: query.sort,
        order: query.order,
        page: query.page,
        pageSize: query.pageSize,
        excludeSources: UI_EXCLUDED_SOURCES,
      })}`;
      const payload = await requestJson<AngelicaConceptList>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-concepts-response');
      return payload;
    },
    async conceptDetail(id: string, signal?: AbortSignal): Promise<AngelicaConceptDetail> {
      const path = `/concepts${buildQuery({ id, excludeSources: UI_EXCLUDED_SOURCES })}`;
      const payload = await requestJson<AngelicaConceptDetail>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-concept-detail-response');
      return payload;
    },
    async observations(
      query: AngelicaObservationQuery = {},
      signal?: AbortSignal,
    ): Promise<AngelicaObservationList> {
      const path = `/observations${buildQuery({
        concept: query.concept,
        source: query.source,
        granularity: query.granularity,
        start: query.start,
        end: query.end,
        page: query.page,
        pageSize: query.pageSize,
        excludeSources: query.includeExcluded ? undefined : UI_EXCLUDED_SOURCES,
      })}`;
      const payload = await requestJson<AngelicaObservationList>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-observations-response');
      return payload;
    },
    async foods(
      query = '',
      page = 1,
      pageSize = 20,
      signal?: AbortSignal,
    ): Promise<AngelicaFoodSearch> {
      const path = `/foods${buildQuery({ q: query, page, pageSize })}`;
      const payload = await requestJson<AngelicaFoodSearch>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-foods-response');
      return payload;
    },
    async diet(day?: string | null, signal?: AbortSignal): Promise<AngelicaDietDay> {
      const path = `/diet${buildQuery({ day: day ?? undefined })}`;
      const payload = await requestJson<AngelicaDietDay>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-diet-response');
      return payload;
    },
    async dietTrend(
      metric: AngelicaNutritionMetric,
      days: number,
      end?: string | null,
      signal?: AbortSignal,
    ): Promise<AngelicaDietTrend> {
      const path = `/diet/trend${buildQuery({ metric, days, end: end ?? undefined })}`;
      const payload = await requestJson<AngelicaDietTrend>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-diet-trend-response');
      return payload;
    },
    async createDietEntry(
      input: AngelicaDietEntryInput,
      signal?: AbortSignal,
    ): Promise<AngelicaCreatedResponse> {
      const payload = await sendJson<AngelicaCreatedResponse>('/diet', 'POST', input, signal);
      if (payload.ok !== true) throw new Error('invalid-diet-create-response');
      return payload;
    },
    async deleteDietEntry(id: number, signal?: AbortSignal): Promise<AngelicaDietDeleteResponse> {
      const payload = await requestJson<AngelicaDietDeleteResponse>(
        `/diet${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-diet-delete-response');
      return payload;
    },
    async training(day?: string | null, signal?: AbortSignal): Promise<AngelicaTrainingDay> {
      const path = `/training${buildQuery({
        day: day ?? undefined,
        excludeSources: UI_EXCLUDED_SOURCES,
      })}`;
      const payload = await requestJson<AngelicaTrainingDay>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-training-response');
      return payload;
    },
    async trainingSummary(
      from?: string | null,
      to?: string | null,
      signal?: AbortSignal,
    ): Promise<AngelicaTrainingSummary> {
      const path = `/training/summary${buildQuery({
        from: from ?? undefined,
        to: to ?? undefined,
        excludeSources: UI_EXCLUDED_SOURCES,
      })}`;
      const payload = await requestJson<AngelicaTrainingSummary>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-training-summary-response');
      return payload;
    },
    async createTrainingSession(
      input: AngelicaTrainingSessionInput,
      signal?: AbortSignal,
    ): Promise<AngelicaCreatedResponse> {
      const payload = await sendJson<AngelicaCreatedResponse>(
        '/training/sessions',
        'POST',
        input,
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-training-create-response');
      return payload;
    },
    async deleteTrainingSession(id: number, signal?: AbortSignal): Promise<AngelicaDeletedResponse> {
      const payload = await requestJson<AngelicaDeletedResponse>(
        `/training/sessions${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-training-delete-response');
      return payload;
    },
    async trainingPlans(signal?: AbortSignal): Promise<AngelicaTrainingPlanList> {
      const path = `/training/plans${buildQuery({ excludeSources: UI_EXCLUDED_SOURCES })}`;
      const payload = await requestJson<AngelicaTrainingPlanList>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-training-plans-response');
      return payload;
    },
    async createTrainingPlan(
      input: AngelicaTrainingPlanInput,
      signal?: AbortSignal,
    ): Promise<AngelicaTrainingPlanResponse> {
      const payload = await sendJson<AngelicaTrainingPlanResponse>(
        '/training/plans',
        'POST',
        input,
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-training-plan-create-response');
      return payload;
    },
    async updateTrainingPlan(
      id: number,
      input: AngelicaTrainingPlanInput,
      signal?: AbortSignal,
    ): Promise<AngelicaTrainingPlanResponse> {
      const payload = await sendJson<AngelicaTrainingPlanResponse>(
        `/training/plans${buildQuery({ id })}`,
        'PATCH',
        input,
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-training-plan-update-response');
      return payload;
    },
    async deleteTrainingPlan(id: number, signal?: AbortSignal): Promise<AngelicaDeletedResponse> {
      const payload = await requestJson<AngelicaDeletedResponse>(
        `/training/plans${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-training-plan-delete-response');
      return payload;
    },
    async goals(status?: AngelicaGoalStatus | null, signal?: AbortSignal): Promise<AngelicaGoalList> {
      const path = `/goals${buildQuery({ status: status ?? undefined })}`;
      const payload = await requestJson<AngelicaGoalList>(path, { method: 'GET' }, signal);
      if (payload.ok !== true) throw new Error('invalid-goals-response');
      return payload;
    },
    async createGoal(
      input: AngelicaGoalInput,
      signal?: AbortSignal,
    ): Promise<AngelicaGoalResponse> {
      const payload = await sendJson<AngelicaGoalResponse>('/goals', 'POST', input, signal);
      if (payload.ok !== true) throw new Error('invalid-goal-create-response');
      return payload;
    },
    async updateGoal(
      id: number,
      input: AngelicaGoalInput,
      signal?: AbortSignal,
    ): Promise<AngelicaGoalResponse> {
      const payload = await sendJson<AngelicaGoalResponse>(
        `/goals${buildQuery({ id })}`,
        'PATCH',
        input,
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-goal-update-response');
      return payload;
    },
    async deleteGoal(id: number, signal?: AbortSignal): Promise<AngelicaGoalDeleteResponse> {
      const payload = await requestJson<AngelicaGoalDeleteResponse>(
        `/goals${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-goal-delete-response');
      return payload;
    },
    async referenceSources(signal?: AbortSignal): Promise<AngelicaReferenceSourceList> {
      const payload = await requestJson<AngelicaReferenceSourceList>(
        '/reference-sources',
        { method: 'GET' },
        signal,
      );
      if (payload.ok !== true || !Array.isArray(payload.sources) || !Array.isArray(payload.citations)) {
        throw new Error('invalid-reference-sources-response');
      }
      return payload;
    },
    async createReferenceSource(
      input: AngelicaReferenceSourceInput,
      signal?: AbortSignal,
    ): Promise<AngelicaReferenceSourceResponse> {
      const payload = await sendJson<AngelicaReferenceSourceResponse>(
        '/reference-sources',
        'POST',
        input,
        signal,
      );
      if (payload.ok !== true || !payload.source) {
        throw new Error('invalid-reference-source-create-response');
      }
      return payload;
    },
    async updateReferenceSource(
      id: number,
      input: AngelicaReferenceSourceUpdate,
      signal?: AbortSignal,
    ): Promise<AngelicaReferenceSourceResponse> {
      const payload = await sendJson<AngelicaReferenceSourceResponse>(
        `/reference-sources${buildQuery({ id })}`,
        'PATCH',
        input,
        signal,
      );
      if (payload.ok !== true || !payload.source) {
        throw new Error('invalid-reference-source-update-response');
      }
      return payload;
    },
    async deleteReferenceSource(
      id: number,
      signal?: AbortSignal,
    ): Promise<AngelicaReferenceSourceDeleteResponse> {
      const payload = await requestJson<AngelicaReferenceSourceDeleteResponse>(
        `/reference-sources${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-reference-source-delete-response');
      return payload;
    },
    async memory(includeExpired = false, signal?: AbortSignal): Promise<AngelicaMemoryList> {
      const path = `/memory${includeExpired ? '?includeExpired=1' : ''}`;
      const payload = await requestJson<AngelicaMemoryList>(path, { method: 'GET' }, signal);
      if (payload.ok !== true || !Array.isArray(payload.entries)) {
        throw new Error('invalid-memory-response');
      }
      return payload;
    },
    async createMemoryEntry(
      input: AngelicaMemoryInput,
      signal?: AbortSignal,
    ): Promise<AngelicaMemoryResponse> {
      const payload = await sendJson<AngelicaMemoryResponse>('/memory', 'POST', input, signal);
      if (payload.ok !== true || !payload.entry) {
        throw new Error('invalid-memory-create-response');
      }
      return payload;
    },
    async updateMemoryEntry(
      id: number,
      input: AngelicaMemoryUpdate,
      signal?: AbortSignal,
    ): Promise<AngelicaMemoryResponse> {
      const payload = await sendJson<AngelicaMemoryResponse>(
        `/memory${buildQuery({ id })}`,
        'PATCH',
        input,
        signal,
      );
      if (payload.ok !== true || !payload.entry) {
        throw new Error('invalid-memory-update-response');
      }
      return payload;
    },
    async deleteMemoryEntry(
      id: number,
      signal?: AbortSignal,
    ): Promise<AngelicaMemoryDeleteResponse> {
      const payload = await requestJson<AngelicaMemoryDeleteResponse>(
        `/memory${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-memory-delete-response');
      return payload;
    },
    async reports(signal?: AbortSignal): Promise<AngelicaReportList> {
      const payload = await requestJson<AngelicaReportList>('/reports', { method: 'GET' }, signal);
      if (payload.ok !== true || !Array.isArray(payload.reports)) {
        throw new Error('invalid-reports-response');
      }
      return payload;
    },
    async report(id: number, signal?: AbortSignal): Promise<AngelicaReportResponse> {
      const payload = await requestJson<AngelicaReportResponse>(
        `/reports${buildQuery({ id })}`,
        { method: 'GET' },
        signal,
      );
      if (payload.ok !== true || !payload.report) {
        throw new Error('invalid-report-response');
      }
      return payload;
    },
    async generateWeeklyReport(
      weekStart?: string | null,
      signal?: AbortSignal,
    ): Promise<AngelicaReportGenerateResponse> {
      const body = weekStart && weekStart.trim() !== '' ? { weekStart: weekStart.trim() } : {};
      const payload = await sendJson<AngelicaReportGenerateResponse>(
        '/reports',
        'POST',
        body,
        signal,
      );
      if (payload.ok !== true || !payload.report) {
        throw new Error('invalid-report-generate-response');
      }
      return payload;
    },
    async deleteReport(id: number, signal?: AbortSignal): Promise<AngelicaReportDeleteResponse> {
      const payload = await requestJson<AngelicaReportDeleteResponse>(
        `/reports${buildQuery({ id })}`,
        { method: 'DELETE' },
        signal,
      );
      if (payload.ok !== true) throw new Error('invalid-report-delete-response');
      return payload;
    },
  };
}
