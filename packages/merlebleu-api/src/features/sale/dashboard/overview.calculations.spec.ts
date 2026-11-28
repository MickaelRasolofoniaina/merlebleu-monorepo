import {
  buildAging,
  buildHeatmap,
  buildTrend,
  computeCoverageDays,
  getAgingBucket,
  getHeatmapSlot,
  groupDistribution,
  isStockAtRisk,
  splitTopItems,
} from './overview.calculations';

describe('computeCoverageDays', () => {
  it('divides the stock by the average daily consumption', () => {
    // 30 000 consumed in 30 days = 1 000 per day
    expect(computeCoverageDays(5000, 30000)).toBe(5);
  });

  it('is not computable without consumption (never 0 days)', () => {
    expect(computeCoverageDays(5000, 0)).toBeNull();
  });

  it('is 0 days for a negative stock', () => {
    expect(computeCoverageDays(-100, 3000)).toBe(0);
  });
});

describe('isStockAtRisk', () => {
  it('flags a negative stock even without consumption', () => {
    expect(isStockAtRisk(-120, null)).toBe(true);
  });

  it('flags a coverage under 7 days only', () => {
    expect(isStockAtRisk(10, 6.9)).toBe(true);
    expect(isStockAtRisk(10, 7)).toBe(false);
  });

  it('does not flag an ingredient that was never consumed', () => {
    expect(isStockAtRisk(10, null)).toBe(false);
  });
});

describe('buildTrend', () => {
  it('aligns the previous period on the same days and leaves day 31 empty', () => {
    const points = buildTrend(
      {
        range: { from: '2026-12-01', to: '2027-01-01' },
        rows: [{ date: '2026-12-02', amount: 100 }],
      },
      {
        range: { from: '2026-11-01', to: '2026-12-01' },
        rows: [{ date: '2026-11-02', amount: 60 }],
      },
      'DAY',
    );

    expect(points.length).toBe(31);
    expect(points[1]).toEqual({ label: '2', current: 100, previous: 60 });
    expect(points[30].previous).toBeNull();
  });

  it('works per month for a quarter', () => {
    const points = buildTrend(
      {
        range: { from: '2026-10-01', to: '2027-01-01' },
        rows: [
          { date: '2026-10-15', amount: 10 },
          { date: '2026-12-01', amount: 30 },
        ],
      },
      { range: { from: '2026-07-01', to: '2026-10-01' }, rows: [] },
      'MONTH',
    );

    expect(points.map((p) => p.label)).toEqual([
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(points.map((p) => p.current)).toEqual([10, 0, 30]);
  });
});

describe('heatmap', () => {
  it('maps a start time to a 2 hour slot, clamped at both ends', () => {
    expect(getHeatmapSlot('07:30:00')).toBe(0);
    expect(getHeatmapSlot('08:00')).toBe(0);
    expect(getHeatmapSlot('10:15:00')).toBe(1);
    expect(getHeatmapSlot('13:59:00')).toBe(2);
    expect(getHeatmapSlot('15:00:00')).toBe(3);
    expect(getHeatmapSlot('18:30:00')).toBe(4);
  });

  it('counts the deliveries per weekday (Monday first) and slot', () => {
    const heatmap = buildHeatmap([
      { date: '2026-11-28', startTime: '10:00:00', count: 2 },
      { date: '2026-11-28', startTime: '11:30:00', count: 3 },
      { date: '2026-11-23', startTime: '16:00:00', count: 1 },
    ]);

    expect(heatmap.length).toBe(7);
    expect(heatmap[5][1]).toBe(5);
    expect(heatmap[0][4]).toBe(1);
  });
});

describe('splitTopItems', () => {
  const items = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((label, i) => ({
    label,
    quantity: 1,
    amount: (7 - i) * 100,
  }));

  it('keeps the five best items by amount and sums the rest', () => {
    const { topItems, otherItems } = splitTopItems(items);

    expect(topItems.map((item) => item.label)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
    expect(otherItems).toEqual({ quantity: 2, amount: 300 });
  });

  it('returns no other items when there are few', () => {
    expect(splitTopItems(items.slice(0, 2)).otherItems).toEqual({
      quantity: 0,
      amount: 0,
    });
  });
});

describe('groupDistribution', () => {
  it('groups the smallest slices in Autres', () => {
    const points = Array.from({ length: 8 }, (_, i) => ({
      label: `L${i}`,
      count: 10 - i,
    }));
    const grouped = groupDistribution(points, 6);

    expect(grouped.length).toBe(6);
    expect(grouped[5]).toEqual({ label: 'Autres', count: 5 + 4 + 3 });
  });
});

describe('aging', () => {
  it('puts a delivery in the right bucket', () => {
    expect(getAgingBucket(1)).toBe('WEEK');
    expect(getAgingBucket(7)).toBe('WEEK');
    expect(getAgingBucket(8)).toBe('MONTH');
    expect(getAgingBucket(30)).toBe('MONTH');
    expect(getAgingBucket(31)).toBe('OLDER');
  });

  it('always returns the three buckets, in order', () => {
    expect(buildAging([])).toEqual([
      { bucket: 'WEEK', ordersCount: 0, amount: 0 },
      { bucket: 'MONTH', ordersCount: 0, amount: 0 },
      { bucket: 'OLDER', ordersCount: 0, amount: 0 },
    ]);
  });

  it('sums the balances per bucket', () => {
    const aging = buildAging([
      { daysSinceDelivery: 3, balanceAmount: 100 },
      { daysSinceDelivery: 5, balanceAmount: 50 },
      { daysSinceDelivery: 45, balanceAmount: 180 },
    ]);

    expect(aging[0]).toEqual({ bucket: 'WEEK', ordersCount: 2, amount: 150 });
    expect(aging[1].ordersCount).toBe(0);
    expect(aging[2]).toEqual({ bucket: 'OLDER', ordersCount: 1, amount: 180 });
  });
});
