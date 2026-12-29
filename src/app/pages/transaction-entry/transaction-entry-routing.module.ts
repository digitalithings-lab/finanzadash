import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TransactionEntryPage } from './transaction-entry.page';
const routes: Routes = [{ path: '', component: TransactionEntryPage }];
@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class TransactionEntryPageRoutingModule {}
