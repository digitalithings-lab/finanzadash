import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReportsPageRoutingModule } from './reports-routing.module';
import { ReportsPage } from './reports.page';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { ModalComponent } from '../../../../shared/modal/modal.component';
import { PeachtreeModalComponent } from '../../../../shared/peachtree-modal/peachtree-modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, ReportsPageRoutingModule, IconComponent, ModalComponent, PeachtreeModalComponent],
  declarations: [ReportsPage],
})
export class ReportsPageModule {}
