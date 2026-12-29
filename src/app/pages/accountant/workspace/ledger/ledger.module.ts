import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LedgerPageRoutingModule } from './ledger-routing.module';
import { LedgerPage } from './ledger.page';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { ModalComponent } from '../../../../shared/modal/modal.component';
import { ExcelImportModalComponent } from '../../../../shared/excel-import-modal/excel-import-modal.component';
import { PeachtreeModalComponent } from '../../../../shared/peachtree-modal/peachtree-modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, LedgerPageRoutingModule, IconComponent, ModalComponent, ExcelImportModalComponent, PeachtreeModalComponent],
  declarations: [LedgerPage],
})
export class LedgerPageModule {}
