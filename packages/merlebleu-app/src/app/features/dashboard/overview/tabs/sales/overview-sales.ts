import { Component, computed, inject, input } from '@angular/core';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TableModule } from 'primeng/table';
import { OverviewQueryDto } from '@merlebleu/shared';
import { DashboardService } from '../../../dashboard.service';
import { BarRow, HorizontalBars } from '../../components/horizontal-bars/horizontal-bars';
import { Heatmap } from '../../components/heatmap/heatmap';
import { OverviewChart } from '../../components/overview-chart/overview-chart';
import { loadOverview } from '../../overview-loader';
import { formatAmount, formatCompactAmount, formatShortDay, percentOf } from '../../overview.utils';

const BLUE = '#3b82f6';
const ORANGE = '#f97316';
const SLATE = '#64748b';

const formatShare = (part: number, total: number): string =>
  `${part} · ${percentOf(part, total).toFixed(1).replace('.', ',')} %`;

@Component({
  selector: 'overview-sales',
  imports: [CardModule, ProgressSpinnerModule, TableModule, HorizontalBars, Heatmap, OverviewChart],
  templateUrl: './overview-sales.html',
})
export class OverviewSalesTab {
  private readonly dashboardService = inject(DashboardService);

  query = input.required<OverviewQueryDto>();

  protected readonly data = loadOverview(this.query, (query) =>
    this.dashboardService.getOverviewSales(query),
  );

  protected readonly formatAmount = formatAmount;
  protected readonly formatCompactAmount = formatCompactAmount;
  protected readonly percentOf = percentOf;

  protected readonly weekLabels = computed(() =>
    (this.data()?.weeks ?? []).map((week) => `Sem. du ${formatShortDay(week.weekStart)}`),
  );

  protected readonly weekSeries = computed(() => [
    { label: 'Facturé', data: (this.data()?.weeks ?? []).map((week) => week.amount), color: BLUE },
  ]);

  protected readonly itemRows = computed(() => {
    const sales = this.data();
    if (!sales) {
      return [];
    }
    const rows = [...sales.topItems];
    if (sales.otherItems.quantity > 0) {
      rows.push({ label: 'Autres articles', ...sales.otherItems });
    }
    return rows;
  });

  protected readonly shapeRows = computed<BarRow[]>(() =>
    (this.data()?.shapes ?? []).map((shape) => ({
      label: shape.label,
      value: shape.count,
      text: String(shape.count),
    })),
  );

  protected readonly sizeRows = computed<BarRow[]>(() =>
    (this.data()?.sizes ?? []).map((size) => ({
      label: size.label,
      value: size.count,
      text: String(size.count),
    })),
  );

  protected readonly channelRows = computed<BarRow[]>(() => {
    const sales = this.data();
    if (!sales) {
      return [];
    }
    return [
      { label: 'Facebook', value: sales.channels.facebook, text: formatShare(sales.channels.facebook, sales.ordersCount), color: BLUE },
      { label: 'Direct', value: sales.channels.direct, text: formatShare(sales.channels.direct, sales.ordersCount), color: SLATE },
    ];
  });

  protected readonly fulfilmentRows = computed<BarRow[]>(() => {
    const sales = this.data();
    if (!sales) {
      return [];
    }
    return [
      { label: 'Retrait en boutique', value: sales.fulfilment.pickup, text: formatShare(sales.fulfilment.pickup, sales.ordersCount), color: BLUE },
      { label: 'Livraison', value: sales.fulfilment.delivery, text: formatShare(sales.fulfilment.delivery, sales.ordersCount), color: ORANGE },
    ];
  });

  protected readonly shopRows = computed<BarRow[]>(() =>
    (this.data()?.shops ?? []).map((shop) => ({
      label: shop.name,
      value: shop.ordersCount,
      text: formatShare(shop.ordersCount, this.data()?.ordersCount ?? 0),
    })),
  );
}
