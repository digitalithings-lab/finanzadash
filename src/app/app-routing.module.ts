import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    loadChildren: () => import('./pages/login/login.module').then(m => m.LoginPageModule),
  },
  {
    path: 'accountant/portfolio',
    canActivate: [AuthGuard],
    loadChildren: () => import('./pages/accountant/portfolio/portfolio.module').then(m => m.PortfolioPageModule),
  },
  {
    path: 'accountant/workspace',
    canActivate: [AuthGuard],
    loadChildren: () => import('./pages/accountant/workspace/workspace.module').then(m => m.WorkspacePageModule),
  },
  {
    path: 'client',
    canActivate: [AuthGuard],
    loadChildren: () => import('./pages/client/client-tabs/client-tabs.module').then(m => m.ClientTabsPageModule),
  },
  {
    path: 'transaction-entry',
    canActivate: [AuthGuard],
    loadChildren: () => import('./pages/transaction-entry/transaction-entry.module').then(m => m.TransactionEntryPageModule),
  },
  { path: '**', redirectTo: 'login' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
