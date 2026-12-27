import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AngelicaApi,
  AngelicaDietDay,
  AngelicaObservationSummary,
  AngelicaStatus,
  AngelicaTrainingDay,
  AngelicaTrainingSession,
  AngelicaTrend,
} from './api.js';
import {
  PROFILE_BLOOD_TYPE_LABELS,
  PROFILE_SEX_LABELS,
  SOURCE_LABELS,
  ageFromBirthDate,
  currentLocalDay,
  formatDayLabel,
  formatIso,
  formatNumber,
  formatValueWithUnit,
  formatWeekday,
  labelFor,
  localDayString,
  shiftDay,
} from './format.js';
import { ProfileFormModal } from './profile-form-modal.js';

interface OverviewRailProps {
  api: AngelicaApi;
  status: AngelicaStatus | null;
  statusLoading: boolean;
  statusError: string | null;
  dataRevision: number;
  onRetryStatus: () => void | Promise<void>;
}

interface RailSnapshot {
  dietToday: AngelicaDietDay | null;
  dietYesterday: AngelicaDietDay | null;
  trainingToday: AngelicaTrainingDay | null;
  trainingYesterday: AngelicaTrainingDay | null;
  sleepTrend: AngelicaTrend | null;
  systolicTrend: AngelicaTrend | null;
  diastolicTrend: AngelicaTrend | null;
  waterTrend: AngelicaTrend | null;
}

const EMPTY_SNAPSHOT: RailSnapshot = {
  dietToday: null,
  dietYesterday: null,
  trainingToday: null,
  trainingYesterday: null,
  sleepTrend: null,
  systolicTrend: null,
  diastolicTrend: null,
  waterTrend: null,
};

const PLACEHOLDERS = new Set(['', '—', '…', '暂无数据', '未提供', '未接入']);

function isPlaceholder(value: string): boolean {
  return PLACEHOLDERS.has(value.trim());
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function sourceText(source: string | null | undefined): string | null {
  if (!source) return null;
  return labelFor(SOURCE_LABELS, source);
}

function sourcesText(sources: Array<string | null | undefined>): string | null {
  const unique = Array.from(new Set(sources.filter((source): source is string => Boolean(source))));
  if (unique.length === 0) return null;
  if (unique.length > 2) return '多来源';
  return unique.map((source) => sourceText(source) ?? source).join(' / ');
}

function observationValue(observation: AngelicaObservationSummary | undefined): string | null {
  if (!observation) return null;
  if (observation.value === null || !Number.isFinite(observation.value)) {
    return observation.valueText?.trim() || null;
  }
  return formatValueWithUnit(observation.value, observation.unit, observation.valueText);
}

function computeBmi(
  height: AngelicaObservationSummary | undefined,
  weight: AngelicaObservationSummary | undefined,
): number | null {
  if (!height || !weight || height.value === null || weight.value === null) return null;
  if (!Number.isFinite(height.value) || !Number.isFinite(weight.value)) return null;
  const heightM = height.unit === 'm' ? height.value : height.value / 100;
  const weightKg = weight.value;
  if (heightM <= 0 || weightKg <= 0) return null;
  return weightKg / (heightM * heightM);
}

function sleepText(minutes: number | null | undefined): string | null {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return null;
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} 分钟`;
  if (rest === 0) return `${hours} 小时`;
  return `${hours} 小时 ${rest} 分`;
}

function trendValueFor(trend: AngelicaTrend | null, day: string): number | null {
  const point = trend?.points.find((item) => item.day === day);
  if (!point || point.value === null || !Number.isFinite(point.value)) return null;
  return point.value;
}

function sessionDuration(sessions: AngelicaTrainingSession[]): number | null {
  let total: number | null = null;
  for (const session of sessions) {
    for (const metric of session.metrics) {
      if (!metric.conceptId.endsWith('_duration')) continue;
      if (metric.value === null || !Number.isFinite(metric.value)) continue;
      total = (total ?? 0) + metric.value;
    }
  }
  return total;
}

function trainingValue(day: AngelicaTrainingDay | null): { value: string; tag: string | null } | null {
  if (!day) return null;
  if (day.sessions.length > 0) {
    const duration = sessionDuration(day.sessions);
    const value = `${day.sessions.length} 次${duration !== null ? ` · ${formatNumber(duration, 0)} 分钟` : ''}`;
    return { value, tag: sourcesText(day.sessions.map((session) => session.source)) };
  }
  if (day.appleWorkouts.length > 0) {
    const durations = day.appleWorkouts
      .map((workout) => workout.durationMinutes)
      .filter((value): value is number => value !== null && Number.isFinite(value));
    const duration = durations.length > 0 ? durations.reduce((sum, value) => sum + value, 0) : null;
    const value = `参考 ${day.appleWorkouts.length} 次${duration !== null ? ` · ${formatNumber(duration, 0)} 分钟` : ''}`;
    return { value, tag: 'Apple Watch' };
  }
  return null;
}

function RailRow({
  label,
  value,
  unit,
  tag,
  tagTitle,
  title,
  testId,
}: {
  label: string;
  value: string;
  unit?: string;
  tag?: string | null;
  tagTitle?: string;
  title?: string;
  testId?: string;
}) {
  const empty = isPlaceholder(value);
  return (
    <div className="ag-rail-review-row" data-testid={testId} title={title}>
      <span className="ag-rail-review-label">
        {label}
        {tag ? (
          <span className="ag-rail-review-tag" title={tagTitle}>
            {tag}
          </span>
        ) : null}
      </span>
      <span className={empty ? 'ag-rail-review-value is-empty' : 'ag-rail-review-value'}>
        {value}
        {unit && !empty ? <span className="ag-rail-review-unit">{unit}</span> : null}
      </span>
    </div>
  );
}

function BasicField({
  label,
  value,
  tag,
  testId,
  title,
}: {
  label: string;
  value: string;
  tag?: string | null;
  testId?: string;
  title?: string;
}) {
  const empty = isPlaceholder(value) || value === '未提供';
  return (
    <div className="ag-rail-basic-item" data-testid={testId} title={title}>
      <dt>{label}</dt>
      <dd>
        <span className={empty ? 'ag-rail-basic-value is-empty' : 'ag-rail-basic-value'}>{value}</span>
        {tag ? <span className="ag-rail-review-tag">{tag}</span> : null}
      </dd>
    </div>
  );
}

function dateLabel(day: string): string {
  const label = formatDayLabel(day);
  const weekday = formatWeekday(day);
  return weekday ? `${label} ${weekday}` : label;
}

function RailHeader({ day, timeZone }: { day: string; timeZone?: string }) {
  return (
    <header className="angelica-overview-head">
      <div>
        <span className="ag-panel-eyebrow">OVERVIEW</span>
        <h2 className="angelica-overview-title">个人总览</h2>
      </div>
      <span className="angelica-overview-date" title={timeZone ? `时区 ${timeZone}` : undefined}>
        {day ? dateLabel(day) : ''}
      </span>
    </header>
  );
}

function RailCard({
  eyebrow,
  title,
  meta,
  action,
  testId,
  children,
}: {
  eyebrow: string;
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  testId: string;
  children: ReactNode;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  return (
    <section
      className={detailsOpen ? 'ag-rail-card is-details-open' : 'ag-rail-card'}
      data-testid={testId}
    >
      <header className="ag-rail-card-head">
        <h3 className="ag-rail-title">
          <button
            type="button"
            className="ag-rail-head-toggle"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((open) => !open)}
          >
            <span className="ag-rail-head-copy">
              <span className="ag-panel-eyebrow">{eyebrow}</span>
              <span className="ag-rail-title-text">{title}</span>
            </span>
            <span className="ag-rail-chevron" aria-hidden="true" />
          </button>
        </h3>
        {action ? <span className="ag-rail-card-action">{action}</span> : null}
        {meta ? (
          <span className="ag-rail-date">{meta}</span>
        ) : null}
      </header>
      {children}
    </section>
  );
}

function RailSkeleton() {
  return (
    <>
      {[0, 1, 2, 3].map((item) => (
        <div className="ag-rail-card angelica-rail-skeleton" key={item} aria-hidden="true">
          <div className="ag-skeleton-line ag-skeleton-line--title" />
          <div className="ag-skeleton-line" />
          <div className="ag-skeleton-line ag-skeleton-line--short" />
        </div>
      ))}
    </>
  );
}

export function OverviewRail({
  api,
  status,
  statusLoading,
  statusError,
  dataRevision,
  onRetryStatus,
}: OverviewRailProps) {
  const timeZone = status?.timezone;
  const today = currentLocalDay(timeZone);
  const yesterday = shiftDay(today, -1);
  const [data, setData] = useState<RailSnapshot>(EMPTY_SNAPSHOT);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const requestCounter = useRef(0);

  const profileId = status?.profile.id ?? '';
  const observationCount = status?.counts.observations ?? 0;
  const lastSyncAt = status?.lastSync?.at ?? '';

  useEffect(() => {
    if (!profileId) return;
    const controller = new AbortController();
    const requestId = ++requestCounter.current;
    setDataLoading(true);
    setDataError(null);

    const optional = <T,>(request: Promise<T>): Promise<T | null> =>
      request.catch((error: unknown) => {
        if (isAbortError(error)) throw error;
        return null;
      });

    Promise.all([
      api.diet(today, controller.signal),
      api.diet(yesterday, controller.signal),
      api.training(today, controller.signal),
      api.training(yesterday, controller.signal),
      optional(api.trend('sleep_asleep', 3, controller.signal)),
      optional(api.trend('blood_pressure_systolic', 3, controller.signal)),
      optional(api.trend('blood_pressure_diastolic', 3, controller.signal)),
      optional(api.trend('water', 3, controller.signal)),
    ])
      .then(([dietToday, dietYesterday, trainingToday, trainingYesterday, sleepTrend, systolicTrend, diastolicTrend, waterTrend]) => {
        if (requestCounter.current !== requestId) return;
        setData({
          dietToday,
          dietYesterday,
          trainingToday,
          trainingYesterday,
          sleepTrend,
          systolicTrend,
          diastolicTrend,
          waterTrend,
        });
        setDataLoading(false);
      })
      .catch((error: unknown) => {
        if (requestCounter.current !== requestId) return;
        if (isAbortError(error)) return;
        setDataError(errorText(error));
        setDataLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [
    api,
    profileId,
    observationCount,
    lastSyncAt,
    timeZone,
    today,
    yesterday,
    dataRevision,
    reloadKey,
  ]);

  if (!status) {
    return (
      <aside className={profileModalOpen ? 'angelica-overview-rail is-modal-open' : 'angelica-overview-rail'} data-testid="angelica-overview-rail" aria-label="个人总览">
        <RailHeader day={today} />
        {statusError && !statusLoading ? (
          <div className="ag-rail-card angelica-rail-alert" role="alert">
            <span title={statusError}>个人总览暂不可用</span>
            <button type="button" className="ag-rail-link" onClick={onRetryStatus}>
              重试
            </button>
          </div>
        ) : (
          <RailSkeleton />
        )}
      </aside>
    );
  }

  const latest = status.latestObservations;
  const findObservation = (conceptId: string): AngelicaObservationSummary | undefined =>
    latest.find((item) => item.conceptId === conceptId);

  const height = findObservation('height');
  const weight = findObservation('body_mass');
  const bmi = findObservation('body_mass_index');
  const heightValue = observationValue(height);
  const weightValue = observationValue(weight);
  const bmiValue = observationValue(bmi);
  const computedBmi = bmiValue ? null : computeBmi(height, weight);
  const heightTag = sourceText(height?.source);
  const weightTag = sourceText(weight?.source);
  const bmiTag = bmiValue ? sourceText(bmi?.source) : computedBmi !== null ? '推算' : null;

  const hasSnapshot = Boolean(
    data.dietToday || data.dietYesterday || data.trainingToday || data.trainingYesterday,
  );
  const pendingText = dataLoading && !hasSnapshot ? '…' : dataError && !hasSnapshot ? '—' : null;
  const emptyText = pendingText ?? '暂无数据';

  const dietToday = data.dietToday;
  const dietYesterday = data.dietYesterday;
  const entriesToday = dietToday?.entries ?? [];
  const entriesYesterday = dietYesterday?.entries ?? [];
  const todayHasEntries = entriesToday.length > 0;
  const todayDietTag = sourcesText(entriesToday.map((entry) => entry.source));
  const todayDietTitle = '来源为今日饮食记录；无记录时不显示 0';
  const calories =
    todayHasEntries && dietToday?.totals.energyKcal !== null && dietToday?.totals.energyKcal !== undefined
      ? formatNumber(dietToday.totals.energyKcal, 0)
      : emptyText;
  const protein =
    todayHasEntries && dietToday?.totals.proteinG !== null && dietToday?.totals.proteinG !== undefined
      ? formatNumber(dietToday.totals.proteinG, 1)
      : emptyText;
  const fat =
    todayHasEntries && dietToday?.totals.fatG !== null && dietToday?.totals.fatG !== undefined
      ? formatNumber(dietToday.totals.fatG, 1)
      : emptyText;
  const carbs =
    todayHasEntries && dietToday?.totals.carbG !== null && dietToday?.totals.carbG !== undefined
      ? formatNumber(dietToday.totals.carbG, 1)
      : emptyText;

  const waterPoint = trendValueFor(data.waterTrend, today);
  const waterValue = waterPoint !== null ? formatNumber(waterPoint, 0) : emptyText;
  const waterTag = '健康观测';
  const waterTitle = '饮水来自健康观测层，不计入饮食营养合计';

  const sleepPoint = trendValueFor(data.sleepTrend, yesterday);
  const sleepValue = sleepPoint !== null ? sleepText(sleepPoint) ?? emptyText : emptyText;
  const sleepTag = sleepPoint !== null ? '日汇总' : null;

  const stepsYesterday = data.trainingYesterday?.healthMetrics.find((metric) => metric.conceptId === 'steps');
  const stepsYesterdayValue =
    stepsYesterday && stepsYesterday.value !== null && Number.isFinite(stepsYesterday.value)
      ? formatNumber(stepsYesterday.value, 0)
      : emptyText;
  const stepsYesterdayUnit =
    stepsYesterday && stepsYesterday.value !== null ? stepsYesterday.unit || undefined : undefined;
  const stepsYesterdayTag =
    stepsYesterday && stepsYesterday.value !== null ? sourceText(stepsYesterday.source) : null;

  const hasYesterdayEntries = entriesYesterday.length > 0;
  const yesterdayDietValue =
    !dietYesterday || !hasYesterdayEntries
      ? emptyText
      : `${entriesYesterday.length} 条${
          dietYesterday.totals.energyKcal !== null
            ? ` · ${formatNumber(dietYesterday.totals.energyKcal, 0)} kcal`
            : ''
        }`;
  const yesterdayDietTag = sourcesText(entriesYesterday.map((entry) => entry.source));

  const trainingYesterday = trainingValue(data.trainingYesterday);
  const systolicPoint = trendValueFor(data.systolicTrend, yesterday);
  const diastolicPoint = trendValueFor(data.diastolicTrend, yesterday);
  const bloodPressureValue =
    systolicPoint === null && diastolicPoint === null
      ? emptyText
      : `${systolicPoint !== null ? formatNumber(systolicPoint, 0) : '—'}/${
          diastolicPoint !== null ? formatNumber(diastolicPoint, 0) : '—'
        }`;
  const bloodPressureTitle = '血压为健康观测日汇总';

  const stepsToday = data.trainingToday?.healthMetrics.find((metric) => metric.conceptId === 'steps');
  const stepsTodayValue =
    stepsToday && stepsToday.value !== null && Number.isFinite(stepsToday.value)
      ? formatNumber(stepsToday.value, 0)
      : emptyText;
  const stepsTodayUnit = stepsToday && stepsToday.value !== null ? stepsToday.unit || undefined : undefined;
  const stepsTodayTag = stepsToday && stepsToday.value !== null ? sourceText(stepsToday.source) : null;

  const heartRate = findObservation('heart_rate');
  const todayHeartRate =
    heartRate && localDayString(heartRate.ts, timeZone) === today ? heartRate : undefined;
  const heartRateValue = observationValue(todayHeartRate) ?? emptyText;
  const heartRateTag = sourceText(todayHeartRate?.source);

  const meals = new Set(entriesToday.map((entry) => entry.meal).filter(Boolean));
  const mealValue = todayHasEntries && meals.size > 0 ? formatNumber(meals.size, 0) : emptyText;
  const mealTag = todayHasEntries ? todayDietTag : null;

  const profileInitial = Array.from(status.profile.displayName.trim())[0] ?? 'A';
  const displayName = status.profile.displayName.trim() || '未设置';
  const sexLabel = PROFILE_SEX_LABELS[status.profile.sex] ?? '未提供';
  const bloodTypeLabel = PROFILE_BLOOD_TYPE_LABELS[status.profile.bloodType] ?? '未提供';
  const profileAge = ageFromBirthDate(status.profile.birthDate, today);
  const ageLabel = profileAge !== null ? `${profileAge} 岁` : '未提供';
  const syncValue = status.pollingEnabled ? '开启' : '关闭';
  const syncTitle = status.lastSync
    ? `最近同步 ${formatIso(status.lastSync.at, timeZone)}；轮询间隔 ${status.watchPollSeconds} 秒`
    : `尚无同步记录；轮询间隔 ${status.watchPollSeconds} 秒`;

  return (
    <aside className={profileModalOpen ? 'angelica-overview-rail is-modal-open' : 'angelica-overview-rail'} data-testid="angelica-overview-rail" aria-label="个人总览">
      <RailHeader day={today} timeZone={timeZone} />

      {statusError ? (
        <div className="ag-rail-card angelica-rail-alert" role="alert">
          <span title={statusError}>总览状态刷新失败，显示最近一次数据</span>
          <button type="button" className="ag-rail-link" onClick={onRetryStatus}>
            重试
          </button>
        </div>
      ) : null}

      {dataError ? (
        <div className="ag-rail-card angelica-rail-alert" role="alert">
          <span title={dataError}>总览数据加载失败</span>
          <button type="button" className="ag-rail-link" onClick={() => setReloadKey((value) => value + 1)}>
            重试
          </button>
        </div>
      ) : null}

      <RailCard
        eyebrow="PROFILE"
        title="基本信息"
        action={
          <button
            type="button"
            className="ag-rail-link"
            data-testid="angelica-profile-edit"
            onClick={() => setProfileModalOpen(true)}
          >
            编辑
          </button>
        }
        testId="angelica-overview-basic"
      >
        <div className="ag-rail-profile-head">
          <span className="ag-rail-avatar" aria-hidden="true">
            {profileInitial}
          </span>
          <div className="ag-rail-profile-copy">
            <p className="ag-rail-name">{displayName}</p>
            <p className="ag-rail-sub">档案 ID · {status.profile.id || '未提供'}</p>
          </div>
        </div>
        <dl className="ag-rail-basic-grid">
          <BasicField label="性别" value={sexLabel} testId="angelica-overview-basic-sex" />
          <BasicField
            label="年龄"
            value={ageLabel}
            testId="angelica-overview-basic-age"
            title={status.profile.birthDate ? `出生日期：${status.profile.birthDate}` : undefined}
          />
          <BasicField label="血型" value={bloodTypeLabel} testId="angelica-overview-basic-blood" />
          <BasicField
            label="身高"
            value={heightValue ?? '未提供'}
            tag={heightTag}
            testId="angelica-overview-basic-height"
          />
          <BasicField
            label="体重"
            value={weightValue ?? '未提供'}
            tag={weightTag}
            testId="angelica-overview-basic-weight"
          />
          <BasicField
            label="BMI"
            value={
              bmiValue ??
              (computedBmi !== null ? `${formatNumber(computedBmi, 1)} kg/m²` : '未提供')
            }
            tag={bmiTag}
            testId="angelica-overview-basic-bmi"
          />
        </dl>
        <p className="ag-rail-note">病历简版：医疗资料尚未接入</p>
      </RailCard>

      <RailCard
        eyebrow="NUTRITION"
        title="今日营养"
        meta={dateLabel(today)}
        testId="angelica-overview-nutrition"
      >
        <div className="ag-rail-review-list">
          <RailRow
            label="热量"
            value={calories}
            unit={todayHasEntries && calories !== emptyText ? 'kcal' : undefined}
            tag={todayDietTag}
            tagTitle={todayDietTitle}
            testId="angelica-overview-nutrition-energy"
          />
          <RailRow
            label="蛋白质"
            value={protein}
            unit={todayHasEntries && protein !== emptyText ? 'g' : undefined}
            tag={todayDietTag}
            testId="angelica-overview-nutrition-protein"
          />
          <RailRow
            label="碳水"
            value={carbs}
            unit={todayHasEntries && carbs !== emptyText ? 'g' : undefined}
            tag={todayDietTag}
            testId="angelica-overview-nutrition-carbs"
          />
          <RailRow
            label="脂肪"
            value={fat}
            unit={todayHasEntries && fat !== emptyText ? 'g' : undefined}
            tag={todayDietTag}
            testId="angelica-overview-nutrition-fat"
          />
          <RailRow
            label="饮水"
            value={waterValue}
            unit={waterPoint !== null ? 'mL' : undefined}
            tag={waterTag}
            tagTitle={waterTitle}
            testId="angelica-overview-nutrition-water"
          />
        </div>
      </RailCard>

      <RailCard
        eyebrow="YESTERDAY"
        title="昨日回顾"
        meta={dateLabel(yesterday)}
        testId="angelica-overview-yesterday"
      >
        <div className="ag-rail-review-list">
          <RailRow
            label="步数"
            value={stepsYesterdayValue}
            unit={stepsYesterdayUnit}
            tag={stepsYesterdayTag}
            testId="angelica-overview-yesterday-steps"
          />
          <RailRow
            label="睡眠"
            value={sleepValue}
            tag={sleepTag}
            testId="angelica-overview-yesterday-sleep"
          />
          <RailRow
            label="饮食"
            value={yesterdayDietValue}
            tag={hasYesterdayEntries ? yesterdayDietTag : null}
            testId="angelica-overview-yesterday-diet"
          />
          <RailRow
            label="训练"
            value={trainingYesterday?.value ?? emptyText}
            tag={trainingYesterday?.tag}
            testId="angelica-overview-yesterday-training"
          />
          <RailRow
            label="血压"
            value={bloodPressureValue}
            unit={systolicPoint !== null || diastolicPoint !== null ? 'mmHg' : undefined}
            tag={systolicPoint !== null || diastolicPoint !== null ? '日汇总' : null}
            tagTitle={bloodPressureTitle}
            testId="angelica-overview-yesterday-blood-pressure"
          />
          <RailRow
            label="环境"
            value={emptyText}
            tag="未接入"
            testId="angelica-overview-yesterday-environment"
          />
        </div>
      </RailCard>

      <RailCard
        eyebrow="TODAY"
        title="今日全景"
        meta={dateLabel(today)}
        testId="angelica-overview-today"
      >
        <div className="ag-rail-review-list">
          <RailRow
            label="步数"
            value={stepsTodayValue}
            unit={stepsTodayUnit}
            tag={stepsTodayTag}
            testId="angelica-overview-today-steps"
          />
          <RailRow
            label="心率"
            value={heartRateValue}
            tag={heartRateTag}
            testId="angelica-overview-today-heart-rate"
          />
          <RailRow
            label="餐次"
            value={mealValue}
            unit={mealValue !== emptyText ? '餐' : undefined}
            tag={mealTag}
            testId="angelica-overview-today-meals"
          />
          <RailRow
            label="饮水"
            value={waterValue}
            unit={waterPoint !== null ? 'mL' : undefined}
            tag={waterTag}
            tagTitle={waterTitle}
            testId="angelica-overview-today-water"
          />
          <RailRow
            label="同步"
            value={syncValue}
            title={syncTitle}
            testId="angelica-overview-today-sync"
          />
          <RailRow
            label="环境"
            value={emptyText}
            tag="未接入"
            testId="angelica-overview-today-environment"
          />
        </div>
      </RailCard>

      {profileModalOpen ? (
        <ProfileFormModal
          api={api}
          profile={status.profile}
          today={today}
          onClose={() => setProfileModalOpen(false)}
          onSaved={() => {
            setProfileModalOpen(false);
            void onRetryStatus();
          }}
        />
      ) : null}
    </aside>
  );
}
