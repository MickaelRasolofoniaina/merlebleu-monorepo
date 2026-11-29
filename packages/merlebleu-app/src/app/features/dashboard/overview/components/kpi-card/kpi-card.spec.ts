import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OverviewComparison } from '@merlebleu/shared';
import { KpiCard } from './kpi-card';

describe('KpiCard', () => {
  let fixture: ComponentFixture<KpiCard>;

  const render = (
    comparison: OverviewComparison | null | undefined,
    goodWhenUp = true,
  ): HTMLElement => {
    fixture = TestBed.createComponent(KpiCard);
    fixture.componentRef.setInput('label', 'Facturé');
    fixture.componentRef.setInput('value', '1 000 Ar');
    fixture.componentRef.setInput('comparison', comparison);
    fixture.componentRef.setInput('goodWhenUp', goodWhenUp);
    fixture.componentRef.setInput('previousLabel', 'octobre 2026');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const delta = (host: HTMLElement): HTMLElement | null =>
    host.querySelector('[data-testid="delta"]');

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KpiCard] }).compileComponents();
  });

  it('shows the label, the value and the previous period', () => {
    const text = (render({ current: 112, previous: 100 }).textContent ?? '').replace(/\s+/g, ' ');

    expect(text).toContain('Facturé');
    expect(text).toContain('1 000 Ar');
    expect(text).toContain('vs octobre 2026');
  });

  it('shows a green increase', () => {
    const element = delta(render({ current: 112, previous: 100 }));

    expect(element?.textContent).toContain('+12,0 %');
    expect(element?.className).toContain('text-green-700');
  });

  it('shows an increase in red when a decrease is the good news', () => {
    const element = delta(render({ current: 112, previous: 100 }, false));

    expect(element?.className).toContain('text-red-700');
  });

  it('shows a dash, never NaN or infinity, when the previous period is 0', () => {
    const text = delta(render({ current: 50, previous: 0 }))?.textContent ?? '';

    expect(text).toContain('—');
    expect(text).not.toMatch(/NaN|Infinity|∞/);
  });

  it('shows no evolution when there is no comparison', () => {
    expect(delta(render(undefined))).toBeNull();
  });
});
