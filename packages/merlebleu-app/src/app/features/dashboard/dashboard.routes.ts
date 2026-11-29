import { Routes } from '@angular/router';
import { OverviewDashboard } from './overview/overview';
import { TodayDashboard } from './today/today-dashboard';

export const DASHBOARD_ROUTES: Routes = [
  {
    path: 'overview',
    component: OverviewDashboard,
  },
  {
    path: 'today',
    component: TodayDashboard,
  },
  {
    // former "Commandes" page, replaced by the overview
    path: 'order',
    redirectTo: 'overview',
    pathMatch: 'full',
  },
  {
    path: '',
    redirectTo: 'overview',
    pathMatch: 'full',
  },
];
