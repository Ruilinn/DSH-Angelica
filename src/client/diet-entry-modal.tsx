import { useEffect, useRef, useState } from 'react';
import type {
  AngelicaApi,
  AngelicaDietEntryInput,
  AngelicaDietItemInput,
  AngelicaFood,
  AngelicaNutritionTotals,
} from './api.js';
import { formatNumber, localTimeString } from './format.js';
import { Modal } from './ui.js';

const MEALS = ['早餐', '午餐', '晚餐', '加餐'];

type NutrientKey = keyof AngelicaNutritionTotals;

const NUTRIENT_FIELDS: ReadonlyArray<{ key: NutrientKey; label: string; unit: string }> = [
  { key: 'energyKcal', label: '热量', unit: 'kcal' },
  { key: 'proteinG', label: '蛋白质', unit: 'g' },
  { key: 'fatG', label: '脂肪', unit: 'g' },
  { key: 'carbG', label: '碳水化合物', unit: 'g' },
  { key: 'fiberG', label: '膳食纤维', unit: 'g' },
  { key: 'sodiumMg', label: '钠', unit: 'mg' },
];

type CustomFields = Record<NutrientKey, string>;

const EMPTY_CUSTOM: CustomFields = {
  energyKcal: '',
  proteinG: '',
  fatG: '',
  carbG: '',
  fiberG: '',
  sodiumMg: '',
};

interface DraftItem {
  key: string;
  foodId: number | null;
  foodName: string;
  grams: number;
  per100: AngelicaNutritionTotals | null;
  totals: AngelicaNutritionTotals | null;
}

interface DietEntryModalProps {
  api: AngelicaApi;
  timeZone: string;
  initialDay: string;
  initialMeal: string;
  onClose: () => void;
  onSaved: (day: string) => void;
}

function scaleNutrition(base: AngelicaNutritionTotals, grams: number): AngelicaNutritionTotals {
  const factor = grams / 100;
  const scale = (value: number | null): number | null =>
    value === null ? null : Math.round(value * factor * 100) / 100;
  return {
    energyKcal: scale(base.energyKcal),
    proteinG: scale(base.proteinG),
    fatG: scale(base.fatG),
    carbG: scale(base.carbG),
    fiberG: scale(base.fiberG),
    sodiumMg: scale(base.sodiumMg),
  };
}

function nutritionOfDraft(item: DraftItem): AngelicaNutritionTotals | null {
  if (item.per100) return scaleNutrition(item.per100, item.grams);
  return item.totals;
}

function optionalNumberValue(raw: string, label: string): number | null {
  const text = raw.trim();
  if (text === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label}应为非负数字`);
  }
  return Math.round(value * 100) / 100;
}

function nutritionFromFood(food: AngelicaFood): AngelicaNutritionTotals {
  return {
    energyKcal: food.energyKcal,
    proteinG: food.proteinG,
    fatG: food.fatG,
    carbG: food.carbG,
    fiberG: food.fiberG,
    sodiumMg: food.sodiumMg,
  };
}

function mealForNow(timeZone: string): string {
  const time = localTimeString(Math.floor(Date.now() / 1000), timeZone);
  const hour = Number(time.slice(0, 2));
  if (!Number.isFinite(hour)) return '午餐';
  if (hour >= 5 && hour < 10) return '早餐';
  if (hour >= 10 && hour < 14) return '午餐';
  if (hour >= 17 && hour < 21) return '晚餐';
  return '加餐';
}

export function DietEntryModal({
  api,
  timeZone,
  initialDay,
  initialMeal,
  onClose,
  onSaved,
}: DietEntryModalProps) {
  const [day, setDay] = useState(initialDay);
  const [meal, setMeal] = useState(MEALS.includes(initialMeal) ? initialMeal : mealForNow(timeZone));
  const [time, setTime] = useState(localTimeString(Math.floor(Date.now() / 1000), timeZone));
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<AngelicaFood[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customGrams, setCustomGrams] = useState('100');
  const [customFields, setCustomFields] = useState<CustomFields>(EMPTY_CUSTOM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyCounter = useRef(0);

  useEffect(() => {
    const query = search.trim();
    if (!query) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      setSearchError(null);
      api
        .foods(query, 1, 8, controller.signal)
        .then((result) => setResults(result.items))
        .catch((caught: unknown) => {
          if (caught instanceof Error && caught.name === 'AbortError') return;
          setSearchError(caught instanceof Error ? caught.message : '食物搜索失败');
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [api, search]);

  const addFood = (food: AngelicaFood): void => {
    keyCounter.current += 1;
    setDraftItems((current) => [
      ...current,
      {
        key: `food-${food.id}-${keyCounter.current}`,
        foodId: food.id,
        foodName: food.name,
        grams: 100,
        per100: nutritionFromFood(food),
        totals: null,
      },
    ]);
    setSearch('');
    setResults([]);
    setSearchError(null);
  };

  const addCustom = (): void => {
    try {
      const name = customName.trim();
      if (!name) throw new Error('请填写自定义食物名称');
      const grams = optionalNumberValue(customGrams, '克数') ?? 0;
      const totals: AngelicaNutritionTotals = {
        energyKcal: optionalNumberValue(customFields.energyKcal, '热量'),
        proteinG: optionalNumberValue(customFields.proteinG, '蛋白质'),
        fatG: optionalNumberValue(customFields.fatG, '脂肪'),
        carbG: optionalNumberValue(customFields.carbG, '碳水化合物'),
        fiberG: optionalNumberValue(customFields.fiberG, '膳食纤维'),
        sodiumMg: optionalNumberValue(customFields.sodiumMg, '钠'),
      };
      keyCounter.current += 1;
      setDraftItems((current) => [
        ...current,
        {
          key: `custom-${keyCounter.current}`,
          foodId: null,
          foodName: name,
          grams,
          per100: null,
          totals,
        },
      ]);
      setCustomName('');
      setCustomGrams('100');
      setCustomFields(EMPTY_CUSTOM);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '自定义食物填写有误');
    }
  };

  const removeDraft = (key: string): void => {
    setDraftItems((current) => current.filter((item) => item.key !== key));
  };

  const updateDraftGrams = (key: string, raw: string): void => {
    setDraftItems((current) =>
      current.map((item) => {
        if (item.key !== key) return item;
        const value = Number(raw);
        return {
          ...item,
          grams: Number.isFinite(value) && value > 0 ? value : 0,
        };
      }),
    );
  };

  const buildPayload = (): AngelicaDietEntryInput => {
    if (draftItems.length === 0) throw new Error('请先添加至少一条食物');
    const items: AngelicaDietItemInput[] = draftItems.map((item) => {
      if (item.foodId !== null) {
        if (!(item.grams > 0)) throw new Error(`${item.foodName} 的克数应大于 0`);
        return { foodId: item.foodId, grams: item.grams };
      }
      if (!item.foodName.trim()) throw new Error('自定义食物需要填写名称');
      const totals = item.totals;
      return {
        foodName: item.foodName,
        grams: item.grams > 0 ? item.grams : null,
        energyKcal: totals?.energyKcal ?? null,
        proteinG: totals?.proteinG ?? null,
        fatG: totals?.fatG ?? null,
        carbG: totals?.carbG ?? null,
        fiberG: totals?.fiberG ?? null,
        sodiumMg: totals?.sodiumMg ?? null,
      };
    });
    return {
      day,
      time,
      meal,
      notes: notes.trim() ? notes.trim() : null,
      items,
    };
  };

  const handleSubmit = async (): Promise<void> => {
    if (saving) return;
    try {
      const payload = buildPayload();
      setSaving(true);
      setError(null);
      const saved = await api.createDietEntry(payload);
      onSaved(saved.day);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="记录一餐"
      eyebrow="MANUAL DIET"
      onClose={onClose}
      testId="angelica-diet-modal"
    >
      <form
        className="ag-business-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <div className="ag-form-grid ag-form-grid--three">
          <label className="ag-form-field">
            <span>日期</span>
            <input
              className="ag-input"
              type="date"
              required
              value={day}
              onChange={(event) => setDay(event.target.value)}
              data-testid="angelica-diet-modal-day"
            />
          </label>
          <label className="ag-form-field">
            <span>餐次</span>
            <select
              className="ag-select"
              value={meal}
              onChange={(event) => setMeal(event.target.value)}
              data-testid="angelica-diet-modal-meal"
            >
              {MEALS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="ag-form-field">
            <span>时间</span>
            <input
              className="ag-input"
              type="time"
              required
              value={time}
              onChange={(event) => setTime(event.target.value)}
              data-testid="angelica-diet-modal-time"
            />
          </label>
        </div>

        <label className="ag-form-field">
          <span>备注（可选）</span>
          <input
            className="ag-input"
            type="text"
            maxLength={1000}
            value={notes}
            placeholder="例如：训练后补充"
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>

        <div className="ag-diet-builder">
          <div className="ag-diet-builder-head">
            <div>
              <h3>添加食物</h3>
              <p className="ag-module-caption">搜索食物库，或添加自定义食物与营养值。</p>
            </div>
            <span className="ag-pill">{draftItems.length} 条</span>
          </div>

          <label className="ag-search-box ag-search-box--wide">
            <span className="ag-visually-hidden">搜索食物</span>
            <input
              className="ag-search-input"
              type="search"
              value={search}
              placeholder="输入食物名称、别名或品牌"
              onChange={(event) => setSearch(event.target.value)}
              data-testid="angelica-diet-food-search"
            />
          </label>
          {searching ? <p className="ag-form-hint">正在搜索食物库…</p> : null}
          {searchError ? <p className="ag-form-error">{searchError}</p> : null}
          {!searching && search.trim() && !searchError && results.length === 0 ? (
            <p className="ag-form-hint">没有匹配的食物，可以试试自定义食物。</p>
          ) : null}
          {results.length > 0 ? (
            <ul className="ag-food-results">
              {results.map((food) => (
                <li key={food.id} className="ag-food-result">
                  <div className="ag-food-result-main">
                    <strong>{food.name}</strong>
                    <span>
                      {[food.brand, food.alias].filter(Boolean).join(' · ') || food.category || '食物库'}
                    </span>
                  </div>
                  <div className="ag-food-result-side">
                    <span className="ag-food-result-energy">
                      {food.energyKcal === null
                        ? '热量未知'
                        : `${formatNumber(food.energyKcal)} kcal / 100 g`}
                    </span>
                    <button
                      type="button"
                      className="ag-text-button"
                      onClick={() => addFood(food)}
                    >
                      添加
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <details className="ag-diet-custom">
            <summary>自定义食物</summary>
            <div className="ag-diet-custom-body">
              <div className="ag-form-grid ag-form-grid--three">
                <label className="ag-form-field">
                  <span>食物名称</span>
                  <input
                    className="ag-input"
                    type="text"
                    maxLength={200}
                    value={customName}
                    onChange={(event) => setCustomName(event.target.value)}
                    data-testid="angelica-diet-custom-name"
                  />
                </label>
                <label className="ag-form-field">
                  <span>克数（可选）</span>
                  <input
                    className="ag-input"
                    type="number"
                    min="0"
                    step="0.1"
                    value={customGrams}
                    onChange={(event) => setCustomGrams(event.target.value)}
                  />
                </label>
              </div>
              <div className="ag-form-grid ag-form-grid--six">
                {NUTRIENT_FIELDS.map((field) => (
                  <label key={field.key} className="ag-form-field">
                    <span>
                      {field.label}（{field.unit}）
                    </span>
                    <input
                      className="ag-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={customFields[field.key]}
                      placeholder="本份合计"
                      onChange={(event) =>
                        setCustomFields((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <button type="button" className="ag-text-button" onClick={addCustom}>
                添加到本餐
              </button>
            </div>
          </details>

          {draftItems.length === 0 ? (
            <p className="ag-form-hint ag-diet-builder-empty">尚未添加食物。</p>
          ) : (
            <ul className="ag-draft-items">
              {draftItems.map((item) => {
                const nutrition = nutritionOfDraft(item);
                return (
                  <li key={item.key} className="ag-draft-item">
                    <div className="ag-draft-item-main">
                      <strong>{item.foodName}</strong>
                      <span>
                        {item.foodId === null
                          ? '自定义 · 营养值为本份合计'
                          : `食物库 · 每 100 g`}
                      </span>
                      <span>
                        {nutrition?.energyKcal === null || nutrition?.energyKcal === undefined
                          ? '热量未知'
                          : `${formatNumber(nutrition.energyKcal)} kcal · 蛋白质 ${nutrition.proteinG === null ? '—' : `${formatNumber(nutrition.proteinG)} g`} · 脂肪 ${nutrition.fatG === null ? '—' : `${formatNumber(nutrition.fatG)} g`} · 碳水 ${nutrition.carbG === null ? '—' : `${formatNumber(nutrition.carbG)} g`}`}
                      </span>
                    </div>
                    <label className="ag-draft-grams">
                      <span className="ag-visually-hidden">{item.foodName} 克数</span>
                      <input
                        className="ag-input"
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={item.grams > 0 ? item.grams : ''}
                        onChange={(event) => updateDraftGrams(item.key, event.target.value)}
                      />
                      <span>g</span>
                    </label>
                    <button
                      type="button"
                      className="ag-text-button"
                      onClick={() => removeDraft(item.key)}
                    >
                      移除
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {error ? (
          <div className="ag-form-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="ag-form-actions">
          <button type="button" className="ag-text-button" onClick={onClose}>
            取消
          </button>
          <button
            type="submit"
            className="ag-button-primary"
            disabled={saving}
            data-testid="angelica-diet-save"
          >
            {saving ? '正在保存…' : '保存这一餐'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
