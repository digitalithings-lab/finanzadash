import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { WorkspacePageRoutingModule } from './workspace-routing.module';
import { WorkspacePage } from './workspace.page';
import { IconComponent } from '../../../shared/icon/icon.component';
import { PeachtreeModalComponent } from '../../../shared/peachtree-modal/peachtree-modal.component';

@NgModule({
  imports: [CommonModule, RouterModule, WorkspacePageRoutingModule, IconComponent, PeachtreeModalComponent],
  declarations: [WorkspacePage],
})
export class WorkspacePageModule {}
