import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  AfterViewInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../icon/icon.component';

let nextModalId = 1;

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <dialog
      #dialogEl
      class="fp-dialog"
      [style.width]="'min(' + maxWidth + ', calc(100vw - 32px))'"
      [attr.aria-labelledby]="titleId"
      [attr.closedby]="'any'"
      (close)="onNativeClose()"
      (pointerdown)="onPointerDown($event)"
      (pointerup)="onPointerUp($event)"
    >
      <div class="fp-dialog-header">
        <h1 [id]="titleId" class="fp-dialog-title">{{ title }}</h1>
        <button
          type="button"
          class="fp-dialog-close"
          aria-label="Cerrar"
          autofocus
          (click)="close()"
        >
          <app-icon name="close" [size]="20"></app-icon>
        </button>
      </div>
      <div class="fp-dialog-body">
        <ng-content></ng-content>
      </div>
    </dialog>
  `,
  styles: [`
    .fp-dialog {
      border: 1px solid var(--fp-border);
      border-radius: 22px;
      padding: 0;
      width: min(520px, calc(100vw - 32px));
      max-height: calc(100dvh - 48px);
      background: var(--fp-surface);
      color: var(--fp-text);
      box-shadow: var(--fp-shadow-lg);
      overflow: hidden;
      margin: auto;
    }

    .fp-dialog[open] {
      display: flex;
      flex-direction: column;
      animation: fpDialogIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes fpDialogIn {
      from { opacity: 0; transform: translateY(8px) scale(0.985); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    .fp-dialog:modal {
      overscroll-behavior: contain;
    }

    .fp-dialog::backdrop {
      background: rgba(8, 15, 28, 0.58);
      backdrop-filter: blur(5px);
      overflow: hidden;
      overscroll-behavior: contain;
    }

    .fp-dialog-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 18px 22px;
      background: var(--fp-surface);
      border-bottom: 1px solid var(--fp-border);
    }

    .fp-dialog-title {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
      color: var(--fp-text);
    }

    .fp-dialog-close {
      background: var(--fp-surface-muted);
      border: 0;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--fp-text-secondary);
      cursor: pointer;
      transition: background 0.15s, color 0.15s;
      flex-shrink: 0;
    }

    .fp-dialog-close:hover {
      background: var(--fp-surface-hover);
      color: var(--fp-text);
    }

    .fp-dialog-body {
      padding: 22px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      background: var(--fp-bg);
    }

    @media (max-width: 640px) {
      .fp-dialog {
        width: calc(100vw - 16px) !important;
        max-height: calc(100dvh - 16px);
        border-radius: 18px;
      }

      .fp-dialog-header {
        padding: 14px 16px;
      }

      .fp-dialog-title {
        font-size: 16px;
      }

      .fp-dialog-body {
        padding: 14px 16px calc(18px + env(safe-area-inset-bottom));
      }
    }
  `],
})
export class ModalComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() isOpen = false;
  @Input() title = '';
  @Input() maxWidth = '520px';
  @Output() closed = new EventEmitter<void>();

  @ViewChild('dialogEl') dialogRef?: ElementRef<HTMLDialogElement>;

  readonly titleId = `fp-dialog-title-${nextModalId++}`;
  private pressedOutside = false;
  private supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

  ngAfterViewInit(): void {
    if (this.isOpen) {
      this.openDialog();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen'] && this.dialogRef) {
      if (this.isOpen) {
        this.openDialog();
      } else {
        this.closeDialog();
      }
    }
  }

  ngOnDestroy(): void {
    const dialog = this.dialogRef?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
  }

  close(): void {
    this.closeDialog();
  }

  onNativeClose(): void {
    const dialog = this.dialogRef?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    this.closed.emit();
  }

  onPointerDown(event: PointerEvent): void {
    if (this.supportsClosedBy) return;
    const dialog = this.dialogRef?.nativeElement;
    if (!dialog) return;
    this.pressedOutside = this.isOutside(event, dialog);
  }

  onPointerUp(event: PointerEvent): void {
    if (this.supportsClosedBy) return;
    const dialog = this.dialogRef?.nativeElement;
    if (!dialog) return;
    if (this.pressedOutside && this.isOutside(event, dialog)) {
      this.closeDialog();
    }
    this.pressedOutside = false;
  }

  private isOutside(e: PointerEvent, dialog: HTMLDialogElement): boolean {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }

  private openDialog(): void {
    const dialog = this.dialogRef?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  private closeDialog(): void {
    const dialog = this.dialogRef?.nativeElement;
    if (dialog && dialog.open) {
      dialog.close();
    }
  }
}
