import {
  OverviewPeriod,
  OverviewQueryDto,
  OverviewTrendGranularity,
} from '@merlebleu/shared';
import { DateRange } from './dashboard.period';

// all the dates are plain YYYY-MM-DD strings (no timezone), `to` is exclusive

const pad = (value: number): string => String(value).padStart(2, '0');
const DAY_MS = 86_400_000;

const toUtc = (date: string): number =>
  Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
  );

const fromUtc = (time: number): string => {
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

/** Adds (or removes) days to a YYYY-MM-DD date. */
export const addDays = (date: string, days: number): string =>
  fromUtc(toUtc(date) + days * DAY_MS);

/** Number of days from `from` to `to` (negative when `to` is before). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

/** Absolute month number: the January of year 2026 is 2026 * 12. */
const monthIndexOf = (date: string): number =>
  Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

const monthStartOf = (monthIndex: number): string =>
  `${Math.floor(monthIndex / 12)}-${pad((monthIndex % 12) + 1)}-01`;

const monthKeyOf = (monthIndex: number): string =>
  monthStartOf(monthIndex).slice(0, 7);

function periodLength(period: OverviewPeriod): number {
  switch (period) {
    case OverviewPeriod.MONTH:
      return 1;
    case OverviewPeriod.QUARTER:
      return 3;
    case OverviewPeriod.YEAR:
      return 12;
  }
}

function periodStartMonth(query: OverviewQueryDto): number {
  switch (query.period) {
    case OverviewPeriod.MONTH:
      return query.year * 12 + (query.month ?? 1) - 1;
    case OverviewPeriod.QUARTER:
      return query.year * 12 + ((query.quarter ?? 1) - 1) * 3;
    case OverviewPeriod.YEAR:
      return query.year * 12;
  }
}

/** Range of the selected period. */
export function getOverviewRange(query: OverviewQueryDto): DateRange {
  const start = periodStartMonth(query);
  return {
    from: monthStartOf(start),
    to: monthStartOf(start + periodLength(query.period)),
  };
}

/** Range of the period right before the selected one (same length). */
export function getPreviousOverviewRange(query: OverviewQueryDto): DateRange {
  const length = periodLength(query.period);
  const start = periodStartMonth(query) - length;
  return { from: monthStartOf(start), to: monthStartOf(start + length) };
}

export const getTrendGranularity = (
  period: OverviewPeriod,
): OverviewTrendGranularity =>
  period === OverviewPeriod.MONTH ? 'DAY' : 'MONTH';

/** Position of a date inside a range, per day or per month (0 based). */
export function getBucketIndex(
  date: string,
  range: DateRange,
  granularity: OverviewTrendGranularity,
): number {
  return granularity === 'DAY'
    ? daysBetween(range.from, date)
    : monthIndexOf(date) - monthIndexOf(range.from);
}

/** Number of buckets of a range. */
export function getBucketCount(
  range: DateRange,
  granularity: OverviewTrendGranularity,
): number {
  return granularity === 'DAY'
    ? daysBetween(range.from, range.to)
    : monthIndexOf(range.to) - monthIndexOf(range.from);
}

/** Label of a bucket: the day of the month, or YYYY-MM. */
export function getBucketLabel(
  range: DateRange,
  index: number,
  granularity: OverviewTrendGranularity,
): string {
  return granularity === 'DAY'
    ? String(Number(addDays(range.from, index).slice(8, 10)))
    : monthKeyOf(monthIndexOf(range.from) + index);
}

/**
 * The `count` months ending with the last month of the range, without going past the
 * month of `today` (a year in progress does not show its future months). YYYY-MM.
 */
export function getLastMonths(
  range: DateRange,
  today: string,
  count = 12,
): string[] {
  const last = Math.min(monthIndexOf(range.to) - 1, monthIndexOf(today));
  return Array.from({ length: count }, (_, i) =>
    monthKeyOf(last - count + 1 + i),
  );
}

/** First day of a YYYY-MM month and of the month after it. */
export function getMonthBounds(month: string): DateRange {
  const index = monthIndexOf(`${month}-01`);
  return { from: monthStartOf(index), to: monthStartOf(index + 1) };
}

/** Monday of the week that contains the date. */
export function getWeekStart(date: string): string {
  const weekday = (new Date(toUtc(date)).getUTCDay() + 6) % 7;
  return addDays(date, -weekday);
}

/** 0 for Monday to 6 for Sunday. */
export const getWeekdayIndex = (date: string): number =>
  (new Date(toUtc(date)).getUTCDay() + 6) % 7;
