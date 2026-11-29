import {
  OverviewPeriod,
  overviewQuerySchema,
  UserRole,
} from '@merlebleu/shared';
import { OverviewFinanceService } from './overview-finance.service';
import { OverviewLedgerService } from './overview-ledger.service';
import { OverviewProductionService } from './overview-production.service';
import { OverviewSummaryService } from './overview-summary.service';

describe('overviewQuerySchema', () => {
  it('requires the month for a month view', () => {
    expect(
      overviewQuerySchema.safeParse({ period: 'MONTH', year: '2026' }).success,
    ).toBe(false);
  });

  it('requires the quarter for a quarter view', () => {
    expect(
      overviewQuerySchema.safeParse({ period: 'QUARTER', year: '2026' })
        .success,
    ).toBe(false);
  });

  it('coerces the numbers of a query string', () => {
    const result = overviewQuerySchema.parse({
      period: 'MONTH',
      year: '2026',
      month: '11',
    });
    expect(result).toEqual({
      period: OverviewPeriod.MONTH,
      year: 2026,
      month: 11,
    });
  });

  it('accepts a year view without month', () => {
    expect(
      overviewQuerySchema.safeParse({ period: 'YEAR', year: 2026 }).success,
    ).toBe(true);
  });

  it('rejects an invalid month', () => {
    expect(
      overviewQuerySchema.safeParse({ period: 'MONTH', year: 2026, month: 13 })
        .success,
    ).toBe(false);
  });
});

describe('OverviewSummaryService', () => {
  const query = {
    period: OverviewPeriod.MONTH,
    year: 2026,
    month: 11,
  } as const;

  const setup = () => {
    // current period first, then the previous one: [{ totals }, days]
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ billed: '1000', orders: '4', facebook: '2' }])
        .mockResolvedValueOnce([{ date: '2026-11-02', amount: '1000' }])
        .mockResolvedValueOnce([{ billed: '500', orders: '2', facebook: '0' }])
        .mockResolvedValueOnce([]),
    };
    const ledger = {
      getTotals: jest
        .fn()
        .mockResolvedValueOnce({ cashed: 900, spent: 300 })
        .mockResolvedValueOnce({ cashed: 400, spent: 100 }),
    };
    const finance = {
      getUnpaidOrders: jest.fn().mockResolvedValue([
        { id: 'a', daysSinceDelivery: 45, balanceAmount: 180 },
        { id: 'b', daysSinceDelivery: 3, balanceAmount: 70 },
      ]),
      getUnpaidFixedExpenses: jest
        .fn()
        .mockResolvedValue([{ label: 'Loyer', amount: 1200 }]),
    };
    const production = {
      getLoad: jest.fn().mockResolvedValue({
        total: 5,
        days: [
          { date: '2026-11-28', count: 1 },
          { date: '2026-11-29', count: 4 },
        ],
        shapes: [],
      }),
      getRiskIngredients: jest
        .fn()
        .mockResolvedValue([{ label: 'Œufs' }, { label: 'Farine' }]),
    };
    const service = new OverviewSummaryService(
      dataSource as never,
      ledger as unknown as OverviewLedgerService,
      finance as unknown as OverviewFinanceService,
      production as unknown as OverviewProductionService,
    );
    return { service, ledger, finance, production };
  };

  it('gives an admin the financial figures and the alerts', async () => {
    const { service } = setup();

    const summary = await service.getSummary(
      query,
      UserRole.ADMIN,
      '2026-11-28',
    );

    expect(summary.billed).toEqual({ current: 1000, previous: 500 });
    expect(summary.deliveredOrders).toEqual({ current: 4, previous: 2 });
    expect(summary.cashed).toEqual({ current: 900, previous: 400 });
    expect(summary.result).toEqual({ current: 600, previous: 300 });
    expect(summary.balanceDue).toEqual({ amount: 250, ordersCount: 2 });
    expect(summary.todo?.map((item) => item.kind)).toEqual([
      'STOCK',
      'UNPAID',
      'FIXED_EXPENSE',
      'PRODUCTION',
    ]);
    // only the order unpaid for more than 30 days is an alert
    expect(summary.todo?.find((item) => item.kind === 'UNPAID')).toEqual({
      kind: 'UNPAID',
      count: 1,
      amount: 180,
      labels: [],
    });
    // the production alert names the busiest day
    expect(
      summary.todo?.find((item) => item.kind === 'PRODUCTION')?.labels,
    ).toEqual(['2026-11-29']);
  });

  it('never computes the financial figures for a cashier', async () => {
    const { service, ledger, finance } = setup();

    const summary = await service.getSummary(
      query,
      UserRole.CASHIER,
      '2026-11-28',
    );

    expect(summary.billed.current).toBe(1000);
    expect(summary.cashed).toBeNull();
    expect(summary.spent).toBeNull();
    expect(summary.result).toBeNull();
    expect(summary.balanceDue).toBeNull();
    expect(summary.todo).toBeNull();
    expect(ledger.getTotals).not.toHaveBeenCalled();
    expect(finance.getUnpaidOrders).not.toHaveBeenCalled();
  });
});
