import { Component, Signal, computed, inject, input } from '@angular/core';
import type { ChartData, ChartOptions } from 'chart.js';
import { ChartModule } from 'primeng/chart';
import { ThemeService } from '@shared/services/theme.service';

export interface ChartSeries {
  label: string;
  data: (number | null)[];
  /** CSS color of the series. */
  color: string;
  dashed?: boolean;
  /** Bars only: a color per bar (a negative result in red). */
  barColors?: string[];
}

/** A line or bar chart following the light/dark theme. */
@Component({
  selector: 'overview-chart',
  imports: [ChartModule],
  templateUrl: './overview-chart.html',
})
export class OverviewChart {
  private readonly themeService = inject(ThemeService);

  type = input<'line' | 'bar'>('line');
  labels = input.required<string[]>();
  series = input.required<ChartSeries[]>();
  /** Formats a value for the axis and the tooltip. */
  format = input<(value: number) => string>((value) => String(value));
  /** Text read by assistive technologies. */
  description = input.required<string>();
  height = input('18rem');

  protected readonly showLegend = computed(() => this.series().length > 1);

  protected readonly data: Signal<ChartData<'line' | 'bar'>> = computed(() => ({
    labels: this.labels(),
    datasets: this.series().map((series) =>
      this.type() === 'bar'
        ? {
            label: series.label,
            data: series.data,
            backgroundColor: series.barColors ?? series.color,
            borderRadius: 4,
            maxBarThickness: 48,
          }
        : {
            label: series.label,
            data: series.data,
            borderColor: series.color,
            backgroundColor: series.color,
            borderWidth: 2,
            borderDash: series.dashed ? [5, 4] : [],
            pointRadius: 2,
            pointHoverRadius: 5,
            tension: 0.25,
            // only the first series of a line chart gets an area, it is the figure to read
            fill: false,
          },
    ),
  }));

  // Chart.js colors are set in JS, so they follow the theme signal
  protected readonly options: Signal<ChartOptions<'line' | 'bar'>> = computed(() => {
    const isDark = this.themeService.isDarkMode();
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(100, 116, 139, 0.2)';
    const format = this.format();

    return {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: this.showLegend(),
          position: 'bottom',
          labels: { color: textColor, usePointStyle: true, boxWidth: 8 },
        },
        tooltip: {
          callbacks: {
            label: (context) =>
              ` ${context.dataset.label} : ${format(Number(context.parsed.y ?? 0))}`,
          },
        },
      },
      scales: {
        x: { ticks: { color: textColor, maxRotation: 0, autoSkip: true }, grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: textColor, callback: (value) => format(Number(value)) },
          grid: { color: gridColor },
        },
      },
    } as ChartOptions<'line' | 'bar'>;
  });
}
