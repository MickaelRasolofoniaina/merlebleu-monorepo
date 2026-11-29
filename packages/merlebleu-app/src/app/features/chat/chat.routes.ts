import { Route } from '@angular/router';

export const CHAT_ROUTES: Route[] = [
  {
    path: '',
    loadComponent: () => import('./chat').then((m) => m.Chat),
  },
];
