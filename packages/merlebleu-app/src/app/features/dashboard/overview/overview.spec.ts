import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { CurrentUserService } from '@shared/services/current-user.service';
import { OverviewDashboard } from './overview';

describe('OverviewDashboard', () => {
  let fixture: ComponentFixture<OverviewDashboard>;
  let http: HttpTestingController;

  const render = (canSeeFinance: boolean): HTMLElement => {
    TestBed.configureTestingModule({
      imports: [OverviewDashboard],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([]),
        { provide: CurrentUserService, useValue: { canSeeFinance: signal(canSeeFinance) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OverviewDashboard);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const tabLabels = (host: HTMLElement): string[] =>
    Array.from(host.querySelectorAll('p-tab')).map((tab) => (tab.textContent ?? '').trim());

  afterEach(() => http.verify());

  it('shows the four tabs to a role that can see the finance', () => {
    const host = render(true);

    expect(tabLabels(host)).toEqual(['Synthèse', 'Ventes', 'Finance', 'Production et stocks']);
    http.expectOne((request) => request.url.endsWith('/dashboard/overview/summary'));
  });

  it('hides the finance and production tabs from the other roles', () => {
    const host = render(false);

    expect(tabLabels(host)).toEqual(['Synthèse', 'Ventes']);
    http.expectOne((request) => request.url.endsWith('/dashboard/overview/summary'));
  });

  it('only loads the tab that is open and asks for the selected month', () => {
    render(true);

    const request = http.expectOne((req) => req.url.endsWith('/dashboard/overview/summary'));
    expect(request.request.params.get('period')).toBe('MONTH');
    expect(request.request.params.get('month')).toBe(String(new Date().getMonth() + 1));
    http.expectNone((req) => req.url.endsWith('/dashboard/overview/finance'));
    http.expectNone((req) => req.url.endsWith('/dashboard/overview/production'));
  });
});
