import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  DashboardDistributionPoint,
  OverviewBatchLine,
  OverviewIngredientLine,
  OverviewLoadDay,
  OverviewProduction,
} from '@merlebleu/shared';
import { formatDate } from '@shared/date/date.utils';
import { DateRange } from './dashboard.period';
import {
  computeCoverageDays,
  groupDistribution,
  isStockAtRisk,
} from './overview.calculations';
import { addDays, getOverviewRange } from './overview.period';
import { OverviewQueryDto } from './overview.dto';

const COVERAGE_WINDOW_DAYS = 30;
const LOAD_DAYS = 7;

@Injectable()
export class OverviewProductionService {
  constructor(private readonly dataSource: DataSource) {}

  async getProduction(
    query: OverviewQueryDto,
    today = formatDate(new Date()),
  ): Promise<OverviewProduction> {
    const range = getOverviewRange(query);
    const [batchRows, ingredients, load] = await Promise.all([
      this.getBatchRows(range),
      this.getIngredientLines(range, today),
      this.getLoad(today),
    ]);

    const others = batchRows.slice(5);

    return {
      totalBatches: batchRows.reduce((sum, row) => sum + row.batches, 0),
      batches: batchRows.slice(0, 5),
      otherBatches: {
        recipesCount: others.length,
        batches: others.reduce((sum, row) => sum + row.batches, 0),
      },
      ingredients,
      load: { days: load.days, shapes: load.shapes },
    };
  }

  /** Ingredients that run out soon (or already did), the most urgent first. */
  async getRiskIngredients(today: string): Promise<OverviewIngredientLine[]> {
    const lines = await this.getIngredientLines(
      { from: today, to: today },
      today,
    );
    return lines.filter((line) => isStockAtRisk(line.stock, line.coverageDays));
  }

  /** Cakes still to prepare over the next 7 days, from the orders still TODO. */
  async getLoad(today: string): Promise<{
    total: number;
    days: OverviewLoadDay[];
    shapes: DashboardDistributionPoint[];
  }> {
    const rows = await this.dataSource.query<
      { date: string; shape: string; count: string }[]
    >(
      `SELECT o."deliveryDate"::text AS date, oi.shape AS shape, COUNT(*) AS count
       FROM order_items oi
       JOIN orders o ON o.id = oi."orderId"
       WHERE o."orderStatus" = 'TODO' AND o."deliveryDate" >= $1 AND o."deliveryDate" < $2
       GROUP BY 1, 2`,
      [today, addDays(today, LOAD_DAYS)],
    );

    const countByDay = new Map<string, number>();
    const countByShape = new Map<string, number>();
    for (const row of rows) {
      const count = Number(row.count);
      countByDay.set(row.date, (countByDay.get(row.date) ?? 0) + count);
      countByShape.set(row.shape, (countByShape.get(row.shape) ?? 0) + count);
    }

    const days = Array.from({ length: LOAD_DAYS }, (_, index) => {
      const date = addDays(today, index);
      return { date, count: countByDay.get(date) ?? 0 };
    });

    return {
      total: days.reduce((sum, day) => sum + day.count, 0),
      days,
      shapes: groupDistribution(
        [...countByShape].map(([label, count]) => ({ label, count })),
      ),
    };
  }

  private async getBatchRows(range: DateRange): Promise<OverviewBatchLine[]> {
    const rows = await this.dataSource.query<
      { recipe: string; batches: string }[]
    >(
      `SELECT r.name AS recipe, SUM(p.quantity) AS batches
       FROM productions p JOIN recipes r ON r.id = p."recipeId"
       WHERE p."productionDate" >= $1 AND p."productionDate" < $2
       GROUP BY r.name
       ORDER BY batches DESC, r.name ASC`,
      [range.from, range.to],
    );
    return rows.map((row) => ({
      recipe: row.recipe,
      batches: Number(row.batches),
    }));
  }

  private async getIngredientLines(
    range: DateRange,
    today: string,
  ): Promise<OverviewIngredientLine[]> {
    const rows = await this.dataSource.query<
      {
        id: string;
        label: string;
        unit: string | null;
        stock: string;
        consumed: string;
        purchased: string;
        recent: string;
      }[]
    >(
      `SELECT i.id, i.label, u.label AS unit, i.stock AS stock,
         COALESCE((SELECT SUM(pc.quantity) FROM production_consumptions pc
           JOIN productions p ON p.id = pc."productionId"
           WHERE pc."ingredientId" = i.id
             AND p."productionDate" >= $1 AND p."productionDate" < $2), 0) AS consumed,
         COALESCE((SELECT SUM(s.quantity) FROM stock_entries s
           WHERE s."ingredientId" = i.id
             AND s."entryDate" >= $1 AND s."entryDate" < $2), 0) AS purchased,
         COALESCE((SELECT SUM(pc.quantity) FROM production_consumptions pc
           JOIN productions p ON p.id = pc."productionId"
           WHERE pc."ingredientId" = i.id
             AND p."productionDate" >= $3 AND p."productionDate" <= $4), 0) AS recent
       FROM ingredients i
       LEFT JOIN ingredient_units u ON u.id = i."unitId"
       ORDER BY i.label ASC`,
      [
        range.from,
        range.to,
        addDays(today, -(COVERAGE_WINDOW_DAYS - 1)),
        today,
      ],
    );

    const lines: OverviewIngredientLine[] = rows.map((row) => {
      const stock = Number(row.stock);
      return {
        id: row.id,
        label: row.label,
        unit: row.unit ?? '',
        consumed: Number(row.consumed),
        purchased: Number(row.purchased),
        stock,
        coverageDays: computeCoverageDays(
          stock,
          Number(row.recent),
          COVERAGE_WINDOW_DAYS,
        ),
      };
    });

    // out of stock first, then the shortest coverage; ingredients never consumed come last
    const urgency = (line: OverviewIngredientLine): number =>
      line.stock < 0 ? -1 : (line.coverageDays ?? Number.POSITIVE_INFINITY);
    return lines.sort(
      (a, b) => urgency(a) - urgency(b) || a.label.localeCompare(b.label, 'fr'),
    );
  }
}
