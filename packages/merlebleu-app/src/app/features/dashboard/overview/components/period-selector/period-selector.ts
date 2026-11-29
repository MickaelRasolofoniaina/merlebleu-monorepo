import { Component, computed, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SelectButtonModule } from 'primeng/selectbutton';
import { OverviewPeriod } from '@merlebleu/shared';
import {
  OverviewSelection,
  getPeriodLabel,
  getSelectionFor,
  isFutureSelection,
  shiftSelection,
} from '../../overview.utils';

/** Month, quarter or year, with the arrows to go to the previous or next one. */
@Component({
  selector: 'period-selector',
  imports: [FormsModule, ButtonModule, SelectButtonModule],
  templateUrl: './period-selector.html',
})
export class PeriodSelector {
  selection = model.required<OverviewSelection>();

  protected readonly periodOptions = [
    { label: 'Mois', value: OverviewPeriod.MONTH },
    { label: 'Trimestre', value: OverviewPeriod.QUARTER },
    { label: 'Année', value: OverviewPeriod.YEAR },
  ];

  protected readonly label = computed(() => getPeriodLabel(this.selection()));

  // there is nothing to show for a period that has not started
  protected readonly isNextDisabled = computed(() =>
    isFutureSelection(shiftSelection(this.selection(), 1), new Date()),
  );

  protected changePeriod(period: OverviewPeriod | null): void {
    if (period) {
      this.selection.set(getSelectionFor(period, new Date()));
    }
  }

  protected shift(direction: -1 | 1): void {
    this.selection.set(shiftSelection(this.selection(), direction));
  }
}
