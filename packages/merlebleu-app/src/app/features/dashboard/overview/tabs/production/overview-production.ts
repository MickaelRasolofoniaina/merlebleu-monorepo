import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TableModule } from 'primeng/table';
import { OverviewQueryDto } from '@merlebleu/shared';
import { formatQuantity } from '@shared/utils/number';
import { DashboardService } from '../../../dashboard.service';
import { BarRow, HorizontalBars } from '../../components/horizontal-bars/horizontal-bars';
import { CoverageBadge } from '../../components/coverage-badge/coverage-badge';
import { ChartSeries, OverviewChart } from '../../components/overview-chart/overview-chart';
import { loadOverview } from '../../overview-loader';

const WEEKDAY_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric' };

@Component({
  selector: 'overview-production',
  imports: [
    CardModule,
    ProgressSpinnerModule,
    TableModule,
    RouterLink,
    HorizontalBars,
    OverviewChart,
    CoverageBadge,
  ],
  templateUrl: './overview-production.html',
})
export class OverviewProductionTab {
  private readonly dashboardService = inject(DashboardService);

  query = input.required<OverviewQueryDto>();

  protected readonly data = loadOverview(this.query, (query) =>
    this.dashboardService.getOverviewProduction(query),
  );

  protected readonly formatQuantity = formatQuantity;
  protected readonly formatCount = (value: number): string => String(Math.round(value));

  protected readonly batchRows = computed<BarRow[]>(() => {
    const production = this.data();
    if (!production) {
      return [];
    }
    const rows = production.batches.map((line) => ({
      label: line.recipe,
      value: line.batches,
      text: `${formatQuantity(line.batches)} fournées`,
    }));
    const others = production.otherBatches;
    if (others.recipesCount > 0) {
      rows.push({
        label: `${others.recipesCount} autre${others.recipesCount > 1 ? 's' : ''} recette${others.recipesCount > 1 ? 's' : ''}`,
        value: others.batches,
        text: `${formatQuantity(others.batches)} fournées`,
      });
    }
    return rows;
  });

  protected readonly loadLabels = computed(() =>
    (this.data()?.load.days ?? []).map((day) =>
      new Date(`${day.date}T00:00:00`).toLocaleDateString('fr-FR', WEEKDAY_FORMAT),
    ),
  );

  protected readonly loadSeries = computed<ChartSeries[]>(() => [
    {
      label: 'Gâteaux à préparer',
      data: (this.data()?.load.days ?? []).map((day) => day.count),
      color: '#3b82f6',
    },
  ]);

  protected readonly loadTotal = computed(() =>
    (this.data()?.load.days ?? []).reduce((sum, day) => sum + day.count, 0),
  );
}
