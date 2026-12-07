// Pure date helpers for the calendar view. No DOM or framework code, so they
// are safe to import from the server and are unit-tested.

/** Parse "YYYY-MM" into its parts (`monthIndex` is 0-11). */
export function parseMonth(month: string): { year: number; monthIndex: number } {
  const [year, m] = month.split("-").map(Number);
  return { year, monthIndex: m - 1 };
}

/** The YYYY-MM month of a YYYY-MM-DD date. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Add `delta` months to a YYYY-MM string. */
export function addMonths(month: string, delta: number): string {
  const { year, monthIndex } = parseMonth(month);
  const d = new Date(Date.UTC(year, monthIndex + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The next calendar date (YYYY-MM-DD). */
export function dayAfter(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Monday-first weekday index (0 = Monday … 6 = Sunday) of a YYYY-MM-DD date. */
export function weekdayIndex(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

/**
 * The grid cells for a month, Monday-first: leading `null`s to line the first
 * day up, then the month's dates as YYYY-MM-DD, padded to whole weeks.
 */
export function monthGrid(month: string): (string | null)[] {
  const { year, monthIndex } = parseMonth(month);
  const total = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const lead = weekdayIndex(`${month}-01`);
  const cells: (string | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let day = 1; day <= total; day++) {
    cells.push(`${month}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
