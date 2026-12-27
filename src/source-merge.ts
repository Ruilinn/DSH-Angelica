/**
 * Shared aggregation rules (RFC-002 §5.1).
 *
 * Observations from different sources remain untouched in the database. When a
 * daily figure is derived, choose a single source for each local day: the source
 * with the highest `sources.source_priority` that has data for that concept/day.
 * Ties (unusual) are resolved by source id so the result is deterministic.
 */

export function localDay(tsSeconds: number, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(new Date(tsSeconds * 1000));
  const value = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export interface SourceTimedRow {
  ts: number;
  source: string;
}

export interface SelectedDayRows<T extends SourceTimedRow> {
  day: string;
  source: string;
  priority: number;
  rows: T[];
}

/**
 * Group rows by local day and keep only the rows belonging to the highest-priority
 * source for that day. Lower-priority sources are not deleted or hidden in
 * `observations`; they are simply not included in derived daily aggregates.
 */
export function selectHighestPrioritySourcePerDay<T extends SourceTimedRow>(
  rows: T[],
  sourcePriority: Map<string, number>,
  timeZone: string,
): Array<SelectedDayRows<T>> {
  const selected = new Map<string, SelectedDayRows<T>>();

  for (const row of rows) {
    const day = localDay(row.ts, timeZone);
    const priority = sourcePriority.get(row.source) ?? 0;
    const current = selected.get(day);
    if (!current || priority > current.priority || (priority === current.priority && row.source < current.source)) {
      selected.set(day, { day, source: row.source, priority, rows: [row] });
      continue;
    }
    if (priority === current.priority && row.source === current.source) {
      current.rows.push(row);
    }
  }

  return [...selected.values()].sort((a, b) => a.day.localeCompare(b.day));
}
