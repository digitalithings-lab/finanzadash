import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { LoginPageRoutingModule } from './login-routing.module';
import { LoginPage } from './login.page';
import { IconComponent } from '../../shared/icon/icon.component';

@NgModule({
  imports: [CommonModule, ReactiveFormsModule, LoginPageRoutingModule, IconComponent],
  declarations: [LoginPage],
})
export class LoginPageModule {}
