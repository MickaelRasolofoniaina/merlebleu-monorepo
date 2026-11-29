import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { OverviewQueryDto, OverviewSummary, OverviewTodoItem } from '@merlebleu/shared';
import { DashboardService } from '../../../dashboard.service';
import { KpiCard } from '../../components/kpi-card/kpi-card';
import { ChartSeries, OverviewChart } from '../../components/overview-chart/overview-chart';
import { loadOverview } from '../../overview-loader';
import {
  formatAmount,
  formatLongDay,
  formatCompactAmount,
  formatTrendLabel,
  getBasket,
} from '../../overview.utils';

type TodoTone = 'red' | 'orange' | 'blue';

export interface TodoView {
  title: string;
  detail: string;
  tone: TodoTone;
  link: string;
  linkLabel: string;
}

// Tailwind only generates classes it can read as whole strings, so each tone is spelled out
export const TODO_CLASSES: Record<TodoTone, string> = {
  red: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
  orange: 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  blue: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
};

const plural = (count: number, singular: string, pluralForm: string): string =>
  `${count} ${count > 1 ? pluralForm : singular}`;

const namesOf = (item: OverviewTodoItem): string => {
  const rest = item.count - item.labels.length;
  return item.labels.join(', ') + (rest > 0 ? ` et ${rest} autre${rest > 1 ? 's' : ''}` : '');
};

/** Words, color and destination of an alert of the "À traiter" zone. */
export function describeTodo(item: OverviewTodoItem): TodoView {
  switch (item.kind) {
    case 'STOCK':
      return {
        title: 'Stocks à risque',
        detail: `${plural(item.count, 'ingrédient', 'ingrédients')} : ${namesOf(item)}`,
        tone: 'red',
        link: '/ingredient/summary',
        linkLabel: 'Voir le récapitulatif',
      };
    case 'UNPAID':
      return {
        title: 'Impayés de plus de 30 jours',
        detail: `${plural(item.count, 'commande', 'commandes')} · ${formatAmount(item.amount ?? 0)} à encaisser`,
        tone: 'red',
        link: '/sale/order/late',
        linkLabel: 'Voir les commandes',
      };
    case 'FIXED_EXPENSE':
      return {
        title: 'Charges fixes à payer',
        detail: `${plural(item.count, 'charge', 'charges')} : ${namesOf(item)}`,
        tone: 'orange',
        link: '/expense/grid',
        linkLabel: 'Ouvrir la grille des dépenses',
      };
    case 'PRODUCTION':
      return {
        title: 'Charge de production',
        detail: `${plural(item.count, 'gâteau', 'gâteaux')} à préparer sur 7 jours${
          item.labels[0] ? `, pic le ${formatLongDay(item.labels[0])}` : ''
        }`,
        tone: 'blue',
        link: '/sale/order/to-prepare',
        linkLabel: 'Voir les commandes à préparer',
      };
  }
}

@Component({
  selector: 'overview-summary',
  imports: [CardModule, ProgressSpinnerModule, RouterLink, KpiCard, OverviewChart],
  templateUrl: './overview-summary.html',
})
export class OverviewSummaryTab {
  private readonly dashboardService = inject(DashboardService);

  query = input.required<OverviewQueryDto>();
  /** Label of the previous period ("octobre 2026"). */
  previousLabel = input.required<string>();
  /** Label of the selected period ("Novembre 2026"). */
  periodLabel = input.required<string>();

  protected readonly data = loadOverview(this.query, (query) =>
    this.dashboardService.getOverviewSummary(query),
  );

  protected readonly formatAmount = formatAmount;
  protected readonly formatCompactAmount = formatCompactAmount;
  protected readonly todoClasses = TODO_CLASSES;

  protected readonly basket = computed(() => this.toBasket(this.data()));

  protected readonly facebookShare = computed(() => {
    const summary = this.data();
    if (!summary) {
      return null;
    }
    const share = (facebook: number, orders: number): number =>
      orders > 0 ? (facebook / orders) * 100 : 0;
    return {
      value: share(summary.facebookOrders.current, summary.deliveredOrders.current),
      comparison: {
        current: share(summary.facebookOrders.current, summary.deliveredOrders.current),
        previous: share(summary.facebookOrders.previous, summary.deliveredOrders.previous),
      },
    };
  });

  protected readonly trendLabels = computed(() =>
    (this.data()?.trend.points ?? []).map((point) => formatTrendLabel(point.label)),
  );

  protected readonly trendSeries = computed<ChartSeries[]>(() => {
    const points = this.data()?.trend.points ?? [];
    return [
      { label: this.periodLabel(), data: points.map((p) => p.current), color: '#3b82f6' },
      {
        label: this.previousLabel(),
        data: points.map((p) => p.previous),
        color: '#64748b',
        dashed: true,
      },
    ];
  });

  protected readonly trendTitle = computed(() =>
    this.data()?.trend.granularity === 'DAY' ? 'Facturé par jour' : 'Facturé par mois',
  );

  protected readonly todo = computed(() => (this.data()?.todo ?? []).map(describeTodo));

  private toBasket(summary: OverviewSummary | null | undefined) {
    if (!summary) {
      return null;
    }
    const current = getBasket(summary.billed.current, summary.deliveredOrders.current);
    const previous = getBasket(summary.billed.previous, summary.deliveredOrders.previous);
    return {
      value: current === null ? '—' : formatAmount(current),
      comparison:
        current === null || previous === null ? { current: 0, previous: 0 } : { current, previous },
    };
  }
}
