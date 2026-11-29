import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  OverviewExpenseKind,
  OverviewExpenseLine,
  OverviewFinance,
  OverviewMonthPoint,
  OverviewUnpaidOrder,
} from '@merlebleu/shared';
import { formatDate } from '@shared/date/date.utils';
import { DateRange } from './dashboard.period';
import { buildAging } from './overview.calculations';
import { OverviewLedgerService } from './overview-ledger.service';
import { OverviewQueryDto } from './overview.dto';
import {
  daysBetween,
  getLastMonths,
  getMonthBounds,
  getOverviewRange,
} from './overview.period';

const OLDEST_UNPAID_SHOWN = 5;

@Injectable()
export class OverviewFinanceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ledger: OverviewLedgerService,
  ) {}

  async getFinance(
    query: OverviewQueryDto,
    today = formatDate(new Date()),
  ): Promise<OverviewFinance> {
    const range = getOverviewRange(query);
    const [months, expenses, unpaid] = await Promise.all([
      this.getMonths(range, today),
      this.getExpenses(range),
      this.getUnpaidOrders(today),
    ]);

    return {
      months,
      expenses: expenses.lines,
      fixedAmount: expenses.fixedAmount,
      variableAmount: expenses.variableAmount,
      aging: buildAging(unpaid),
      unpaidAmount: unpaid.reduce((sum, order) => sum + order.balanceAmount, 0),
      unpaidOrdersCount: unpaid.length,
      unpaidOrders: unpaid.slice(0, OLDEST_UNPAID_SHOWN),
    };
  }

  /**
   * Orders that are not cancelled, whose delivery date has passed and that still have a
   * balance to collect, the oldest first. A balance on an order to come is normal, not unpaid.
   */
  async getUnpaidOrders(today: string): Promise<OverviewUnpaidOrder[]> {
    const rows = await this.dataSource.query<
      {
        id: string;
        customerName: string;
        deliveryDate: string;
        balanceAmount: number;
      }[]
    >(
      `SELECT id, "customerName", "deliveryDate"::text AS "deliveryDate", "balanceAmount"
       FROM orders
       WHERE "orderStatus" <> 'CANCELLED' AND "balanceAmount" > 0 AND "deliveryDate" < $1
       ORDER BY "deliveryDate" ASC, "customerName" ASC`,
      [today],
    );

    return rows.map((row) => ({
      id: row.id,
      customerName: row.customerName,
      deliveryDate: row.deliveryDate,
      daysSinceDelivery: daysBetween(row.deliveryDate, today),
      balanceAmount: Number(row.balanceAmount),
    }));
  }

  /** Unpaid fixed charges due up to today (same rule as the "Aujourd'hui" page). */
  async getUnpaidFixedExpenses(
    today: string,
  ): Promise<{ label: string; amount: number }[]> {
    const rows = await this.dataSource.query<
      { label: string; amount: number }[]
    >(
      `SELECT label, amount FROM expenses
       WHERE nature = 'FIXED' AND paid = false AND date <= $1
       ORDER BY date ASC, label ASC`,
      [today],
    );
    return rows.map((row) => ({
      label: row.label,
      amount: Number(row.amount),
    }));
  }

  private async getMonths(
    range: DateRange,
    today: string,
  ): Promise<OverviewMonthPoint[]> {
    const months = getLastMonths(range, today);
    const window: DateRange = {
      from: getMonthBounds(months[0]).from,
      to: getMonthBounds(months[months.length - 1]).to,
    };

    const [billedRows, ledger] = await Promise.all([
      this.dataSource.query<{ month: string; billed: string }[]>(
        `SELECT substr("deliveryDate"::text, 1, 7) AS month, COALESCE(SUM("totalAmount"), 0) AS billed
         FROM orders
         WHERE "orderStatus" = 'DELIVERED' AND "deliveryDate" >= $1 AND "deliveryDate" < $2
         GROUP BY 1`,
        [window.from, window.to],
      ),
      this.ledger.getTotalsByMonth(window),
    ]);
    const billedByMonth = new Map(
      billedRows.map((row) => [row.month, Number(row.billed)]),
    );

    return months.map((month) => {
      const totals = ledger.get(month) ?? { cashed: 0, spent: 0 };
      return {
        month,
        billed: billedByMonth.get(month) ?? 0,
        cashed: totals.cashed,
        spent: totals.spent,
        result: totals.cashed - totals.spent,
      };
    });
  }

  // same population as the ledger: variable expenses, and fixed ones once paid
  private async getExpenses(range: DateRange): Promise<{
    lines: OverviewExpenseLine[];
    fixedAmount: number;
    variableAmount: number;
  }> {
    const rows = await this.dataSource.query<
      {
        nature: 'FIXED' | 'VARIABLE';
        label: string | null;
        amount: number;
        categoryLabel: string | null;
        section: 'CURRENT' | 'OTHER' | null;
        ingredientId: string | null;
      }[]
    >(
      `SELECT e.nature, e.label, e.amount, c.label AS "categoryLabel", c.section, e."ingredientId"
       FROM expenses e
       LEFT JOIN expense_categories c ON c.id = e."categoryId"
       WHERE (e.nature = 'VARIABLE' OR e.paid = true) AND e.date >= $1 AND e.date < $2`,
      [range.from, range.to],
    );

    const totals = new Map<string, OverviewExpenseLine>();
    let fixedAmount = 0;
    let variableAmount = 0;

    for (const row of rows) {
      const amount = Number(row.amount);
      let kind: OverviewExpenseKind;
      let label: string;
      if (row.nature === 'FIXED') {
        kind = 'FIXED';
        label = row.label ?? '';
        fixedAmount += amount;
      } else {
        variableAmount += amount;
        if (row.ingredientId) {
          kind = 'INGREDIENT';
          label = 'Ingrédients';
        } else {
          kind = row.section ?? 'OTHER';
          label = row.categoryLabel ?? '';
        }
      }

      const key = `${kind}|${label}`;
      const line = totals.get(key) ?? { label, kind, amount: 0 };
      line.amount += amount;
      totals.set(key, line);
    }

    return {
      lines: [...totals.values()].sort((a, b) => b.amount - a.amount),
      fixedAmount,
      variableAmount,
    };
  }
}
