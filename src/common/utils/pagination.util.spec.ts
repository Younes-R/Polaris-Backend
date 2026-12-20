import {
  buildPaginatedResult,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  normalizePagination,
} from './pagination.util';

describe('normalizePagination', () => {
  it('uses defaults when query values are missing', () => {
    expect(normalizePagination()).toEqual({
      page: DEFAULT_PAGE,
      limit: DEFAULT_LIMIT,
      skip: 0,
      take: DEFAULT_LIMIT,
    });
  });

  it('parses numeric strings and computes skip', () => {
    expect(normalizePagination({ page: '3', limit: '10' })).toEqual({
      page: 3,
      limit: 10,
      skip: 20,
      take: 10,
    });
  });

  it('falls back for invalid values and caps the limit', () => {
    expect(normalizePagination({ page: '-2', limit: 1000 })).toEqual({
      page: DEFAULT_PAGE,
      limit: MAX_LIMIT,
      skip: 0,
      take: MAX_LIMIT,
    });
  });
});

describe('buildPaginatedResult', () => {
  it('computes metadata for a middle page', () => {
    expect(
      buildPaginatedResult(['a', 'b'], 45, { page: 2, limit: 20 }),
    ).toEqual({
      data: ['a', 'b'],
      meta: {
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      },
    });
  });

  it('handles empty results safely', () => {
    expect(buildPaginatedResult([], 0, { page: 1, limit: 20 })).toEqual({
      data: [],
      meta: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });
});
