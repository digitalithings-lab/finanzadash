import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientDocumentsPage } from './client-documents.page';
const routes: Routes = [{ path: '', component: ClientDocumentsPage }];
@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class ClientDocumentsPageRoutingModule {}
