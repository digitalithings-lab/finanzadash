import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService, ToastMessage } from '../../services/toast.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="toast-region" aria-live="polite" aria-atomic="true">
      <div
        *ngFor="let toast of toastService.toasts$ | async"
        class="toast-item"
        [ngClass]="'toast-' + toast.type"
        role="status"
      >
        <app-icon
          [name]="getIcon(toast.type)"
          [size]="18"
        ></app-icon>
        <span class="toast-text">{{ toast.message }}</span>
        <button
          type="button"
          class="toast-close"
          aria-label="Cerrar notificación"
          (click)="toastService.dismiss(toast.id)"
        >
          <app-icon name="close" [size]="16"></app-icon>
        </button>
      </div>
    </div>
  `,
  styles: [`
    .toast-region {
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: min(400px, calc(100vw - 32px));
      pointer-events: none;
    }

    @media (max-width: 640px) {
      .toast-region {
        top: auto;
        bottom: 16px;
        right: 16px;
        left: 16px;
        max-width: none;
      }
    }

    .toast-item {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 14px;
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.18);
      animation: toastIn 0.2s ease-out;
    }

    .toast-success { background: #10B981; }
    .toast-warning { background: #F59E0B; }
    .toast-danger  { background: #EF4444; }
    .toast-info    { background: #2b3c4d; }

    .toast-text {
      flex: 1;
      line-height: 1.35;
    }

    .toast-close {
      background: transparent;
      border: 0;
      color: rgba(255, 255, 255, 0.85);
      cursor: pointer;
      padding: 4px;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .toast-close:hover {
      background: rgba(255, 255, 255, 0.15);
      color: #FFFFFF;
    }

    @keyframes toastIn {
      from { opacity: 0; transform: translateY(-8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
  `],
})
export class ToastContainerComponent {
  constructor(public toastService: ToastService) {}

  getIcon(type: ToastMessage['type']): string {
    switch (type) {
      case 'success': return 'checkmark-circle';
      case 'warning': return 'time';
      case 'danger':  return 'close-circle';
      default:        return 'help-circle';
    }
  }
}
