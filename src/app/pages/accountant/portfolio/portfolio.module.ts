import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PortfolioPageRoutingModule } from './portfolio-routing.module';
import { PortfolioPage } from './portfolio.page';
import { IconComponent } from '../../../shared/icon/icon.component';

@NgModule({
  imports: [CommonModule, FormsModule, PortfolioPageRoutingModule, IconComponent],
  declarations: [PortfolioPage],
})
export class PortfolioPageModule {}
