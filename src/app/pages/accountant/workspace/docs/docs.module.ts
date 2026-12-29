import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DocsPageRoutingModule } from './docs-routing.module';
import { DocsPage } from './docs.page';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { ModalComponent } from '../../../../shared/modal/modal.component';
import { PeachtreeModalComponent } from '../../../../shared/peachtree-modal/peachtree-modal.component';

@NgModule({
  imports: [CommonModule, FormsModule, DocsPageRoutingModule, IconComponent, ModalComponent, PeachtreeModalComponent],
  declarations: [DocsPage],
})
export class DocsPageModule {}
