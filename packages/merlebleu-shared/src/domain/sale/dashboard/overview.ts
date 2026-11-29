import { DashboardDistributionPoint } from "./dashboard";

export enum OverviewPeriod {
  MONTH = "MONTH",
  QUARTER = "QUARTER",
  YEAR = "YEAR",
}

/** A figure of the selected period next to the same figure of the previous period. */
export interface OverviewComparison {
  current: number;
  previous: number;
}

export type OverviewTrendGranularity = "DAY" | "MONTH";

export interface OverviewTrendPoint {
  /** Day of the month, or YYYY-MM for a monthly point. */
  label: string;
  current: number;
  /** Null when the previous period has no matching point (e.g. day 31). */
  previous: number | null;
}

export type OverviewTodoKind =
  | "STOCK"
  | "UNPAID"
  | "FIXED_EXPENSE"
  | "PRODUCTION";

export interface OverviewTodoItem {
  kind: OverviewTodoKind;
  count: number;
  /** Amount to collect or pay, null when the item has no amount. */
  amount: number | null;
  /** Names shown in the alert (ingredients, charges). */
  labels: string[];
}

/**
 * Summary tab. The financial fields are null for a role that must not see them
 * (the cashier), they are never computed for it.
 */
export interface OverviewSummary {
  /** Delivered orders of the period, by delivery date. */
  billed: OverviewComparison;
  deliveredOrders: OverviewComparison;
  facebookOrders: OverviewComparison;
  /** Deposits and balances received, minus refunds. */
  cashed: OverviewComparison | null;
  /** Expenses paid. */
  spent: OverviewComparison | null;
  /** Cashed minus spent. */
  result: OverviewComparison | null;
  /** Balance still due on orders whose delivery date has passed. */
  balanceDue: { amount: number; ordersCount: number } | null;
  /** Cakes to prepare over the next 7 days. */
  cakesToPrepare: number;
  trend: {
    granularity: OverviewTrendGranularity;
    points: OverviewTrendPoint[];
  };
  todo: OverviewTodoItem[] | null;
}

export interface OverviewWeekPoint {
  /** Monday of the week, YYYY-MM-DD. */
  weekStart: string;
  amount: number;
}

export interface OverviewItemLine {
  label: string;
  quantity: number;
  amount: number;
}

export interface OverviewShopLine {
  name: string;
  ordersCount: number;
  amount: number;
}

export const OVERVIEW_HEATMAP_SLOTS = ["8h", "10h", "12h", "14h", "16h"] as const;

export interface OverviewSales {
  billed: number;
  ordersCount: number;
  weeks: OverviewWeekPoint[];
  /** Deliveries per day of the week (Monday first) and per slot of OVERVIEW_HEATMAP_SLOTS. */
  heatmap: number[][];
  /** The five best items, the rest is grouped in `otherItems`. */
  topItems: OverviewItemLine[];
  otherItems: { quantity: number; amount: number };
  shapes: DashboardDistributionPoint[];
  sizes: DashboardDistributionPoint[];
  channels: { facebook: number; direct: number };
  fulfilment: { pickup: number; delivery: number; deliveryFees: number };
  shops: OverviewShopLine[];
}

export interface OverviewMonthPoint {
  /** YYYY-MM */
  month: string;
  billed: number;
  cashed: number;
  spent: number;
  /** Cashed minus spent. */
  result: number;
}

export type OverviewExpenseKind = "INGREDIENT" | "CURRENT" | "OTHER" | "FIXED";

export interface OverviewExpenseLine {
  label: string;
  kind: OverviewExpenseKind;
  amount: number;
}

export type OverviewAgingBucket = "WEEK" | "MONTH" | "OLDER";

export interface OverviewAgingLine {
  bucket: OverviewAgingBucket;
  ordersCount: number;
  amount: number;
}

export interface OverviewUnpaidOrder {
  id: string;
  customerName: string;
  deliveryDate: string;
  daysSinceDelivery: number;
  balanceAmount: number;
}

export interface OverviewFinance {
  /** The 12 months ending with the last month of the period (the current month at most). */
  months: OverviewMonthPoint[];
  expenses: OverviewExpenseLine[];
  fixedAmount: number;
  variableAmount: number;
  aging: OverviewAgingLine[];
  unpaidAmount: number;
  unpaidOrdersCount: number;
  /** The oldest unpaid orders. */
  unpaidOrders: OverviewUnpaidOrder[];
}

export interface OverviewBatchLine {
  recipe: string;
  batches: number;
}

export interface OverviewIngredientLine {
  id: string;
  label: string;
  unit: string;
  consumed: number;
  purchased: number;
  stock: number;
  /** Days the stock lasts at the average consumption of the last 30 days, null without consumption. */
  coverageDays: number | null;
}

export interface OverviewLoadDay {
  /** YYYY-MM-DD */
  date: string;
  count: number;
}

export interface OverviewProduction {
  totalBatches: number;
  /** The five most produced recipes, the rest is grouped in `otherBatches`. */
  batches: OverviewBatchLine[];
  otherBatches: { recipesCount: number; batches: number };
  ingredients: OverviewIngredientLine[];
  load: {
    days: OverviewLoadDay[];
    shapes: DashboardDistributionPoint[];
  };
}

/** Under this many days of coverage an ingredient is at risk. */
export const OVERVIEW_STOCK_RISK_DAYS = 7;
