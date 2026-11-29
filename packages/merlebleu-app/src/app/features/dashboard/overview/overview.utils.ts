import { formatUnitPrice } from '@shared/utils/number';
import {
  OVERVIEW_STOCK_RISK_DAYS,
  OverviewComparison,
  OverviewIngredientLine,
  OverviewPeriod,
  OverviewQueryDto,
} from '@merlebleu/shared';

/** The period shown by the page: a month, a quarter or a year, anchored on a month. */
export interface OverviewSelection {
  period: OverviewPeriod;
  year: number;
  /** 1 to 12, the month the period starts with. */
  month: number;
}

const MONTHS_PER_PERIOD: Record<OverviewPeriod, number> = {
  [OverviewPeriod.MONTH]: 1,
  [OverviewPeriod.QUARTER]: 3,
  [OverviewPeriod.YEAR]: 12,
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The selection of the period that contains `date`. */
export function getSelectionFor(period: OverviewPeriod, date: Date): OverviewSelection {
  const month = date.getMonth() + 1;
  const startMonth =
    period === OverviewPeriod.MONTH
      ? month
      : period === OverviewPeriod.QUARTER
        ? Math.floor((month - 1) / 3) * 3 + 1
        : 1;
  return { period, year: date.getFullYear(), month: startMonth };
}

/** Moves a selection to the previous (-1) or next (+1) period. */
export function shiftSelection(selection: OverviewSelection, direction: -1 | 1): OverviewSelection {
  const index =
    selection.year * 12 +
    (selection.month - 1) +
    direction * MONTHS_PER_PERIOD[selection.period];
  return {
    period: selection.period,
    year: Math.floor(index / 12),
    month: (index % 12) + 1,
  };
}

/** The period right after the current one is in the future: there is nothing to show. */
export function isFutureSelection(selection: OverviewSelection, today: Date): boolean {
  const startIndex = selection.year * 12 + selection.month - 1;
  return startIndex > today.getFullYear() * 12 + today.getMonth();
}

export function toOverviewQuery(selection: OverviewSelection): OverviewQueryDto {
  switch (selection.period) {
    case OverviewPeriod.MONTH:
      return { period: selection.period, year: selection.year, month: selection.month };
    case OverviewPeriod.QUARTER:
      return {
        period: selection.period,
        year: selection.year,
        quarter: Math.floor((selection.month - 1) / 3) + 1,
      };
    case OverviewPeriod.YEAR:
      return { period: selection.period, year: selection.year };
  }
}

export function getPeriodLabel(selection: OverviewSelection): string {
  switch (selection.period) {
    case OverviewPeriod.MONTH:
      return capitalize(
        new Date(selection.year, selection.month - 1, 1).toLocaleDateString('fr-FR', {
          month: 'long',
          year: 'numeric',
        }),
      );
    case OverviewPeriod.QUARTER:
      return `T${Math.floor((selection.month - 1) / 3) + 1} ${selection.year}`;
    case OverviewPeriod.YEAR:
      return String(selection.year);
  }
}

/** Label of the period the figures are compared with ("octobre 2026", "T3 2026", "2025"). */
export function getPreviousPeriodLabel(selection: OverviewSelection): string {
  const label = getPeriodLabel(shiftSelection(selection, -1));
  return selection.period === OverviewPeriod.MONTH ? label.toLowerCase() : label;
}

export interface Delta {
  /** Signed percentage. */
  percent: number;
  text: string;
  up: boolean;
}

/**
 * Evolution of a figure compared with the previous period. Null when it cannot be
 * computed (a previous period at 0): the page then shows a dash, never NaN or infinity.
 */
export function getDelta(comparison: OverviewComparison | null | undefined): Delta | null {
  if (!comparison || comparison.previous === 0) {
    return null;
  }
  const percent = ((comparison.current - comparison.previous) / Math.abs(comparison.previous)) * 100;
  const rounded = Math.round(percent * 10) / 10;
  const text = `${rounded >= 0 ? '+' : '−'}${Math.abs(rounded).toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} %`;
  return { percent: rounded, text, up: rounded >= 0 };
}

/** Average basket: billed amount divided by the delivered orders, null without order. */
export function getBasket(billed: number, orders: number): number | null {
  return orders > 0 ? billed / orders : null;
}

/** Share of `part` in `total` as a 0-100 value (0 when the total is 0). */
export function percentOf(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0;
}

export type CoverageStatus = 'OUT' | 'RISK' | 'OK' | 'UNKNOWN';

export function getCoverageStatus(line: Pick<OverviewIngredientLine, 'stock' | 'coverageDays'>): CoverageStatus {
  if (line.stock < 0) {
    return 'OUT';
  }
  if (line.coverageDays === null) {
    return 'UNKNOWN';
  }
  return line.coverageDays < OVERVIEW_STOCK_RISK_DAYS ? 'RISK' : 'OK';
}

const AMOUNT_UNIT = 'Ar';

/** "18 450 000 Ar" */
export function formatAmount(value: number): string {
  return `${formatUnitPrice(value)} ${AMOUNT_UNIT}`;
}

/** "18,5 M" or "20 k" for the axis of a chart: the unit follows the scale of the value. */
export function formatCompactAmount(value: number): string {
  const abs = Math.abs(value);
  const options = { maximumFractionDigits: 1 };
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('fr-FR', options)} M`;
  }
  if (abs >= 1_000) {
    return `${(value / 1_000).toLocaleString('fr-FR', options)} k`;
  }
  return String(Math.round(value));
}

/** Label of a bucket of a trend chart: the day of the month, or a YYYY-MM month ("oct. 2026"). */
export function formatTrendLabel(label: string): string {
  if (/^\d{4}-\d{2}$/.test(label)) {
    return new Date(Number(label.slice(0, 4)), Number(label.slice(5, 7)) - 1, 1).toLocaleDateString(
      'fr-FR',
      { month: 'short', year: '2-digit' },
    );
  }
  return label;
}

/** "samedi 28 novembre" from a YYYY-MM-DD date. */
export function formatLongDay(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/** "12 janv." from a YYYY-MM-DD date. */
export function formatShortDay(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
