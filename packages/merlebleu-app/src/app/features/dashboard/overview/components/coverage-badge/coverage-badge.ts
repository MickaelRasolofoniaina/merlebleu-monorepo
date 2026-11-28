import { Component, computed, input } from '@angular/core';
import { TagModule } from 'primeng/tag';
import { OverviewIngredientLine } from '@merlebleu/shared';
import { CoverageStatus, getCoverageStatus } from '../../overview.utils';

type Severity = 'danger' | 'warn' | 'success' | 'secondary';

const SEVERITIES: Record<CoverageStatus, Severity> = {
  OUT: 'danger',
  RISK: 'warn',
  OK: 'success',
  UNKNOWN: 'secondary',
};

/** How long the stock of an ingredient lasts, with the state spelled out (never color alone). */
@Component({
  selector: 'coverage-badge',
  imports: [TagModule],
  template: `<p-tag [value]="label()" [severity]="severity()" />`,
})
export class CoverageBadge {
  line = input.required<Pick<OverviewIngredientLine, 'stock' | 'coverageDays'>>();

  protected readonly status = computed(() => getCoverageStatus(this.line()));
  protected readonly severity = computed(() => SEVERITIES[this.status()]);

  protected readonly label = computed(() => {
    const days = Math.round(this.line().coverageDays ?? 0);
    switch (this.status()) {
      case 'OUT':
        return 'Rupture';
      case 'RISK':
        return `${days} j · à risque`;
      case 'OK':
        return `${days} j`;
      case 'UNKNOWN':
        return 'Non calculable';
    }
  });
}
