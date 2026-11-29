import { OverviewPeriod } from '@merlebleu/shared';
import {
  addDays,
  daysBetween,
  getBucketCount,
  getBucketIndex,
  getBucketLabel,
  getLastMonths,
  getMonthBounds,
  getOverviewRange,
  getPreviousOverviewRange,
  getWeekdayIndex,
  getWeekStart,
} from './overview.period';

const month = (m: number, year = 2026) => ({
  period: OverviewPeriod.MONTH,
  year,
  month: m,
});

describe('getOverviewRange', () => {
  it('returns the month with an exclusive upper bound', () => {
    expect(getOverviewRange(month(11))).toEqual({
      from: '2026-11-01',
      to: '2026-12-01',
    });
  });

  it('rolls over to the next year for December', () => {
    expect(getOverviewRange(month(12))).toEqual({
      from: '2026-12-01',
      to: '2027-01-01',
    });
  });

  it('returns the three months of a quarter', () => {
    expect(
      getOverviewRange({
        period: OverviewPeriod.QUARTER,
        year: 2026,
        quarter: 4,
      }),
    ).toEqual({ from: '2026-10-01', to: '2027-01-01' });
  });

  it('returns the whole year', () => {
    expect(
      getOverviewRange({ period: OverviewPeriod.YEAR, year: 2026 }),
    ).toEqual({ from: '2026-01-01', to: '2027-01-01' });
  });
});

describe('getPreviousOverviewRange', () => {
  it('goes back to the previous month, across a year', () => {
    expect(getPreviousOverviewRange(month(1))).toEqual({
      from: '2025-12-01',
      to: '2026-01-01',
    });
  });

  it('goes back to the previous quarter', () => {
    expect(
      getPreviousOverviewRange({
        period: OverviewPeriod.QUARTER,
        year: 2026,
        quarter: 1,
      }),
    ).toEqual({ from: '2025-10-01', to: '2026-01-01' });
  });

  it('goes back to the previous year', () => {
    expect(
      getPreviousOverviewRange({ period: OverviewPeriod.YEAR, year: 2026 }),
    ).toEqual({ from: '2025-01-01', to: '2026-01-01' });
  });
});

describe('date helpers', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts the days between two dates', () => {
    expect(daysBetween('2026-10-14', '2026-11-28')).toBe(45);
    expect(daysBetween('2026-11-28', '2026-11-28')).toBe(0);
  });

  it('finds the Monday of a week and the weekday index', () => {
    // 2026-11-28 is a Saturday
    expect(getWeekStart('2026-11-28')).toBe('2026-11-23');
    expect(getWeekdayIndex('2026-11-28')).toBe(5);
    expect(getWeekdayIndex('2026-11-29')).toBe(6);
    expect(getWeekdayIndex('2026-11-23')).toBe(0);
  });
});

describe('buckets', () => {
  const novemberRange = { from: '2026-11-01', to: '2026-12-01' };
  const yearRange = { from: '2026-01-01', to: '2027-01-01' };

  it('indexes a date per day or per month', () => {
    expect(getBucketIndex('2026-11-05', novemberRange, 'DAY')).toBe(4);
    expect(getBucketIndex('2026-03-20', yearRange, 'MONTH')).toBe(2);
  });

  it('counts the buckets of a range', () => {
    expect(getBucketCount(novemberRange, 'DAY')).toBe(30);
    expect(getBucketCount(yearRange, 'MONTH')).toBe(12);
  });

  it('labels a bucket with the day or the month', () => {
    expect(getBucketLabel(novemberRange, 6, 'DAY')).toBe('7');
    expect(getBucketLabel(yearRange, 10, 'MONTH')).toBe('2026-11');
  });
});

describe('getLastMonths', () => {
  it('returns the 12 months ending with the month of the range', () => {
    const months = getLastMonths(
      { from: '2026-11-01', to: '2026-12-01' },
      '2026-11-28',
    );
    expect(months.length).toBe(12);
    expect(months[0]).toBe('2025-12');
    expect(months[11]).toBe('2026-11');
  });

  it('does not go past the current month for a year in progress', () => {
    const months = getLastMonths(
      { from: '2026-01-01', to: '2027-01-01' },
      '2026-11-28',
    );
    expect(months[11]).toBe('2026-11');
  });

  it('ends with the last month of a past year', () => {
    const months = getLastMonths(
      { from: '2025-01-01', to: '2026-01-01' },
      '2026-11-28',
    );
    expect(months[0]).toBe('2025-01');
    expect(months[11]).toBe('2025-12');
  });

  it('gives the bounds of a month', () => {
    expect(getMonthBounds('2026-12')).toEqual({
      from: '2026-12-01',
      to: '2027-01-01',
    });
  });
});
