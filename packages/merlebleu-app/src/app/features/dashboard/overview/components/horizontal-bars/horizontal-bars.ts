import { Component, computed, input } from '@angular/core';
import { percentOf } from '@features/dashboard/overview/overview.utils';

export interface BarRow {
  label: string;
  value: number;
  /** Text shown on the right of the label ("4 820 000 Ar · 42,4 %"). */
  text: string;
  /** CSS color of the bar, blue by default. */
  color?: string;
}

const DEFAULT_COLOR = '#3b82f6';

/** Horizontal bars compared to a common maximum (the biggest value unless `max` is given). */
@Component({
  selector: 'horizontal-bars',
  templateUrl: './horizontal-bars.html',
})
export class HorizontalBars {
  rows = input.required<BarRow[]>();
  max = input<number>();

  protected readonly bars = computed(() => {
    const max = this.max() ?? Math.max(0, ...this.rows().map((row) => row.value));
    return this.rows().map((row) => ({
      ...row,
      width: percentOf(Math.max(row.value, 0), max),
      color: row.color ?? DEFAULT_COLOR,
    }));
  });
}
