import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  DashboardAmount,
  DashboardCountPoint,
  DashboardDistributionPoint,
  DashboardOrderListSummary,
  DashboardQueryDto,
  DashboardTodayDetails,
  DashboardTodaySummary,
  OverviewFinance,
  OverviewProduction,
  OverviewQueryDto,
  OverviewSales,
  OverviewSummary,
} from '@merlebleu/shared';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/dashboard`;

  getOrdersCount(query: DashboardQueryDto): Observable<DashboardCountPoint[]> {
    return this.http.get<DashboardCountPoint[]>(`${this.apiUrl}/orders-count`, {
      params: this.toParams(query),
    });
  }

  getOrdersByType(query: DashboardQueryDto): Observable<DashboardDistributionPoint[]> {
    return this.http.get<DashboardDistributionPoint[]>(`${this.apiUrl}/orders-by-type`, {
      params: this.toParams(query),
    });
  }

  getOrdersByShape(query: DashboardQueryDto): Observable<DashboardDistributionPoint[]> {
    return this.http.get<DashboardDistributionPoint[]>(`${this.apiUrl}/orders-by-shape`, {
      params: this.toParams(query),
    });
  }

  getOrdersAmount(query: DashboardQueryDto): Observable<DashboardAmount> {
    return this.http.get<DashboardAmount>(`${this.apiUrl}/orders-amount`, {
      params: this.toParams(query),
    });
  }

  getTodaySummary(): Observable<DashboardTodaySummary> {
    return this.http.get<DashboardTodaySummary>(`${this.apiUrl}/today-summary`);
  }

  getTodayDetails(): Observable<DashboardTodayDetails> {
    return this.http.get<DashboardTodayDetails>(`${this.apiUrl}/today-details`);
  }

  getOrderListSummary(): Observable<DashboardOrderListSummary> {
    return this.http.get<DashboardOrderListSummary>(`${this.apiUrl}/order-list-summary`);
  }

  getOverviewSummary(query: OverviewQueryDto): Observable<OverviewSummary> {
    return this.http.get<OverviewSummary>(`${this.apiUrl}/overview/summary`, {
      params: this.toOverviewParams(query),
    });
  }

  getOverviewSales(query: OverviewQueryDto): Observable<OverviewSales> {
    return this.http.get<OverviewSales>(`${this.apiUrl}/overview/sales`, {
      params: this.toOverviewParams(query),
    });
  }

  getOverviewFinance(query: OverviewQueryDto): Observable<OverviewFinance> {
    return this.http.get<OverviewFinance>(`${this.apiUrl}/overview/finance`, {
      params: this.toOverviewParams(query),
    });
  }

  getOverviewProduction(query: OverviewQueryDto): Observable<OverviewProduction> {
    return this.http.get<OverviewProduction>(`${this.apiUrl}/overview/production`, {
      params: this.toOverviewParams(query),
    });
  }

  private toOverviewParams(query: OverviewQueryDto): HttpParams {
    let params = new HttpParams().set('period', query.period).set('year', query.year);

    if (query.month !== undefined) {
      params = params.set('month', query.month);
    }
    if (query.quarter !== undefined) {
      params = params.set('quarter', query.quarter);
    }

    return params;
  }

  private toParams(query: DashboardQueryDto): HttpParams {
    let params = new HttpParams().set('view', query.view).set('year', query.year);

    if (query.month !== undefined) {
      params = params.set('month', query.month);
    }

    return params;
  }
}
