import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClientDashboardPageRoutingModule } from './client-dashboard-routing.module';
import { ClientDashboardPage } from './client-dashboard.page';
import { IconComponent } from '../../../shared/icon/icon.component';

@NgModule({
  imports: [CommonModule, FormsModule, ClientDashboardPageRoutingModule, IconComponent],
  declarations: [ClientDashboardPage],
})
export class ClientDashboardPageModule {}
