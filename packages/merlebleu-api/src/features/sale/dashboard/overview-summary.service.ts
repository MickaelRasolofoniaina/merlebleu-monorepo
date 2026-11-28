import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  OverviewComparison,
  OverviewSummary,
  OverviewTodoItem,
  UserRole,
} from '@merlebleu/shared';
import { formatDate } from '@shared/date/date.utils';
import { DateRange } from './dashboard.period';
import { buildTrend, DatedAmount } from './overview.calculations';
import { OverviewQueryDto } from './overview.dto';
import {
  getOverviewRange,
  getPreviousOverviewRange,
  getTrendGranularity,
} from './overview.period';
import { OverviewFinanceService } from './overview-finance.service';
import { OverviewLedgerService } from './overview-ledger.service';
import { OverviewProductionService } from './overview-production.service';

const OLD_UNPAID_DAYS = 30;
const STOCK_NAMES_SHOWN = 3;

interface OrderStats {
  billed: number;
  orders: number;
  facebook: number;
  days: DatedAmount[];
}

const compare = (current: number, previous: number): OverviewComparison => ({
  current,
  previous,
});

@Injectable()
export class OverviewSummaryService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ledger: OverviewLedgerService,
    private readonly finance: OverviewFinanceService,
    private readonly production: OverviewProductionService,
  ) {}

  /**
   * Summary of the period. Only an admin or a pastry chef gets the financial figures
   * (cashed, spent, result, balance due) and the "to do" alerts: for any other role they
   * are not even computed.
   */
  async getSummary(
    query: OverviewQueryDto,
    role: UserRole,
    today = formatDate(new Date()),
  ): Promise<OverviewSummary> {
    const range = getOverviewRange(query);
    const previousRange = getPreviousOverviewRange(query);
    const granularity = getTrendGranularity(query.period);
    const canSeeFinance =
      role === UserRole.ADMIN || role === UserRole.PASTRY_CHEF;

    const [current, previous, load] = await Promise.all([
      this.getOrderStats(range),
      this.getOrderStats(previousRange),
      this.production.getLoad(today),
    ]);

    const summary: OverviewSummary = {
      billed: compare(current.billed, previous.billed),
      deliveredOrders: compare(current.orders, previous.orders),
      facebookOrders: compare(current.facebook, previous.facebook),
      cashed: null,
      spent: null,
      result: null,
      balanceDue: null,
      cakesToPrepare: load.total,
      trend: {
        granularity,
        points: buildTrend(
          { range, rows: current.days },
          { range: previousRange, rows: previous.days },
          granularity,
        ),
      },
      todo: null,
    };

    if (!canSeeFinance) {
      return summary;
    }

    const [currentLedger, previousLedger, unpaid, fixedExpenses, risks] =
      await Promise.all([
        this.ledger.getTotals(range),
        this.ledger.getTotals(previousRange),
        this.finance.getUnpaidOrders(today),
        this.finance.getUnpaidFixedExpenses(today),
        this.production.getRiskIngredients(today),
      ]);

    summary.cashed = compare(currentLedger.cashed, previousLedger.cashed);
    summary.spent = compare(currentLedger.spent, previousLedger.spent);
    summary.result = compare(
      currentLedger.cashed - currentLedger.spent,
      previousLedger.cashed - previousLedger.spent,
    );
    summary.balanceDue = {
      amount: unpaid.reduce((sum, order) => sum + order.balanceAmount, 0),
      ordersCount: unpaid.length,
    };

    const oldUnpaid = unpaid.filter(
      (order) => order.daysSinceDelivery > OLD_UNPAID_DAYS,
    );
    const todo: OverviewTodoItem[] = [];
    if (risks.length > 0) {
      todo.push({
        kind: 'STOCK',
        count: risks.length,
        amount: null,
        labels: risks.slice(0, STOCK_NAMES_SHOWN).map((line) => line.label),
      });
    }
    if (oldUnpaid.length > 0) {
      todo.push({
        kind: 'UNPAID',
        count: oldUnpaid.length,
        amount: oldUnpaid.reduce((sum, order) => sum + order.balanceAmount, 0),
        labels: [],
      });
    }
    if (fixedExpenses.length > 0) {
      todo.push({
        kind: 'FIXED_EXPENSE',
        count: fixedExpenses.length,
        amount: fixedExpenses.reduce((sum, expense) => sum + expense.amount, 0),
        // the same charge can be due several months in a row: show each name once
        labels: [
          ...new Set(fixedExpenses.map((expense) => expense.label)),
        ].slice(0, STOCK_NAMES_SHOWN),
      });
    }
    if (load.total > 0) {
      const peak = load.days.reduce((best, day) =>
        day.count > best.count ? day : best,
      );
      todo.push({
        kind: 'PRODUCTION',
        count: load.total,
        amount: null,
        labels: [peak.date],
      });
    }
    summary.todo = todo;

    return summary;
  }

  private async getOrderStats(range: DateRange): Promise<OrderStats> {
    const params = [range.from, range.to];
    const [[totals], days] = await Promise.all([
      this.dataSource.query<
        { billed: string; orders: string; facebook: string }[]
      >(
        `SELECT COALESCE(SUM("totalAmount"), 0) AS billed, COUNT(*) AS orders,
           COUNT(*) FILTER (WHERE "isFromFacebook") AS facebook
         FROM orders
         WHERE "orderStatus" = 'DELIVERED' AND "deliveryDate" >= $1 AND "deliveryDate" < $2`,
        params,
      ),
      this.dataSource.query<{ date: string; amount: string }[]>(
        `SELECT "deliveryDate"::text AS date, COALESCE(SUM("totalAmount"), 0) AS amount
         FROM orders
         WHERE "orderStatus" = 'DELIVERED' AND "deliveryDate" >= $1 AND "deliveryDate" < $2
         GROUP BY 1`,
        params,
      ),
    ]);

    return {
      billed: Number(totals.billed),
      orders: Number(totals.orders),
      facebook: Number(totals.facebook),
      days: days.map((row) => ({ date: row.date, amount: Number(row.amount) })),
    };
  }
}
