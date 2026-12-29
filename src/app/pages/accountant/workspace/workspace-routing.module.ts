import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WorkspacePage } from './workspace.page';

const routes: Routes = [
  {
    path: '',
    component: WorkspacePage,
    children: [
      { path: 'docs', loadChildren: () => import('./docs/docs.module').then(m => m.DocsPageModule) },
      { path: 'dashboard', loadChildren: () => import('./dashboard/dashboard.module').then(m => m.DashboardPageModule) },
      { path: 'ledger', loadChildren: () => import('./ledger/ledger.module').then(m => m.LedgerPageModule) },
      { path: 'reports', loadChildren: () => import('./reports/reports.module').then(m => m.ReportsPageModule) },
      { path: '', redirectTo: 'docs', pathMatch: 'full' },
    ]
  }
];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class WorkspacePageRoutingModule {}
