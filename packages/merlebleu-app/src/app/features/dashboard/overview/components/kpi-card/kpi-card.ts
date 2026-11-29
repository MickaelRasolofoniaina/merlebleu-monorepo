import { Component, computed, input } from '@angular/core';
import { OverviewComparison } from '@merlebleu/shared';
import { getDelta } from '@features/dashboard/overview/overview.utils';

export type KpiTone =
  | 'default'
  | 'blue'
  | 'green'
  | 'red'
  | 'orange'
  | 'teal'
  | 'indigo'
  | 'purple'
  | 'sky'
  | 'amber';

interface ToneClasses {
  /** Tinted background and border of the card. */
  container: string;
  /** Color of the figure. */
  value: string;
}

// Tailwind only generates classes it can read as whole strings, so each one is spelled out.
// Same recipe as StatCard: a light tint of the color, a darker text, and lighter in dark mode.
const TONE_CLASSES: Record<KpiTone, ToneClasses> = {
  default: {
    container: 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800',
    value: 'text-slate-900 dark:text-white',
  },
  blue: {
    container: 'border-blue-500/30 bg-blue-500/10 dark:border-blue-400/30 dark:bg-blue-400/10',
    value: 'text-blue-700 dark:text-blue-400',
  },
  green: {
    container: 'border-green-500/30 bg-green-500/10 dark:border-green-400/30 dark:bg-green-400/10',
    value: 'text-green-700 dark:text-green-400',
  },
  red: {
    container: 'border-red-500/30 bg-red-500/10 dark:border-red-400/30 dark:bg-red-400/10',
    value: 'text-red-700 dark:text-red-400',
  },
  orange: {
    container: 'border-orange-500/30 bg-orange-500/10 dark:border-orange-400/30 dark:bg-orange-400/10',
    value: 'text-orange-700 dark:text-orange-400',
  },
  teal: {
    container: 'border-teal-500/30 bg-teal-500/10 dark:border-teal-400/30 dark:bg-teal-400/10',
    value: 'text-teal-700 dark:text-teal-400',
  },
  indigo: {
    container: 'border-indigo-500/30 bg-indigo-500/10 dark:border-indigo-400/30 dark:bg-indigo-400/10',
    value: 'text-indigo-700 dark:text-indigo-400',
  },
  purple: {
    container: 'border-purple-500/30 bg-purple-500/10 dark:border-purple-400/30 dark:bg-purple-400/10',
    value: 'text-purple-700 dark:text-purple-400',
  },
  sky: {
    container: 'border-sky-500/30 bg-sky-500/10 dark:border-sky-400/30 dark:bg-sky-400/10',
    value: 'text-sky-700 dark:text-sky-400',
  },
  amber: {
    container: 'border-amber-500/30 bg-amber-500/10 dark:border-amber-400/30 dark:bg-amber-400/10',
    value: 'text-amber-700 dark:text-amber-400',
  },
};

const GOOD = 'bg-green-500/10 text-green-700 dark:text-green-400';
const BAD = 'bg-red-500/10 text-red-700 dark:text-red-400';
const NEUTRAL = 'bg-slate-500/10 text-slate-600 dark:text-slate-300';

/** A key figure with its evolution compared with the previous period. */
@Component({
  selector: 'kpi-card',
  templateUrl: './kpi-card.html',
  host: { class: 'block' },
})
export class KpiCard {
  label = input.required<string>();
  /** Preformatted value ("18 450 000 Ar"). */
  value = input.required<string>();
  /** Omit it for a figure with no comparison. */
  comparison = input<OverviewComparison | null>();
  /** False when a decrease is the good news (expenses). */
  goodWhenUp = input(true);
  /** Label of the previous period, shown next to the evolution. */
  previousLabel = input('');
  hint = input('');
  /** Color of the card, chosen for what the figure represents. */
  tone = input<KpiTone>('default');

  protected readonly hasComparison = computed(
    () => this.comparison() !== undefined && this.comparison() !== null,
  );
  protected readonly delta = computed(() => getDelta(this.comparison()));
  protected readonly containerClass = computed(() => TONE_CLASSES[this.tone()].container);
  protected readonly valueClass = computed(() => TONE_CLASSES[this.tone()].value);

  protected readonly deltaClass = computed(() => {
    const delta = this.delta();
    if (!delta) {
      return NEUTRAL;
    }
    return delta.up === this.goodWhenUp() ? GOOD : BAD;
  });
}
