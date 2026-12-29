import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardPageRoutingModule } from './dashboard-routing.module';
import { DashboardPage } from './dashboard.page';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { ExcelImportModalComponent } from '../../../../shared/excel-import-modal/excel-import-modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, DashboardPageRoutingModule, IconComponent, ExcelImportModalComponent],
  declarations: [DashboardPage],
})
export class DashboardPageModule {}
