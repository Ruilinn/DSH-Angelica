import type { DatabaseSync } from 'node:sqlite';

export interface FoodDto {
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

export interface FoodSearchResult {
  query: string;
  items: FoodDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapFood(row: Record<string, unknown>): FoodDto {
  return {
    id: Number(row.id),
    name: String(row.name),
    alias: row.alias === null || row.alias === undefined ? null : String(row.alias),
    brand: row.brand === null || row.brand === undefined ? null : String(row.brand),
    category: row.category === null || row.category === undefined ? null : String(row.category),
    energyKcal: numberOrNull(row.energy_kcal),
    proteinG: numberOrNull(row.protein_g),
    fatG: numberOrNull(row.fat_g),
    carbG: numberOrNull(row.carb_g),
    fiberG: numberOrNull(row.fiber_g),
    sugarG: numberOrNull(row.sugar_g),
    sodiumMg: numberOrNull(row.sodium_mg),
    servingG: numberOrNull(row.serving_g),
    servingDesc:
      row.serving_desc === null || row.serving_desc === undefined ? null : String(row.serving_desc),
    source: row.source === null || row.source === undefined ? null : String(row.source),
    confidence:
      row.confidence === null || row.confidence === undefined ? null : String(row.confidence),
    notes: row.notes === null || row.notes === undefined ? null : String(row.notes),
  };
}

export function searchFoods(
  db: DatabaseSync,
  options: { query: string; page: number; pageSize: number },
): FoodSearchResult {
  const query = options.query.trim();
  const page = Math.max(1, Math.floor(options.page));
  const pageSize = Math.max(1, Math.min(100, Math.floor(options.pageSize)));
  const like = `%${escapeLike(query)}%`;
  const where =
    query.length > 0
      ? `WHERE name LIKE ? ESCAPE '\\' OR alias LIKE ? ESCAPE '\\' OR brand LIKE ? ESCAPE '\\'`
      : '';
  const params = query.length > 0 ? [like, like, like] : [];
  const totalRow = db.prepare(`SELECT COUNT(*) AS n FROM foods ${where}`).get(...params) as
    | { n?: number | bigint }
    | undefined;
  const total = Number(totalRow?.n ?? 0);
  const rows = db
    .prepare(
      `SELECT id, name, alias, brand, category, energy_kcal, protein_g, fat_g, carb_g, fiber_g,
              sugar_g, sodium_mg, serving_g, serving_desc, source, confidence, notes
       FROM foods
       ${where}
       ORDER BY name COLLATE NOCASE ASC, id ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, (page - 1) * pageSize) as unknown as Array<Record<string, unknown>>;

  return {
    query,
    items: rows.map(mapFood),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
