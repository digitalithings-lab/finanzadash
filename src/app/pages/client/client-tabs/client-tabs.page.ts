import { Component, ElementRef, ViewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ThemeService } from '../../../services/theme.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-client-tabs',
  templateUrl: './client-tabs.page.html',
  styleUrls: ['./client-tabs.page.scss'],
  standalone: false,
})
export class ClientTabsPage {
  @ViewChild('mobileDrawer') mobileDrawerRef?: ElementRef<HTMLDialogElement>;
  @ViewChild('chatThread') chatThreadRef?: ElementRef<HTMLDivElement>;
  drawerOpen = false;
  assistantOpen = false;
  assistantInput = '';
  isSendingAssistant = false;

  readonly defaultGreeting =
    '¡Hola! Soy tu asistente financiero NOX. Pregúntame sobre tu utilidad, nómina y pagos de trabajadores, cuentas por cobrar o pagar, documentos pendientes, impuestos o en qué etapa va tu contable.';

  assistantMessages: { role: 'user' | 'ai'; text: string }[] = [
    { role: 'ai', text: this.defaultGreeting },
  ];

  readonly navLinks = [
    { path: '/client/dashboard', label: 'Inicio', icon: 'home', exact: true },
    { path: '/client/results', label: 'Resultados', icon: 'bar-chart', exact: false },
    { path: '/client/movements', label: 'Movimientos', icon: 'list', exact: false },
    { path: '/client/obligations', label: 'Impuestos y CxP', icon: 'wallet', exact: false },
    { path: '/client/payroll', label: 'Nómina y Planilla', icon: 'people', exact: false },
    { path: '/client/documents', label: 'Documentos', icon: 'document-text', exact: false },
    { path: '/client/profile', label: 'Perfil', icon: 'person-circle', exact: false },
  ];

  get userName(): string {
    return localStorage.getItem('fp_name') ?? 'Cliente';
  }

  get userEmail(): string {
    return localStorage.getItem('fp_email') ?? '';
  }

  constructor(
    private router: Router,
    private authService: AuthService,
    private http: HttpClient,
    public theme: ThemeService
  ) {}

  openAssistant(): void {
    this.assistantOpen = true;
    this.scrollChatToBottom();
  }

  closeAssistant(): void {
    this.assistantOpen = false;
  }

  clearAssistantChat(): void {
    this.assistantMessages = [{ role: 'ai', text: this.defaultGreeting }];
  }

  sendAssistantMessage(preset?: string): void {
    const text = (preset ?? this.assistantInput).trim();
    if (!text || this.isSendingAssistant) return;

    this.assistantMessages = [...this.assistantMessages, { role: 'user', text }];
    if (!preset) this.assistantInput = '';
    this.isSendingAssistant = true;
    this.scrollChatToBottom();

    const idcliente = localStorage.getItem('fp_id') ?? '';
    this.http
      .post<any>(environment.url + 'ai/client-assistant', {
        idcliente,
        question: text,
        mode: 'chat',
      })
      .subscribe({
        next: resp => {
          this.isSendingAssistant = false;
          const reply =
            resp?.ok && resp?.data?.reply
              ? resp.data.reply
              : 'No pude consultar tus datos en este momento.';
          this.assistantMessages = [...this.assistantMessages, { role: 'ai', text: reply }];
          this.scrollChatToBottom();
        },
        error: () => {
          this.isSendingAssistant = false;
          this.assistantMessages = [
            ...this.assistantMessages,
            { role: 'ai', text: 'Hubo un problema de conexión con el asistente. Intenta de nuevo.' },
          ];
          this.scrollChatToBottom();
        },
      });
  }

  private scrollChatToBottom(): void {
    setTimeout(() => {
      const el = this.chatThreadRef?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 30);
  }

  openDrawer(): void {
    const dialog = this.mobileDrawerRef?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
      this.drawerOpen = true;
    }
  }

  closeDrawer(): void {
    const dialog = this.mobileDrawerRef?.nativeElement;
    if (dialog && dialog.open) {
      dialog.close();
    }
    this.drawerOpen = false;
  }

  onDrawerClick(event: MouseEvent): void {
    const dialog = this.mobileDrawerRef?.nativeElement;
    if (event.target === dialog) {
      this.closeDrawer();
    }
  }

  onDrawerNativeClose(): void {
    this.drawerOpen = false;
  }

  logout(): void {
    this.closeDrawer();
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
