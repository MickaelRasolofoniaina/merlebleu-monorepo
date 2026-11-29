import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MOVEMENTS_SINCE_CTE } from '../../treasury/treasury.sql';
import { DateRange } from './dashboard.period';

export interface LedgerTotals {
  /** Deposits and balances received, minus refunds. */
  cashed: number;
  /** Expenses paid (variable ones, and fixed ones once paid). */
  spent: number;
}

/**
 * Money in and out, read from the treasury ledger so that the figures are the ones of the
 * "Recettes" page: a refund is deducted from the cashed amount, transfers and opening
 * balances are ignored.
 */
@Injectable()
export class OverviewLedgerService {
  constructor(private readonly dataSource: DataSource) {}

  /** Cashed and spent amounts of each month (YYYY-MM) of the range. */
  async getTotalsByMonth(range: DateRange): Promise<Map<string, LedgerTotals>> {
    const rows = await this.dataSource.query<
      { month: string; cashed: string; spent: string }[]
    >(
      `${MOVEMENTS_SINCE_CTE}
       SELECT substr(date, 1, 7) AS month,
         COALESCE(SUM(CASE WHEN type IN ('DEPOSIT','BALANCE','REFUND') THEN amount ELSE 0 END), 0) AS cashed,
         COALESCE(SUM(CASE WHEN type IN ('EXPENSE','FIXED_EXPENSE') THEN -amount ELSE 0 END), 0) AS spent
       FROM f
       WHERE date < $2 AND type IN ('DEPOSIT','BALANCE','REFUND','EXPENSE','FIXED_EXPENSE')
       GROUP BY 1`,
      [range.from, range.to],
    );

    return new Map(
      rows.map((row) => [
        row.month,
        { cashed: Number(row.cashed), spent: Number(row.spent) },
      ]),
    );
  }

  async getTotals(range: DateRange): Promise<LedgerTotals> {
    const byMonth = await this.getTotalsByMonth(range);
    let cashed = 0;
    let spent = 0;
    for (const totals of byMonth.values()) {
      cashed += totals.cashed;
      spent += totals.spent;
    }
    return { cashed, spent };
  }
}
