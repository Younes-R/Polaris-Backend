export interface PaginationQuery {
  page?: number | string;
  limit?: number | string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  take: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

function toPositiveInteger(
  value: number | string | undefined | null,
  fallback: number,
): number {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const parsed = typeof value === 'string' ? Number(value) : value;

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.floor(parsed);
}

/**
 * Normalizes raw pagination query values into safe Prisma `skip` / `take`
 * values. Invalid, missing or out-of-range values fall back to sensible
 * defaults so controllers never receive negative offsets or huge limits.
 */
export function normalizePagination(
  query: PaginationQuery = {},
  defaultLimit: number = DEFAULT_LIMIT,
  maxLimit: number = MAX_LIMIT,
): PaginationParams {
  const page = toPositiveInteger(query.page, DEFAULT_PAGE);
  const limit = Math.min(
    toPositiveInteger(query.limit, defaultLimit),
    maxLimit,
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
  };
}

/**
 * Wraps a page of records and the total record count in a consistent
 * `{ data, meta }` envelope.
 */
export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  pagination: Pick<PaginationParams, 'page' | 'limit'>,
): PaginatedResult<T> {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.trunc(total)) : 0;
  const totalPages = Math.ceil(safeTotal / pagination.limit);

  return {
    data,
    meta: {
      page: pagination.page,
      limit: pagination.limit,
      total: safeTotal,
      totalPages,
      hasNextPage: pagination.page < totalPages,
      hasPreviousPage: pagination.page > 1,
    },
  };
}
