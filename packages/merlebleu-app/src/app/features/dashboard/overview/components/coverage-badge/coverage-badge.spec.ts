import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoverageBadge } from './coverage-badge';

describe('CoverageBadge', () => {
  let fixture: ComponentFixture<CoverageBadge>;

  const textFor = (stock: number, coverageDays: number | null): string => {
    fixture = TestBed.createComponent(CoverageBadge);
    fixture.componentRef.setInput('line', { stock, coverageDays });
    fixture.detectChanges();
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').trim();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CoverageBadge] }).compileComponents();
  });

  it('says rupture for a negative stock', () => {
    expect(textFor(-120, 0)).toBe('Rupture');
  });

  it('flags a coverage under 7 days', () => {
    expect(textFor(10, 3.2)).toBe('3 j · à risque');
  });

  it('shows the days of a comfortable stock', () => {
    expect(textFor(10, 19)).toBe('19 j');
  });

  it('says non calculable, never 0 days, without consumption', () => {
    expect(textFor(10, null)).toBe('Non calculable');
  });
});
