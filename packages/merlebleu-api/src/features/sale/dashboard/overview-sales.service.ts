import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  DashboardDistributionPoint,
  OverviewItemLine,
  OverviewSales,
  OverviewShopLine,
  OverviewWeekPoint,
} from '@merlebleu/shared';
import {
  buildHeatmap,
  groupDistribution,
  splitTopItems,
} from './overview.calculations';
import { OverviewQueryDto } from './overview.dto';
import { getOverviewRange, getWeekStart } from './overview.period';

/** Sales figures of the delivered orders of the period, by delivery date. */
@Injectable()
export class OverviewSalesService {
  constructor(private readonly dataSource: DataSource) {}

  async getSales(query: OverviewQueryDto): Promise<OverviewSales> {
    const range = getOverviewRange(query);
    const params = [range.from, range.to];

    const [totals, days, slots, items, shapes, sizes, shops] =
      await Promise.all([
        this.getTotals(params),
        this.getDailyAmounts(params),
        this.getDeliverySlots(params),
        this.getItems(params),
        this.getItemDistribution('shape', params),
        this.getItemDistribution('size', params),
        this.getShops(params),
      ]);

    return {
      billed: totals.billed,
      ordersCount: totals.orders,
      weeks: this.groupByWeek(days),
      heatmap: buildHeatmap(slots),
      ...splitTopItems(items),
      shapes: groupDistribution(shapes),
      sizes: groupDistribution(sizes),
      channels: {
        facebook: totals.facebook,
        direct: totals.orders - totals.facebook,
      },
      fulfilment: {
        pickup: totals.pickup,
        delivery: totals.orders - totals.pickup,
        deliveryFees: totals.deliveryFees,
      },
      shops,
    };
  }

  private async getTotals(params: string[]) {
    const [row] = await this.dataSource.query<
      {
        billed: string;
        orders: string;
        facebook: string;
        pickup: string;
        fees: string;
      }[]
    >(
      `SELECT COALESCE(SUM("totalAmount"), 0) AS billed,
         COUNT(*) AS orders,
         COUNT(*) FILTER (WHERE "isFromFacebook") AS facebook,
         COUNT(*) FILTER (WHERE COALESCE("deliveryAddress", '') = '') AS pickup,
         COALESCE(SUM("deliveryFee"), 0) AS fees
       FROM orders
       WHERE "orderStatus" = 'DELIVERED' AND "deliveryDate" >= $1 AND "deliveryDate" < $2`,
      params,
    );
    return {
      billed: Number(row.billed),
      orders: Number(row.orders),
      facebook: Number(row.facebook),
      pickup: Number(row.pickup),
      deliveryFees: Number(row.fees),
    };
  }

  private async getDailyAmounts(
    params: string[],
  ): Promise<{ date: string; amount: number }[]> {
    const rows = await this.dataSource.query<
      { date: string; amount: string }[]
    >(
      `SELECT "deliveryDate"::text AS date, COALESCE(SUM("totalAmount"), 0) AS amount
       FROM orders
       WHERE "orderStatus" = 'DELIVERED' AND "deliveryDate" >= $1 AND "deliveryDate" < $2
       GROUP BY 1`,
      params,
    );
    return rows.map((row) => ({ date: row.date, amount: Number(row.amount) }));
  }

  private groupByWeek(
    days: { date: string; amount: number }[],
  ): OverviewWeekPoint[] {
    const weeks = new Map<string, number>();
    for (const day of days) {
      const weekStart = getWeekStart(day.date);
      weeks.set(weekStart, (weeks.get(weekStart) ?? 0) + day.amount);
    }
    return [...weeks]
      .map(([weekStart, amount]) => ({ weekStart, amount }))
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  }

  private async getDeliverySlots(
    params: string[],
  ): Promise<{ date: string; startTime: string; count: number }[]> {
    const rows = await this.dataSource.query<
      { date: string; startTime: string; count: string }[]
    >(
      `SELECT "deliveryDate"::text AS date, "deliveryStartTime"::text AS "startTime", COUNT(*) AS count
       FROM orders
       WHERE "orderStatus" = 'DELIVERED' AND "deliveryDate" >= $1 AND "deliveryDate" < $2
       GROUP BY 1, 2`,
      params,
    );
    return rows.map((row) => ({
      date: row.date,
      startTime: row.startTime,
      count: Number(row.count),
    }));
  }

  private async getItems(params: string[]): Promise<OverviewItemLine[]> {
    const rows = await this.dataSource.query<
      { label: string; quantity: string; amount: string }[]
    >(
      `SELECT oi.type AS label, COUNT(*) AS quantity, COALESCE(SUM(oi."totalAmount"), 0) AS amount
       FROM order_items oi JOIN orders o ON o.id = oi."orderId"
       WHERE o."orderStatus" = 'DELIVERED' AND o."deliveryDate" >= $1 AND o."deliveryDate" < $2
       GROUP BY oi.type`,
      params,
    );
    return rows.map((row) => ({
      label: row.label,
      quantity: Number(row.quantity),
      amount: Number(row.amount),
    }));
  }

  // an order with several items of the same shape or size is counted once
  private async getItemDistribution(
    column: 'shape' | 'size',
    params: string[],
  ): Promise<DashboardDistributionPoint[]> {
    const rows = await this.dataSource.query<
      { label: string; count: string }[]
    >(
      `SELECT oi.${column}::text AS label, COUNT(DISTINCT o.id) AS count
       FROM order_items oi JOIN orders o ON o.id = oi."orderId"
       WHERE o."orderStatus" = 'DELIVERED' AND o."deliveryDate" >= $1 AND o."deliveryDate" < $2
       GROUP BY oi.${column}`,
      params,
    );
    return rows.map((row) => ({
      label: column === 'size' ? `${row.label} personnes` : row.label,
      count: Number(row.count),
    }));
  }

  private async getShops(params: string[]): Promise<OverviewShopLine[]> {
    const rows = await this.dataSource.query<
      { name: string; orders: string; amount: string }[]
    >(
      `SELECT COALESCE(s.address, 'Non défini') AS name, COUNT(*) AS orders,
         COALESCE(SUM(o."totalAmount"), 0) AS amount
       FROM orders o LEFT JOIN shops s ON s.id = o."shopId"
       WHERE o."orderStatus" = 'DELIVERED' AND o."deliveryDate" >= $1 AND o."deliveryDate" < $2
       GROUP BY 1
       ORDER BY amount DESC`,
      params,
    );
    return rows.map((row) => ({
      name: row.name,
      ordersCount: Number(row.orders),
      amount: Number(row.amount),
    }));
  }
}
