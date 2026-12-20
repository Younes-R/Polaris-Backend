export interface DateRangeInput {
  from?: string | Date | null;
  to?: string | Date | null;
}

export interface DateRangeFilter {
  gte?: Date;
  lte?: Date;
}

function parseBoundary(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Converts optional `from` / `to` boundaries into a Prisma-friendly
 * `{ gte, lte }` filter. Missing or invalid values are ignored.
 */
export function buildDateRangeFilter(range: DateRangeInput): DateRangeFilter {
  const filter: DateRangeFilter = {};
  const from = parseBoundary(range.from);
  const to = parseBoundary(range.to);

  if (from) {
    filter.gte = from;
  }

  if (to) {
    filter.lte = to;
  }

  return filter;
}

/**
 * Returns true when `date` falls within the inclusive `[from, to]` range.
 * Open-ended ranges are supported by omitting either boundary.
 */
export function isWithinDateRange(
  date: string | Date,
  range: DateRangeInput,
): boolean {
  const target = parseBoundary(date);

  if (!target) {
    return false;
  }

  const filter = buildDateRangeFilter(range);

  if (filter.gte && target.getTime() < filter.gte.getTime()) {
    return false;
  }

  if (filter.lte && target.getTime() > filter.lte.getTime()) {
    return false;
  }

  return true;
}

/**
 * Returns the start (00:00:00.000) or end (23:59:59.999) of the UTC day
 * containing `date`, or null when the input cannot be parsed.
 */
export function dayBoundary(
  date: string | Date,
  boundary: 'start' | 'end',
): Date | null {
  const parsed = parseBoundary(date);

  if (!parsed) {
    return null;
  }

  const result = new Date(parsed.getTime());

  if (boundary === 'start') {
    result.setUTCHours(0, 0, 0, 0);
  } else {
    result.setUTCHours(23, 59, 59, 999);
  }

  return result;
}
