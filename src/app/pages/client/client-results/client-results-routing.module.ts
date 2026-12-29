import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientResultsPage } from './client-results.page';
const routes: Routes = [{ path: '', component: ClientResultsPage }];
@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class ClientResultsPageRoutingModule {}
