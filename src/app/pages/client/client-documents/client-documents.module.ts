import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClientDocumentsPageRoutingModule } from './client-documents-routing.module';
import { ClientDocumentsPage } from './client-documents.page';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ModalComponent } from '../../../shared/modal/modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, ClientDocumentsPageRoutingModule, IconComponent, ModalComponent],
  declarations: [ClientDocumentsPage],
})
export class ClientDocumentsPageModule {}
