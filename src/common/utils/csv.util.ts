export type CsvValue = string | number | boolean | Date | null | undefined;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => CsvValue;
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const NEEDS_QUOTING = /[",\r\n]/;

function formatValue(value: CsvValue): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  // Neutralize spreadsheet formula injection for free-text cells.
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function escapeCell(value: CsvValue): string {
  const formatted = formatValue(value);

  if (NEEDS_QUOTING.test(formatted)) {
    return `"${formatted.replace(/"/g, '""')}"`;
  }

  return formatted;
}

/**
 * Serializes rows into RFC 4180-compatible CSV using the given column
 * definitions. Header cells are always emitted, even for an empty data set.
 * Dates are exported as ISO-8601 strings and string values that start with a
 * spreadsheet formula character are prefixed with a single quote.
 */
export function toCsv<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
): string {
  const header = columns.map((column) => escapeCell(column.header)).join(',');
  const lines = rows.map((row) =>
    columns.map((column) => escapeCell(column.value(row))).join(','),
  );

  return [header, ...lines].join('\r\n');
}
