import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClientResultsPageRoutingModule } from './client-results-routing.module';
import { ClientResultsPage } from './client-results.page';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { PeachtreeModalComponent } from '../../../shared/peachtree-modal/peachtree-modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, ClientResultsPageRoutingModule, IconComponent, ModalComponent, PeachtreeModalComponent],
  declarations: [ClientResultsPage],
})
export class ClientResultsPageModule {}
