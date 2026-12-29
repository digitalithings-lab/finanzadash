import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ToastType = 'success' | 'warning' | 'danger' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private _toasts$ = new BehaviorSubject<ToastMessage[]>([]);
  readonly toasts$ = this._toasts$.asObservable();

  show(message: string, type: ToastType = 'info', durationMs = 3500): void {
    const id = this.nextId++;
    const current = this._toasts$.value;
    this._toasts$.next([...current, { id, message, type }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  dismiss(id: number): void {
    this._toasts$.next(this._toasts$.value.filter(t => t.id !== id));
  }
}
