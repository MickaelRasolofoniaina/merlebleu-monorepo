import { Component, computed, inject, signal } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { CurrentUserService } from '@shared/services/current-user.service';
import { OverviewPeriod } from '@merlebleu/shared';
import { PeriodSelector } from './components/period-selector/period-selector';
import {
  OverviewSelection,
  getPeriodLabel,
  getPreviousPeriodLabel,
  getSelectionFor,
  toOverviewQuery,
} from './overview.utils';
import { OverviewFinanceTab } from './tabs/finance/overview-finance';
import { OverviewProductionTab } from './tabs/production/overview-production';
import { OverviewSalesTab } from './tabs/sales/overview-sales';
import { OverviewSummaryTab } from './tabs/summary/overview-summary';

export type OverviewTab = 'summary' | 'sales' | 'finance' | 'production';

@Component({
  selector: 'overview-dashboard',
  imports: [
    TabsModule,
    PeriodSelector,
    OverviewSummaryTab,
    OverviewSalesTab,
    OverviewFinanceTab,
    OverviewProductionTab,
  ],
  templateUrl: './overview.html',
})
export class OverviewDashboard {
  private readonly currentUserService = inject(CurrentUserService);

  protected readonly selection = signal<OverviewSelection>(
    getSelectionFor(OverviewPeriod.MONTH, new Date()),
  );
  protected readonly tab = signal<OverviewTab>('summary');

  protected readonly query = computed(() => toOverviewQuery(this.selection()));
  protected readonly periodLabel = computed(() => getPeriodLabel(this.selection()));
  protected readonly previousLabel = computed(() => getPreviousPeriodLabel(this.selection()));

  // the API refuses these tabs to the other roles, they are not even shown
  protected readonly canSeeFinance = this.currentUserService.canSeeFinance;

  protected onTabChange(value: string | number | undefined): void {
    if (value) {
      this.tab.set(value as OverviewTab);
    }
  }
}
