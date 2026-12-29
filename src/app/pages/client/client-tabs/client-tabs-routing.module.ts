import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientTabsPage } from './client-tabs.page';

const routes: Routes = [
  {
    path: '',
    component: ClientTabsPage,
    children: [
      { path: 'dashboard', loadChildren: () => import('../client-dashboard/client-dashboard.module').then(m => m.ClientDashboardPageModule) },
      { path: 'results', loadChildren: () => import('../client-results/client-results.module').then(m => m.ClientResultsPageModule) },
      { path: 'movements', loadComponent: () => import('../client-movements/client-movements.component').then(m => m.ClientMovementsComponent) },
      { path: 'obligations', loadComponent: () => import('../client-obligations/client-obligations.component').then(m => m.ClientObligationsComponent) },
      { path: 'payroll', loadComponent: () => import('../client-payroll/client-payroll.component').then(m => m.ClientPayrollComponent) },
      { path: 'documents', loadChildren: () => import('../client-documents/client-documents.module').then(m => m.ClientDocumentsPageModule) },
      { path: 'profile', loadComponent: () => import('../client-profile/client-profile.component').then(m => m.ClientProfileComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class ClientTabsRoutingModule {}
