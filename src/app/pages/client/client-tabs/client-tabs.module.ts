import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ClientTabsRoutingModule } from './client-tabs-routing.module';
import { ClientTabsPage } from './client-tabs.page';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ModalComponent } from '../../../shared/modal/modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, RouterModule, ClientTabsRoutingModule, IconComponent, ModalComponent],
  declarations: [ClientTabsPage],
})
export class ClientTabsPageModule {}
