import {
  DashboardDistributionPoint,
  OVERVIEW_HEATMAP_SLOTS,
  OVERVIEW_STOCK_RISK_DAYS,
  OverviewAgingBucket,
  OverviewAgingLine,
  OverviewItemLine,
  OverviewTrendGranularity,
  OverviewTrendPoint,
} from '@merlebleu/shared';
import { DateRange } from './dashboard.period';
import {
  getBucketCount,
  getBucketIndex,
  getBucketLabel,
  getWeekdayIndex,
} from './overview.period';

export interface DatedAmount {
  /** YYYY-MM-DD */
  date: string;
  amount: number;
}

/**
 * Days the stock lasts at the average consumption of the last `windowDays` days.
 * Null when nothing was consumed: the coverage cannot be computed, which is not 0 days.
 */
export function computeCoverageDays(
  stock: number,
  consumedInWindow: number,
  windowDays = 30,
): number | null {
  if (consumedInWindow <= 0) {
    return null;
  }
  return Math.max(stock, 0) / (consumedInWindow / windowDays);
}

export function isStockAtRisk(
  stock: number,
  coverageDays: number | null,
): boolean {
  return (
    stock < 0 ||
    (coverageDays !== null && coverageDays < OVERVIEW_STOCK_RISK_DAYS)
  );
}

/** Aligns the amounts of the period and of the previous period on the same buckets. */
export function buildTrend(
  current: { range: DateRange; rows: DatedAmount[] },
  previous: { range: DateRange; rows: DatedAmount[] },
  granularity: OverviewTrendGranularity,
): OverviewTrendPoint[] {
  const fill = (range: DateRange, rows: DatedAmount[]): number[] => {
    const values = new Array<number>(getBucketCount(range, granularity)).fill(
      0,
    );
    for (const row of rows) {
      const index = getBucketIndex(row.date, range, granularity);
      if (index >= 0 && index < values.length) {
        values[index] += row.amount;
      }
    }
    return values;
  };

  const currentValues = fill(current.range, current.rows);
  const previousValues = fill(previous.range, previous.rows);

  return currentValues.map((value, index) => ({
    label: getBucketLabel(current.range, index, granularity),
    current: value,
    previous: index < previousValues.length ? previousValues[index] : null,
  }));
}

/** Slot of a delivery start time (HH:mm or HH:mm:ss): before 10h is the first slot, 16h and after the last. */
export function getHeatmapSlot(startTime: string): number {
  const hour = Number(startTime.slice(0, 2));
  return Math.min(
    OVERVIEW_HEATMAP_SLOTS.length - 1,
    Math.max(0, Math.floor((hour - 8) / 2)),
  );
}

/** Deliveries per day of the week (Monday first) and per slot. */
export function buildHeatmap(
  rows: { date: string; startTime: string; count: number }[],
): number[][] {
  const heatmap = Array.from({ length: 7 }, () =>
    new Array<number>(OVERVIEW_HEATMAP_SLOTS.length).fill(0),
  );
  for (const row of rows) {
    heatmap[getWeekdayIndex(row.date)][getHeatmapSlot(row.startTime)] +=
      row.count;
  }
  return heatmap;
}

/** Keeps the best items and sums the others. */
export function splitTopItems(
  items: OverviewItemLine[],
  max = 5,
): {
  topItems: OverviewItemLine[];
  otherItems: { quantity: number; amount: number };
} {
  const sorted = [...items].sort(
    (a, b) => b.amount - a.amount || b.quantity - a.quantity,
  );
  const others = sorted.slice(max);
  return {
    topItems: sorted.slice(0, max),
    otherItems: {
      quantity: others.reduce((sum, item) => sum + item.quantity, 0),
      amount: others.reduce((sum, item) => sum + item.amount, 0),
    },
  };
}

/** Keeps the biggest slices and groups the others in "Autres". */
export function groupDistribution(
  points: DashboardDistributionPoint[],
  max = 6,
): DashboardDistributionPoint[] {
  const sorted = [...points].sort((a, b) => b.count - a.count);
  if (sorted.length <= max) {
    return sorted;
  }
  const others = sorted.slice(max - 1);
  return [
    ...sorted.slice(0, max - 1),
    { label: 'Autres', count: others.reduce((sum, p) => sum + p.count, 0) },
  ];
}

export function getAgingBucket(daysSinceDelivery: number): OverviewAgingBucket {
  if (daysSinceDelivery <= 7) {
    return 'WEEK';
  }
  return daysSinceDelivery <= 30 ? 'MONTH' : 'OLDER';
}

/** Always returns the three buckets, in order, even when empty. */
export function buildAging(
  orders: { daysSinceDelivery: number; balanceAmount: number }[],
): OverviewAgingLine[] {
  const lines: OverviewAgingLine[] = (
    ['WEEK', 'MONTH', 'OLDER'] as OverviewAgingBucket[]
  ).map((bucket) => ({ bucket, ordersCount: 0, amount: 0 }));

  for (const order of orders) {
    const line = lines.find(
      (candidate) =>
        candidate.bucket === getAgingBucket(order.daysSinceDelivery),
    );
    if (line) {
      line.ordersCount++;
      line.amount += order.balanceAmount;
    }
  }
  return lines;
}
