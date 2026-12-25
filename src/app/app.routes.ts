import { Routes } from '@angular/router';
import { Landing } from './layout/landing/landing';
import { Welcome } from './pages/welcome/welcome';
import { Dashboard } from './pages/dashboard/dashboard';
import { Itinerary } from './layout/itinerary/itinerary';

export const routes: Routes = [
  {
    path: '',
    component: Landing,
    children: [
      { path: 'welcome', component: Welcome },
      { path: 'dashboard', component: Dashboard },
      { path: '', redirectTo: 'welcome', pathMatch: 'full' }
    ]
  },
  {
    path: 'itinerary/:tripId',
    component: Itinerary
  },
  {
    path: '**',
    redirectTo: 'welcome'
  }
];
