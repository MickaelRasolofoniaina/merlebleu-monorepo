import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TagModule } from 'primeng/tag';
import { OverviewAgingBucket, OverviewExpenseKind, OverviewQueryDto } from '@merlebleu/shared';
import { DashboardService } from '../../../dashboard.service';
import { BarRow, HorizontalBars } from '../../components/horizontal-bars/horizontal-bars';
import { ChartSeries, OverviewChart } from '../../components/overview-chart/overview-chart';
import { loadOverview } from '../../overview-loader';
import {
  formatAmount,
  formatCompactAmount,
  formatShortDay,
  formatTrendLabel,
  percentOf,
} from '../../overview.utils';

const BLUE = '#3b82f6';
const GREEN = '#16a34a';
const ORANGE = '#f97316';
const RED = '#dc2626';
const SLATE = '#64748b';

const KIND_LABELS: Record<OverviewExpenseKind, string> = {
  INGREDIENT: '',
  CURRENT: 'Courante',
  OTHER: 'Autres',
  FIXED: 'Fixe',
};

const AGING_LABELS: Record<OverviewAgingBucket, string> = {
  WEEK: '0 à 7 jours',
  MONTH: '8 à 30 jours',
  OLDER: 'Plus de 30 jours',
};

// Tailwind only generates classes it can read as whole strings, so each one is spelled out
const AGING_CLASSES: Record<OverviewAgingBucket, string> = {
  WEEK: 'border-slate-300 dark:border-slate-600',
  MONTH: 'border-orange-500/40 bg-orange-500/10',
  OLDER: 'border-red-500/40 bg-red-500/10',
};

@Component({
  selector: 'overview-finance',
  imports: [CardModule, ProgressSpinnerModule, TagModule, RouterLink, HorizontalBars, OverviewChart],
  templateUrl: './overview-finance.html',
})
export class OverviewFinanceTab {
  private readonly dashboardService = inject(DashboardService);

  query = input.required<OverviewQueryDto>();

  protected readonly data = loadOverview(this.query, (query) =>
    this.dashboardService.getOverviewFinance(query),
  );

  protected readonly formatAmount = formatAmount;
  protected readonly formatCompactAmount = formatCompactAmount;
  protected readonly formatShortDay = formatShortDay;
  protected readonly agingLabels = AGING_LABELS;
  protected readonly agingClasses = AGING_CLASSES;

  protected readonly monthLabels = computed(() =>
    (this.data()?.months ?? []).map((point) => formatTrendLabel(point.month)),
  );

  protected readonly monthSeries = computed<ChartSeries[]>(() => {
    const months = this.data()?.months ?? [];
    return [
      { label: 'Facturé', data: months.map((m) => m.billed), color: BLUE },
      { label: 'Encaissé', data: months.map((m) => m.cashed), color: GREEN },
      { label: 'Dépenses payées', data: months.map((m) => m.spent), color: ORANGE, dashed: true },
    ];
  });

  protected readonly resultSeries = computed<ChartSeries[]>(() => {
    const results = (this.data()?.months ?? []).map((m) => m.result);
    return [
      {
        label: 'Résultat',
        data: results,
        color: BLUE,
        barColors: results.map((value) => (value < 0 ? RED : BLUE)),
      },
    ];
  });

  protected readonly spentTotal = computed(() => {
    const finance = this.data();
    return finance ? finance.fixedAmount + finance.variableAmount : 0;
  });

  protected readonly natureSegments = computed(() => {
    const finance = this.data();
    if (!finance) {
      return [];
    }
    return [
      { label: 'Charges fixes', amount: finance.fixedAmount, color: SLATE },
      { label: 'Dépenses variables', amount: finance.variableAmount, color: BLUE },
    ].map((segment) => ({ ...segment, width: percentOf(segment.amount, this.spentTotal()) }));
  });

  protected readonly expenseRows = computed<BarRow[]>(() =>
    (this.data()?.expenses ?? []).map((line) => ({
      label: KIND_LABELS[line.kind] ? `${line.label} (${KIND_LABELS[line.kind]})` : line.label,
      value: line.amount,
      text: `${formatAmount(line.amount)} · ${percentOf(line.amount, this.spentTotal()).toFixed(1).replace('.', ',')} %`,
    })),
  );
}
