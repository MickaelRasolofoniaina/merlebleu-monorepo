import { Component, computed, input } from '@angular/core';
import { OVERVIEW_HEATMAP_SLOTS } from '@merlebleu/shared';

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/** Deliveries per day of the week and slot: the darker, the busier. */
@Component({
  selector: 'heatmap',
  templateUrl: './heatmap.html',
})
export class Heatmap {
  /** One row per weekday (Monday first), one column per slot. */
  values = input.required<number[][]>();

  protected readonly slots = OVERVIEW_HEATMAP_SLOTS;

  protected readonly rows = computed(() => {
    const max = Math.max(0, ...this.values().flat());
    return this.values().map((row, dayIndex) => ({
      day: WEEKDAYS[dayIndex],
      cells: row.map((count, slotIndex) => {
        const intensity = max > 0 ? count / max : 0;
        return {
          count,
          color: `rgba(59, 130, 246, ${(0.08 + 0.87 * intensity).toFixed(2)})`,
          // light text on the dark half of the scale
          light: intensity > 0.55,
          title: `${WEEKDAYS[dayIndex]} à partir de ${this.slots[slotIndex]} : ${count} livraison${count > 1 ? 's' : ''}`,
        };
      }),
    }));
  });
}
