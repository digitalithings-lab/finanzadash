import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { TransactionEntryPageRoutingModule } from './transaction-entry-routing.module';
import { TransactionEntryPage } from './transaction-entry.page';
import { IconComponent } from '../../shared/icon/icon.component';

@NgModule({
  imports: [CommonModule, ReactiveFormsModule, TransactionEntryPageRoutingModule, IconComponent],
  declarations: [TransactionEntryPage],
})
export class TransactionEntryPageModule {}
