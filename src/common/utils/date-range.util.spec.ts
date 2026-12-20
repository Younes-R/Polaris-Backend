import {
  buildDateRangeFilter,
  dayBoundary,
  isWithinDateRange,
} from './date-range.util';

describe('buildDateRangeFilter', () => {
  it('ignores missing and invalid boundaries', () => {
    expect(buildDateRangeFilter({})).toEqual({});
    expect(buildDateRangeFilter({ from: 'not-a-date', to: '' })).toEqual({});
  });

  it('parses valid boundaries into gte and lte', () => {
    const filter = buildDateRangeFilter({
      from: '2026-12-01T00:00:00.000Z',
      to: new Date('2026-12-31T23:59:59.999Z'),
    });

    expect(filter.gte?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(filter.lte?.toISOString()).toBe('2026-12-31T23:59:59.999Z');
  });
});

describe('isWithinDateRange', () => {
  const range = {
    from: '2026-12-01T00:00:00.000Z',
    to: '2026-12-07T23:59:59.999Z',
  };

  it('includes boundary values', () => {
    expect(isWithinDateRange('2026-12-01T00:00:00.000Z', range)).toBe(true);
    expect(isWithinDateRange('2026-12-07T23:59:59.999Z', range)).toBe(true);
  });

  it('excludes values outside the range and invalid dates', () => {
    expect(isWithinDateRange('2026-12-08T00:00:00.000Z', range)).toBe(false);
    expect(isWithinDateRange('not-a-date', range)).toBe(false);
  });
});

describe('dayBoundary', () => {
  it('returns the start and end of the UTC day', () => {
    const midday = '2026-12-07T12:34:56.789Z';

    expect(dayBoundary(midday, 'start')?.toISOString()).toBe(
      '2026-12-07T00:00:00.000Z',
    );
    expect(dayBoundary(midday, 'end')?.toISOString()).toBe(
      '2026-12-07T23:59:59.999Z',
    );
  });

  it('returns null for invalid input', () => {
    expect(dayBoundary('not-a-date', 'start')).toBeNull();
  });
});
